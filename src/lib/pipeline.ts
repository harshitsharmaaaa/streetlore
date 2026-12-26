import { eq, and, inArray } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "./db";
import { resolveStoredPath } from "./paths";
import {
  contributors,
  entities,
  entityRelations,
  extractions,
  embeddings,
  locations,
  processingJobs,
  recordings,
  stories,
  storyLocations,
  transcriptSegments,
  translations,
} from "./schema";
import {
  chatCompletion,
  embedTexts,
  SarvamError,
  transcribeAudioBatch,
  translateText,
} from "./sarvam";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";

const EXTRACTION_MODEL = "sarvam-105b";

const segmentItem = z.object({
  name: z.string(),
  segment_indexes: z.array(z.number().int()).default([]),
  confidence: z.number().min(0).max(1).default(0.5),
});

const placeItem = segmentItem.extend({
  kind: z.string().default("other"),
  note: z.string().default(""),
});

const eventItem = segmentItem.extend({
  approximate_period: z.string().default(""),
});

const timePeriodItem = z.object({
  label: z.string(),
  start_year: z.number().int().default(0),
  end_year: z.number().int().default(0),
  segment_indexes: z.array(z.number().int()).default([]),
  confidence: z.number().min(0).max(1).default(0.5),
});

const relationshipItem = z.object({
  from: z.string(),
  to: z.string(),
  relation: z.string(),
  segment_indexes: z.array(z.number().int()).default([]),
  confidence: z.number().min(0).max(1).default(0.5),
});

const keyQuoteItem = z.object({
  segment_index: z.number().int(),
  quote: z.string(),
  why: z.string().default(""),
});

const extractionSchema = z.object({
  title: z.string(),
  summary: z.string(),
  language_code: z.string(),
  evidence_type: z.enum([
    "first_person",
    "second_hand",
    "public_record",
    "mixed",
    "unknown",
  ]),
  confidence: z.number().min(0).max(1),
  people: z.array(segmentItem).default([]),
  places: z.array(placeItem).default([]),
  businesses: z.array(placeItem).default([]),
  events: z.array(eventItem).default([]),
  time_periods: z.array(timePeriodItem).default([]),
  objects: z.array(segmentItem).default([]),
  relationships: z.array(relationshipItem).default([]),
  key_quotes: z.array(keyQuoteItem).default([]),
});

export type Extraction = z.infer<typeof extractionSchema>;

const extractionJsonSchema = {
  name: "streetlore_story_extraction",
  schema: {
    type: "object",
    additionalProperties: false,
    required: [
      "title",
      "summary",
      "language_code",
      "evidence_type",
      "confidence",
      "people",
      "places",
      "businesses",
      "events",
      "time_periods",
      "objects",
      "relationships",
      "key_quotes",
    ],
    properties: {
      title: { type: "string" },
      summary: { type: "string" },
      language_code: { type: "string" },
      evidence_type: {
        type: "string",
        enum: [
          "first_person",
          "second_hand",
          "public_record",
          "mixed",
          "unknown",
        ],
      },
      confidence: { type: "number" },
      people: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["name", "segment_indexes", "confidence"],
          properties: {
            name: { type: "string" },
            segment_indexes: { type: "array", items: { type: "integer" } },
            confidence: { type: "number" },
          },
        },
      },
      places: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["name", "kind", "note", "segment_indexes", "confidence"],
          properties: {
            name: { type: "string" },
            kind: { type: "string" },
            note: { type: "string" },
            segment_indexes: { type: "array", items: { type: "integer" } },
            confidence: { type: "number" },
          },
        },
      },
      businesses: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["name", "kind", "note", "segment_indexes", "confidence"],
          properties: {
            name: { type: "string" },
            kind: { type: "string" },
            note: { type: "string" },
            segment_indexes: { type: "array", items: { type: "integer" } },
            confidence: { type: "number" },
          },
        },
      },
      events: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["name", "approximate_period", "segment_indexes", "confidence"],
          properties: {
            name: { type: "string" },
            approximate_period: { type: "string" },
            segment_indexes: { type: "array", items: { type: "integer" } },
            confidence: { type: "number" },
          },
        },
      },
      time_periods: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["label", "start_year", "end_year", "segment_indexes", "confidence"],
          properties: {
            label: { type: "string" },
            start_year: { type: "integer" },
            end_year: { type: "integer" },
            segment_indexes: { type: "array", items: { type: "integer" } },
            confidence: { type: "number" },
          },
        },
      },
      objects: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["name", "segment_indexes", "confidence"],
          properties: {
            name: { type: "string" },
            segment_indexes: { type: "array", items: { type: "integer" } },
            confidence: { type: "number" },
          },
        },
      },
      relationships: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["from", "to", "relation", "segment_indexes", "confidence"],
          properties: {
            from: { type: "string" },
            to: { type: "string" },
            relation: { type: "string" },
            segment_indexes: { type: "array", items: { type: "integer" } },
            confidence: { type: "number" },
          },
        },
      },
      key_quotes: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["segment_index", "quote", "why"],
          properties: {
            segment_index: { type: "integer" },
            quote: { type: "string" },
            why: { type: "string" },
          },
        },
      },
    },
  },
};

type SegmentInput = {
  speakerId?: string | null;
  startMs?: number | null;
  endMs?: number | null;
  text: string;
};

function parseTranscriptJson(json: unknown): SegmentInput[] {
  const out: SegmentInput[] = [];
  const push = (text: string, startSec?: number | null, endSec?: number | null, speaker?: string | null) => {
    const t = text?.trim();
    if (!t) return;
    out.push({
      text: t,
      speakerId: speaker ?? null,
      startMs: typeof startSec === "number" ? Math.round(startSec * 1000) : null,
      endMs: typeof endSec === "number" ? Math.round(endSec * 1000) : null,
    });
  };
  const obj = json as Record<string, unknown>;
  const diarized = (obj.diarized_transcript as { entries?: unknown[] })?.entries;
  if (Array.isArray(diarized) && diarized.length) {
    for (const e of diarized) {
      const en = e as Record<string, unknown>;
      push(
        String(en.transcript ?? en.text ?? ""),
        en.start_time_seconds as number | undefined,
        en.end_time_seconds as number | undefined,
        (en.speaker_id as string) ?? (en.speaker as string) ?? null,
      );
    }
    if (out.length) return out;
  }
  const segments = obj.segments as { text?: string; start?: number; end?: number }[] | undefined;
  if (Array.isArray(segments) && segments.length) {
    for (const s of segments) push(String(s.text ?? ""), s.start, s.end);
    if (out.length) return out;
  }
  const ts = obj.timestamps as
    | { words?: unknown[]; start_time_seconds?: unknown[]; end_time_seconds?: unknown[] }
    | undefined;
  if (ts && Array.isArray(ts.words) && Array.isArray(ts.start_time_seconds)) {
    for (let i = 0; i < ts.words.length; i++) {
      push(
        String(ts.words[i] ?? ""),
        (ts.start_time_seconds[i] as number) ?? null,
        (ts.end_time_seconds?.[i] as number) ?? null,
      );
    }
    if (out.length) return out;
  }
  const transcript = obj.transcript;
  if (typeof transcript === "string" && transcript.trim()) {
    push(transcript);
    return out;
  }
  return out;
}

async function storeTranscript(
  storyId: string,
  recordingId: string,
  transcriptJson: unknown,
  languageCode?: string,
) {
  const db = getDb();
  db.delete(transcriptSegments).where(eq(transcriptSegments.storyId, storyId)).run();
  const parsed = parseTranscriptJson(transcriptJson);
  if (!parsed.length) throw new SarvamError("No transcript text returned", 502, "empty_transcript");
  let seq = 0;
  for (const seg of parsed) {
    db.insert(transcriptSegments)
      .values({
        id: randomUUID(),
        storyId,
        recordingId,
        seq: seq++,
        speakerId: seg.speakerId ?? null,
        startMs: seg.startMs ?? null,
        endMs: seg.endMs ?? null,
        text: seg.text,
        languageCode: languageCode ?? null,
      })
      .run();
  }
}

async function storyKeyterms(storyId: string): Promise<string[]> {
  const db = getDb();
  const rows = db
    .select({ name: locations.name })
    .from(storyLocations)
    .innerJoin(locations, eq(storyLocations.locationId, locations.id))
    .where(eq(storyLocations.storyId, storyId))
    .all();
  return rows.map((r) => r.name).filter(Boolean).slice(0, 50);
}

export async function processStory(storyId: string, jobId?: string) {
  const db = getDb();
  const story = db.select().from(stories).where(eq(stories.id, storyId)).get();
  if (!story) throw new Error(`Story ${storyId} not found`);
  const job = jobId
    ? db.select().from(processingJobs).where(eq(processingJobs.id, jobId)).get()
    : db
        .select()
        .from(processingJobs)
        .where(and(eq(processingJobs.storyId, storyId), eq(processingJobs.type, "process")))
        .all()
        .at(-1);

  const markJob = (status: "running" | "completed" | "failed", error?: string) => {
    if (!job) return;
    const updates: Record<string, unknown> = {
      status,
      error: error ?? null,
      updatedAt: new Date().toISOString(),
    };
    if (status === "running") updates.attempts = job.attempts + 1;
    db.update(processingJobs)
      .set(updates)
      .where(eq(processingJobs.id, job.id))
      .run();
  };

  try {
    db.update(stories).set({ status: "processing", updatedAt: new Date().toISOString() }).where(eq(stories.id, storyId)).run();
    markJob("running");
    const recording = db
      .select()
      .from(recordings)
      .where(eq(recordings.storyId, storyId))
      .all()
      .at(0);
    if (!recording) throw new Error("No recording found for story");

    const hasSegments =
      db.select({ id: transcriptSegments.id })
        .from(transcriptSegments)
        .where(eq(transcriptSegments.storyId, storyId))
        .all().length > 0;
    if (!hasSegments) {
      const filePath = path.resolve(/* turbopackIgnore: true */ resolveStoredPath(recording.filePath));
      const keyterms = await storyKeyterms(storyId);
      const { transcript, languageCode } = await transcribeAudioBatch({
        filePath,
        fileName: path.basename(filePath),
        mimeType: recording.mimeType ?? undefined,
        languageCode: story.languageCode === "auto" ? undefined : story.languageCode,
        keyterms,
        numSpeakers: 2,
      });
      await storeTranscript(storyId, recording.id, transcript, languageCode ?? story.languageCode);
    }

    const hasExtraction =
      db.select({ id: extractions.id })
        .from(extractions)
        .where(and(eq(extractions.storyId, storyId), eq(extractions.status, "completed")))
        .all().length > 0;
    if (!hasExtraction) await extractStory(storyId);

    const hasTranslations =
      db.select({ id: translations.id })
        .from(translations)
        .where(eq(translations.storyId, storyId))
        .all().length > 0;
    if (!hasTranslations) {
      await translateStory(storyId).catch((e) => {
        console.error("translation failed", storyId, e);
      });
    }

    const hasEmbeddings =
      db.select({ id: embeddings.id })
        .from(embeddings)
        .where(eq(embeddings.storyId, storyId))
        .all().length > 0;
    if (!hasEmbeddings) {
      await indexStory(storyId).catch((e) => {
        console.error("embedding failed", storyId, e);
      });
    }
    db.update(stories)
      .set({ status: "pending_review", updatedAt: new Date().toISOString() })
      .where(eq(stories.id, storyId))
      .run();
    markJob("completed");
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    const hasTranscript = db
      .select({ id: transcriptSegments.id })
      .from(transcriptSegments)
      .where(eq(transcriptSegments.storyId, storyId))
      .all().length > 0;
    db.update(stories)
      .set({
        status: hasTranscript ? "pending_review" : "failed",
        updatedAt: new Date().toISOString(),
      })
      .where(eq(stories.id, storyId))
      .run();
    markJob("failed", message);
    throw e;
  }
}

export async function extractStory(storyId: string): Promise<Extraction> {
  const db = getDb();
  const story = db.select().from(stories).where(eq(stories.id, storyId)).get();
  if (!story) throw new Error("Story not found");
  const segs = db
    .select()
    .from(transcriptSegments)
    .where(eq(transcriptSegments.storyId, storyId))
    .all()
    .sort((a, b) => a.seq - b.seq);
  if (!segs.length) throw new Error("No transcript segments");
  const locs = db
    .select({ name: locations.name, placeType: locations.placeType })
    .from(storyLocations)
    .innerJoin(locations, eq(storyLocations.locationId, locations.id))
    .where(eq(storyLocations.storyId, storyId))
    .all();
  const contributor = db
    .select()
    .from(contributors)
    .where(eq(contributors.id, story.contributorId))
    .get();

  const MAX_CHARS = 16000;
  let used = 0;
  const lines: string[] = [];
  for (const s of segs) {
    const line = `[${s.seq}] ${s.text}`;
    if (used + line.length > MAX_CHARS) break;
    used += line.length;
    lines.push(line);
  }
  const transcriptText = lines.join("\n");

  const system = `You are StreetLore's story intelligence engine. You convert oral-history transcripts into structured, evidence-linked knowledge for a multilingual city memory archive.
Rules:
- Use ONLY the transcript and provided context. Never invent people, places, events, dates, or quotations.
- Every extracted item must cite segment_indexes (0-based) that support it. If support is weak, lower confidence.
- Distinguish first-person memory from second-hand account using evidence_type.
- Preserve uncertainty: use confidence 0-1 and empty arrays when unknown. start_year/end_year use 0 when unknown.
- title and summary must NEVER be empty: write a concise title and a 1-2 sentence summary of what the story is about.
- People may be named, described ("the shopkeeper"), or anonymous; still extract them.
- Places include neighbourhoods, streets, buildings, markets, landmarks, and businesses mentioned.
- Return ONLY the JSON object.`;
  const user = `Context:
- Story title (provisional): ${story.title}
- Contributor display name: ${contributor?.isAnonymous ? "Anonymous contributor" : contributor?.displayName ?? "Unknown"}
- Contributor-provided language: ${story.languageCode}
- Primary location(s): ${locs.map((l) => `${l.name} (${l.placeType})`).join(", ") || "unknown"}

Transcript segments:
${transcriptText}

Extract the structured story now.`;

  let raw = "";
  let parsed: unknown = null;
  let lastError: unknown = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      raw = await chatCompletion({
        model: EXTRACTION_MODEL,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
        jsonSchema: extractionJsonSchema,
        maxTokens: 6000,
        reasoningEffort: "none",
      });
      parsed = JSON.parse(raw);
      break;
    } catch (e) {
      lastError = e;
      if (attempt === 1) break;
    }
  }
  if (parsed == null) {
    db.insert(extractions)
      .values({
        id: randomUUID(),
        storyId,
        model: EXTRACTION_MODEL,
        status: "failed",
        rawJson: raw || null,
        error: lastError instanceof Error ? lastError.message : String(lastError),
      })
      .run();
    throw lastError instanceof Error ? lastError : new Error("Extraction failed");
  }
  const validated = extractionSchema.parse(parsed);
  const extractionId = randomUUID();
  db.insert(extractions)
    .values({
      id: extractionId,
      storyId,
      model: EXTRACTION_MODEL,
      status: "completed",
      rawJson: raw,
      validatedJson: JSON.stringify(validated),
    })
    .run();

  db.delete(entities).where(eq(entities.storyId, storyId)).run();
  db.delete(entityRelations).where(eq(entityRelations.storyId, storyId)).run();

  const segmentBySeq = new Map(segs.map((s) => [s.seq, s.id]));
  const firstSegment = (indexes: number[]) => {
    const idx = indexes.find((i) => segmentBySeq.has(i));
    return idx == null ? null : (segmentBySeq.get(idx) ?? null);
  };
  const entityIdByKey = new Map<string, string>();
  const addEntity = (
    type: string,
    name: string,
    indexes: number[],
    confidence: number,
    metadata?: Record<string, unknown>,
  ) => {
    const normalized = name.trim().toLowerCase();
    if (!normalized) return null;
    const key = `${type}:${normalized}`;
    if (entityIdByKey.has(key)) return entityIdByKey.get(key)!;
    const id = randomUUID();
    db.insert(entities)
      .values({
        id,
        storyId,
        type,
        name: name.trim(),
        normalizedName: normalized,
        segmentId: firstSegment(indexes),
        confidence,
        metadata: metadata ? JSON.stringify(metadata) : null,
      })
      .run();
    entityIdByKey.set(key, id);
    return id;
  };

  for (const p of validated.people) addEntity("person", p.name, p.segment_indexes, p.confidence);
  for (const p of validated.places)
    addEntity("place", p.name, p.segment_indexes, p.confidence, { kind: p.kind, note: p.note });
  for (const b of validated.businesses)
    addEntity("business", b.name, b.segment_indexes, b.confidence, { kind: b.kind, note: b.note });
  for (const e of validated.events)
    addEntity("event", e.name, e.segment_indexes, e.confidence, { period: e.approximate_period });
  for (const t of validated.time_periods)
    addEntity("time_period", t.label, t.segment_indexes, t.confidence, {
      start_year: t.start_year || null,
      end_year: t.end_year || null,
    });
  for (const o of validated.objects) addEntity("object", o.name, o.segment_indexes, o.confidence);

  const findEntity = (name: string) => {
    const normalized = name.trim().toLowerCase();
    for (const [key, id] of entityIdByKey) {
      if (key.endsWith(`:${normalized}`)) return id;
    }
    return null;
  };
  for (const r of validated.relationships) {
    const src = findEntity(r.from);
    const tgt = findEntity(r.to);
    if (!src || !tgt || src === tgt) continue;
    db.insert(entityRelations)
      .values({
        id: randomUUID(),
        storyId,
        sourceEntityId: src,
        targetEntityId: tgt,
        relation: r.relation,
        confidence: r.confidence,
        segmentId: firstSegment(r.segment_indexes),
      })
      .run();
  }

  const title = validated.title?.trim() || story.title;
  const summary = validated.summary?.trim() || story.summary || null;
  const lang = /^[a-z]{2}-[A-Z]{2}$/.test(validated.language_code)
    ? validated.language_code
    : story.languageCode;
  db.update(stories)
    .set({
      title,
      summary,
      languageCode: lang,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(stories.id, storyId))
    .run();
  return validated;
}

export async function translateStory(storyId: string) {
  const db = getDb();
  const story = db.select().from(stories).where(eq(stories.id, storyId)).get();
  if (!story) return;
  const targets = new Set<string>();
  if (story.languageCode !== "en-IN") targets.add("en-IN");
  if (story.languageCode === "en-IN") targets.add("hi-IN");
  targets.add("hi-IN");
  targets.delete(story.languageCode);
  if (!targets.size) return;

  const segs = db
    .select()
    .from(transcriptSegments)
    .where(eq(transcriptSegments.storyId, storyId))
    .all()
    .sort((a, b) => a.seq - b.seq);
  const transcript = segs.map((s) => s.text).join(" ");

  for (const target of targets) {
    db.delete(translations)
      .where(and(eq(translations.storyId, storyId), eq(translations.targetLanguageCode, target)))
      .run();
    const jobs: { kind: "title" | "summary" | "transcript"; seq: number; text: string }[] = [];
    if (story.title) jobs.push({ kind: "title", seq: 0, text: story.title });
    if (story.summary) jobs.push({ kind: "summary", seq: 0, text: story.summary });
    const chunks: string[] = [];
    let cur = "";
    for (const s of segs) {
      if ((cur + " " + s.text).length > 900) {
        if (cur) chunks.push(cur);
        cur = s.text;
      } else {
        cur = cur ? `${cur} ${s.text}` : s.text;
      }
    }
    if (cur) chunks.push(cur);
    chunks.slice(0, 12).forEach((c, i) => jobs.push({ kind: "transcript", seq: i, text: c }));

    for (const job of jobs) {
      const id = randomUUID();
      try {
        const res = await translateText({
          input: job.text.slice(0, 1900),
          sourceLanguageCode: story.languageCode,
          targetLanguageCode: target,
          mode: "modern-colloquial",
        });
        db.insert(translations)
          .values({
            id,
            storyId,
            targetLanguageCode: target,
            kind: job.kind,
            seq: job.seq,
            sourceText: job.text,
            translatedText: res.translatedText,
            model: res.model,
            status: "completed",
          })
          .run();
      } catch (e) {
        db.insert(translations)
          .values({
            id,
            storyId,
            targetLanguageCode: target,
            kind: job.kind,
            seq: job.seq,
            sourceText: job.text,
            status: "failed",
            error: e instanceof Error ? e.message : String(e),
          })
          .run();
      }
    }
  }
}

export async function indexStory(storyId: string) {
  const db = getDb();
  const story = db.select().from(stories).where(eq(stories.id, storyId)).get();
  if (!story) return;
  db.delete(embeddings).where(eq(embeddings.storyId, storyId)).run();
  const segs = db
    .select()
    .from(transcriptSegments)
    .where(eq(transcriptSegments.storyId, storyId))
    .all()
    .sort((a, b) => a.seq - b.seq);
  const chunks: { type: string; text: string }[] = [];
  if (story.title || story.summary) {
    chunks.push({ type: "story", text: `${story.title}. ${story.summary ?? ""}`.trim() });
  }
  let cur = "";
  for (const s of segs) {
    if ((cur + " " + s.text).length > 1200) {
      if (cur) chunks.push({ type: "transcript", text: cur });
      cur = s.text;
    } else {
      cur = cur ? `${cur} ${s.text}` : s.text;
    }
  }
  if (cur) chunks.push({ type: "transcript", text: cur });
  const texts = chunks.map((c) => c.text.slice(0, 6000));
  for (let i = 0; i < texts.length; i += 20) {
    const batch = texts.slice(i, i + 20);
    const vectors = await embedTexts({ texts: batch, kind: "document" });
    vectors.forEach((vector, j) => {
      db.insert(embeddings)
        .values({
          id: randomUUID(),
          storyId,
          chunkType: chunks[i + j].type,
          chunkText: chunks[i + j].text.slice(0, 6000),
          vector: JSON.stringify(vector),
          model: "embeddinggemma-2",
        })
        .run();
    });
  }
}
