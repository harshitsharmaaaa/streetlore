import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "./db";
import { answers, embeddings, locations, stories, storyLocations } from "./schema";
import { getStoryBundle, listPublishedStories } from "./queries";
import { chatCompletion, embedTexts } from "./sarvam";
import { randomUUID } from "node:crypto";

function cosine(a: number[], b: number[]) {
  let dot = 0;
  let na = 0;
  let nb = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  if (!na || !nb) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

function parseVector(v: string): number[] {
  try {
    const parsed = JSON.parse(v);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export async function semanticSearch(opts: { query: string; limit?: number }) {
  const limit = opts.limit ?? 20;
  const db = getDb();
  let queryVector: number[] | null = null;
  try {
    const [v] = await embedTexts({ texts: [opts.query], kind: "query" });
    queryVector = v;
  } catch (e) {
    console.error("embedding query failed", e);
  }
  const published = listPublishedStories(500);
  const ids = published.map((p) => p.story.id);
  if (!ids.length) return [];
  const embs = db.select().from(embeddings).where(inArray(embeddings.storyId, ids)).all();
  const byStory = new Map<string, { score: number; text: string }[]>();
  for (const e of embs) {
    const vec = parseVector(e.vector);
    if (!vec.length) continue;
    const score = queryVector ? cosine(queryVector, vec) : 0;
    const arr = byStory.get(e.storyId) ?? [];
    arr.push({ score, text: e.chunkText });
    byStory.set(e.storyId, arr);
  }
  const scored = published.map((p) => {
    const chunks = byStory.get(p.story.id) ?? [];
    const best = chunks.reduce((m, c) => Math.max(m, c.score), 0);
    const hay = `${p.story.title} ${p.story.summary ?? ""}`.toLowerCase();
    const terms = opts.query.toLowerCase().split(/\s+/).filter((t) => t.length > 2);
    const keyword = terms.reduce((acc, t) => acc + (hay.includes(t) ? 1 : 0), 0);
    return { ...p, score: best + keyword * 0.05, semantic: best, keyword };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit);
}

export function storiesNearLocation(locationId: string, radiusKm = 3) {
  const db = getDb();
  const loc = db.select().from(locations).where(eq(locations.id, locationId)).get();
  if (!loc) return [];
  const rows = db
    .select({ story: stories, slLocationId: storyLocations.locationId })
    .from(storyLocations)
    .innerJoin(stories, eq(stories.id, storyLocations.storyId))
    .where(and(eq(stories.visibility, "public"), eq(stories.status, "published")))
    .all();
  const locs = db.select().from(locations).all();
  const locById = new Map(locs.map((l) => [l.id, l]));
  const seen = new Set<string>();
  const out: { story: typeof stories.$inferSelect; distanceKm: number; location: typeof locations.$inferSelect }[] = [];
  for (const r of rows) {
    if (seen.has(r.story.id)) continue;
    const storyLoc = locById.get(r.slLocationId);
    if (!storyLoc) continue;
    const d = haversineKm(loc.lat, loc.lng, storyLoc.lat, storyLoc.lng);
    if (d <= radiusKm) {
      seen.add(r.story.id);
      out.push({ story: r.story, distanceKm: d, location: storyLoc });
    }
  }
  return out.sort((a, b) => a.distanceKm - b.distanceKm);
}

const answerSchema = z.object({
  answer: z.string().min(1),
  confidence: z.number().min(0).max(1),
  citations: z
    .array(
      z.object({
        story_id: z.string(),
        segment_index: z.number().int(),
        quote: z.string(),
        note: z.string().default(""),
      }),
    )
    .default([]),
  limitations: z.array(z.string()).default([]),
  conflicting_accounts: z
    .array(
      z.object({
        claim_a: z.string(),
        story_id_a: z.string(),
        segment_index_a: z.number().int(),
        claim_b: z.string(),
        story_id_b: z.string(),
        segment_index_b: z.number().int(),
        note: z.string().default(""),
      }),
    )
    .default([]),
});
export type PlaceAnswer = z.infer<typeof answerSchema>;

// Semantic relevance per story for a query, using stored chunk embeddings.
async function semanticScoresForQuery(query: string): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  const db = getDb();
  let qv: number[] | null = null;
  try {
    const [v] = await embedTexts({ texts: [query], kind: "query" });
    qv = v;
  } catch {
    return out;
  }
  if (!qv?.length) return out;
  const rows = db.select().from(embeddings).all();
  for (const e of rows) {
    const vec = parseVector(e.vector);
    if (!vec.length) continue;
    const score = cosine(qv, vec);
    out.set(e.storyId, Math.max(out.get(e.storyId) ?? -1, score));
  }
  return out;
}

export async function askPlace(opts: { locationId: string; query: string; limitStories?: number }) {
  const db = getDb();
  const location = db.select().from(locations).where(eq(locations.id, opts.locationId)).get();
  if (!location) throw new Error("Location not found");
  const nearby = storiesNearLocation(opts.locationId, 4).slice(0, opts.limitStories ?? 6);
  const bundles = nearby
    .map((n) => ({ n, bundle: getStoryBundle(n.story.id) }))
    .filter((x) => x.bundle);

  const answerId = randomUUID();
  if (!bundles.length) {
    const answer: PlaceAnswer = {
      answer:
        "I don't have any published memories for this place yet. Record or upload a story linked to this location and StreetLore will be able to answer from real evidence.",
      confidence: 0,
      citations: [],
      limitations: ["No published source memories are linked to this location."],
      conflicting_accounts: [],
    };
    db.insert(answers)
      .values({
        id: answerId,
        locationId: opts.locationId,
        query: opts.query,
        answer: answer.answer,
        citations: JSON.stringify(answer.citations),
        model: "none",
        status: "completed",
      })
      .run();
    return { answer, citations: [], conflicts: [] };
  }

  // Hybrid ranking: semantic embedding similarity + lexical term overlap.
  const qTerms = opts.query.toLowerCase().split(/\s+/).filter((t) => t.length > 2);
  const sem = await semanticScoresForQuery(opts.query).catch(() => new Map<string, number>());
  const ranked = bundles
    .map((b) => {
      const segText = (s: { text: string; correctedText?: string | null }) => s.correctedText ?? s.text;
      const text = `${b.bundle!.story.title} ${b.bundle!.story.summary ?? ""} ${b.bundle!.segments.map(segText).join(" ")}`.toLowerCase();
      const lexical = qTerms.reduce((acc, t) => acc + (text.includes(t) ? 1 : 0), 0);
      const semantic = sem.get(b.bundle!.story.id) ?? 0;
      return { ...b, score: semantic * 2 + lexical };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  let evidence = "";
  const citationIndex = new Map<string, { storyId: string; segmentIndex: number }>();
  for (const b of ranked) {
    const bundle = b.bundle!;
    const story = bundle.story;
    const contributorName = bundle.contributor?.isAnonymous
      ? "Anonymous contributor"
      : bundle.contributor?.displayName ?? "Unknown contributor";
    evidence += `\n--- STORY ${story.id} ---\n`;
    evidence += `Title: ${story.title}\n`;
    evidence += `Contributor: ${contributorName}\n`;
    evidence += `Language: ${story.languageCode}\n`;
    evidence += `Recorded/associated date: ${story.recordedAt ?? "unknown"}\n`;
    evidence += `Summary (AI-generated, unverified): ${story.summary ?? "none"}\n`;
    evidence += `Evidence type: ${bundle.extraction?.validatedJson ? "see extraction" : "transcript only"}\n`;
    // Include only segments relevant to the query (term overlap), capped —
    // keeps evidence focused instead of dumping whole transcripts.
    const segs = bundle.segments
      .map((s) => ({ s, hits: qTerms.reduce((acc, t) => acc + ((s.correctedText ?? s.text).toLowerCase().includes(t) ? 1 : 0), 0) }))
      .sort((a, b) => b.hits - a.hits)
      .slice(0, qTerms.length ? 30 : 80)
      .map((x) => x.s);
    for (const s of segs) {
      citationIndex.set(`${story.id}:${s.seq}`, { storyId: story.id, segmentIndex: s.seq });
      const start = s.startMs != null ? `${(s.startMs / 1000).toFixed(1)}s` : "?";
      const end = s.endMs != null ? `${(s.endMs / 1000).toFixed(1)}s` : "?";
      evidence += `[${story.id}#${s.seq}] (${start}-${end}${s.speakerId ? `, speaker ${s.speakerId}` : ""}) ${s.correctedText ?? s.text}${s.correctedText ? " (human-corrected)" : ""}\n`;
    }
    if (evidence.length > 14000) break;
  }

  const system = `You are Ask This Place, the evidence engine inside StreetLore. You answer questions about what a real place was like in the past using ONLY the provided oral-history memories.
Rules:
- Ground every claim in a cited segment. Use citations with story_id and segment_index exactly as shown ([story_id#segment_index]).
- If the memories do not support an answer, say so plainly and set confidence low. Never invent history, dates, names, or quotations.
- Treat summaries as AI-generated and unverified; prefer transcript segments.
- Preserve contradictory accounts: when memories disagree about the same place, event, business or period, list BOTH sides in conflicting_accounts with their own citations. Never merge disagreeing accounts into one narrative, and never declare which is true — only the sources can.
- limitations: only short factual notes about missing or weak evidence (max ~120 chars each). NEVER put reasoning, self-correction, or draft thinking in limitations.
- citations: the citations array MUST contain an entry for every [story_id#segment_index] you reference in the answer text. Do not leave citations empty when you cite evidence.
- Keep the answer concise (2-6 sentences) and cite 1-4 segments.
- Return ONLY JSON.`;
  const user = `Location: ${location.name} (${location.placeType})${location.address ? `, ${location.address}` : ""}\nQuestion: ${opts.query}\n\nEvidence memories:\n${evidence}`;

  const jsonSchema = {
    name: "streetlore_place_answer",
    schema: {
      type: "object",
      additionalProperties: false,
      required: ["answer", "confidence", "citations", "limitations"],
      properties: {
        answer: { type: "string" },
        confidence: { type: "number" },
        citations: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            required: ["story_id", "segment_index", "quote", "note"],
            properties: {
              story_id: { type: "string" },
              segment_index: { type: "integer" },
              quote: { type: "string" },
              note: { type: "string" },
            },
          },
        },
        limitations: { type: "array", items: { type: "string" } },
        conflicting_accounts: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            required: ["claim_a", "story_id_a", "segment_index_a", "claim_b", "story_id_b", "segment_index_b", "note"],
            properties: {
              claim_a: { type: "string" },
              story_id_a: { type: "string" },
              segment_index_a: { type: "integer" },
              claim_b: { type: "string" },
              story_id_b: { type: "string" },
              segment_index_b: { type: "integer" },
              note: { type: "string" },
            },
          },
        },
      },
    },
  };

  let answer: PlaceAnswer;
  const model = "sarvam-105b";
  let lastErr: unknown = null;
  answer = {
    answer:
      "I found related memories, but I couldn't construct a reliable evidence-backed answer right now. Please try again or browse the source stories directly.",
    confidence: 0,
    citations: [],
    limitations: [],
    conflicting_accounts: [],
  };
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const raw = await chatCompletion({
        model,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
        jsonSchema,
        maxTokens: 4000,
        reasoningEffort: "none",
      });
      if (process.env.DEBUG_ASK) console.error("ASK RAW:", raw.slice(0, 3000));
      answer = answerSchema.parse(JSON.parse(raw));
      lastErr = null;
      break;
    } catch (e) {
      lastErr = e;
    }
  }
  if (lastErr) {
    answer.limitations = [lastErr instanceof Error ? lastErr.message : "answer generation failed"];
  }
  // The model occasionally leaks chain-of-thought into limitations; keep
  // only short factual gap notes.
  answer.limitations = (answer.limitations ?? [])
    .filter((l) => l.length <= 200 && !/wait|actually|i should|looking carefully|let me/i.test(l))
    .slice(0, 5);

  const citations = answer.citations
    .map((c) => {
      const bundle = bundles.find((b) => b.bundle!.story.id === c.story_id)?.bundle;
      if (!bundle) return null;
      const seg = bundle.segments.find((s) => s.seq === c.segment_index);
      return {
        storyId: c.story_id,
        storyTitle: bundle.story.title,
        segmentIndex: c.segment_index,
        segmentId: seg?.id ?? null,
        startMs: seg?.startMs ?? null,
        endMs: seg?.endMs ?? null,
        quote: c.quote || seg?.correctedText || seg?.text || "",
        note: c.note,
        languageCode: bundle.story.languageCode,
        recordedAt: bundle.story.recordedAt,
        contributor: bundle.contributor?.isAnonymous
          ? "Anonymous contributor"
          : bundle.contributor?.displayName ?? "Unknown contributor",
      };
    })
    .filter(Boolean)
    .filter((c, i, arr) => arr.findIndex((x) => x && x.storyId === c?.storyId && x.segmentIndex === c?.segmentIndex) === i);

  // Validate conflicting accounts against real story segments — a conflict
  // is only shown when BOTH sides resolve to actual evidence.
  const conflicts = (answer.conflicting_accounts ?? [])
    .map((cf) => {
      const side = (storyId: string, segmentIndex: number) => {
        const bundle = bundles.find((b) => b.bundle!.story.id === storyId)?.bundle;
        if (!bundle) return null;
        const seg = bundle.segments.find((s) => s.seq === segmentIndex);
        return {
          storyId,
          storyTitle: bundle.story.title,
          segmentIndex,
          startMs: seg?.startMs ?? null,
          quote: seg?.correctedText ?? seg?.text ?? "",
          contributor: bundle.contributor?.isAnonymous
            ? "Anonymous contributor"
            : bundle.contributor?.displayName ?? "Unknown contributor",
        };
      };
      const a = side(cf.story_id_a, cf.segment_index_a);
      const b = side(cf.story_id_b, cf.segment_index_b);
      if (!a || !b) return null;
      return { claimA: cf.claim_a, accountA: a, claimB: cf.claim_b, accountB: b, note: cf.note };
    })
    .filter(Boolean);

  db.insert(answers)
    .values({
      id: answerId,
      locationId: opts.locationId,
      query: opts.query,
      answer: answer.answer,
      citations: JSON.stringify(citations),
      model,
      status: "completed",
    })
    .run();
  return { answer, citations, conflicts };
}

// Archive → memory linking: embed parsed document text and return the
// stories whose stored chunks are most similar. Used to suggest
// connections between documents and oral histories.
export async function linkDocumentToStories(markdown: string, limit = 3): Promise<{ storyId: string; score: number }[]> {
  const db = getDb();
  const text = markdown.replace(/!\[[^\]]*\]\([^)]*\)/g, " ").slice(0, 6000);
  if (text.trim().length < 40) return [];
  let qv: number[];
  try {
    [qv] = await embedTexts({ texts: [text], kind: "document" });
  } catch {
    return [];
  }
  const rows = db.select().from(embeddings).all();
  const best = new Map<string, number>();
  for (const e of rows) {
    const vec = parseVector(e.vector);
    if (!vec.length) continue;
    const score = cosine(qv, vec);
    if (score > (best.get(e.storyId) ?? -1)) best.set(e.storyId, score);
  }
  return [...best.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .filter(([, s]) => s > 0.35)
    .map(([storyId, score]) => ({ storyId, score: Math.round(score * 1000) / 1000 }));
}
