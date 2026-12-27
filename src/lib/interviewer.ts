import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "./db";
import { interviewSessions, locations, stories, storyLocations, transcriptSegments, contributors, consents } from "./schema";
import { chatCompletion } from "./sarvam";

export type Turn = { role: "interviewer" | "storyteller"; text: string };

const replySchema = z.object({
  question: z.string(),
  done: z.boolean(),
  topics: z.array(z.string()),
});

const SYSTEM = `You are a warm, patient oral historian interviewing an elder about their memories of a place. Rules:
- Ask ONE question at a time. Never stack questions.
- Follow up on interesting details the storyteller mentions (names, dates, places, routines, sensory details).
- Never repeat a topic already covered; use the covered-topics list.
- Never lead the answer or invent facts. If something is ambiguous, ask them to clarify.
- If the storyteller gives a very short answer, gently probe once, then move on.
- If they ask to skip, move to a new topic. If they ask to finish, set done=true.
- Capture names, places and dates the storyteller mentions in "topics" (short phrases).
- Reply in the storyteller's language/dialect where possible.
- After 8-14 exchanges or when the story feels complete, set done=true and write a one-paragraph "summary" of what was shared (put it in the question field is wrong — instead set done and leave question as a closing thank-you in their language).
Respond with JSON: {"question": "<next question or closing thanks>", "done": bool, "topics": ["..."]}`;

async function askModel(opts: {
  location: { name: string; description: string | null; placeType: string };
  languageCode: string;
  transcript: Turn[];
  topics: string[];
}): Promise<z.infer<typeof replySchema>> {
  const recent = opts.transcript.slice(-16);
  const convo = recent.map((t) => `${t.role === "interviewer" ? "Historian" : "Storyteller"}: ${t.text}`).join("\n");
  const raw = await chatCompletion({
    messages: [
      { role: "system", content: SYSTEM },
      {
        role: "user",
        content: `Place: ${opts.location.name} (${opts.location.placeType}). ${opts.location.description ?? ""}\nPreferred language: ${opts.languageCode}\nTopics already covered: ${opts.topics.join("; ") || "none yet"}\n\nConversation so far:\n${convo || "(interview just started — open with a warm question about what this place was like in their memory)"}\n\nReturn the next interviewer turn as JSON.`,
      },
    ],
    jsonSchema: {
      name: "interview_turn",
      schema: {
        type: "object",
        properties: {
          question: { type: "string" },
          done: { type: "boolean" },
          topics: { type: "array", items: { type: "string" } },
        },
        required: ["question", "done", "topics"],
        additionalProperties: false,
      },
    },
    maxTokens: 800,
    temperature: 0.6,
    reasoningEffort: "none",
  });
  return replySchema.parse(JSON.parse(raw));
}

function getSession(id: string) {
  return getDb().select().from(interviewSessions).where(eq(interviewSessions.id, id)).get();
}

export async function startInterview(locationId: string, languageCode = "en-IN") {
  const db = getDb();
  const location = db.select().from(locations).where(eq(locations.id, locationId)).get();
  if (!location) throw new Error("location not found");
  const id = randomUUID();
  db.insert(interviewSessions)
    .values({ id, locationId, languageCode, transcript: "[]", topicsCovered: "[]" })
    .run();
  const reply = await askModel({
    location,
    languageCode,
    transcript: [],
    topics: [],
  });
  const transcript: Turn[] = [{ role: "interviewer", text: reply.question }];
  db.update(interviewSessions)
    .set({
      transcript: JSON.stringify(transcript),
      topicsCovered: JSON.stringify(reply.topics),
      updatedAt: new Date().toISOString(),
    })
    .where(eq(interviewSessions.id, id))
    .run();
  return { sessionId: id, question: reply.question, done: reply.done, topics: reply.topics };
}

export async function answerInterview(sessionId: string, answer: string) {
  const db = getDb();
  const s = getSession(sessionId);
  if (!s) throw new Error("session not found");
  if (s.status !== "active") return { done: true, question: "", summary: s.summary };
  const location = db.select().from(locations).where(eq(locations.id, s.locationId)).get();
  if (!location) throw new Error("location not found");
  const transcript: Turn[] = JSON.parse(s.transcript || "[]");
  const topics: string[] = JSON.parse(s.topicsCovered || "[]");
  transcript.push({ role: "storyteller", text: answer });
  const reply = await askModel({
    location,
    languageCode: s.languageCode,
    transcript,
    topics,
  });
  transcript.push({ role: "interviewer", text: reply.question });
  const mergedTopics = Array.from(new Set([...topics, ...reply.topics])).slice(0, 40);
  const done = reply.done || transcript.filter((t) => t.role === "storyteller").length >= 14;
  let summary = s.summary;
  if (done && !summary) {
    try {
      summary = await chatCompletion({
        messages: [
          { role: "system", content: "Summarise this oral-history interview in 2-3 sentences. Preserve names, places and dates. Plain text only." },
          { role: "user", content: transcript.map((t) => `${t.role}: ${t.text}`).join("\n") },
        ],
        maxTokens: 400,
        temperature: 0.3,
        reasoningEffort: "none",
      });
    } catch { summary = null; }
  }
  db.update(interviewSessions)
    .set({
      transcript: JSON.stringify(transcript),
      topicsCovered: JSON.stringify(mergedTopics),
      status: done ? "completed" : "active",
      summary,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(interviewSessions.id, sessionId))
    .run();
  return { sessionId, question: reply.question, done, topics: mergedTopics, summary };
}

// Convert a finished interview into a reviewable story draft.
// No audio is fabricated — segments carry the typed transcript.
export async function publishInterview(sessionId: string, opts: { title?: string; contributorName?: string; isAnonymous?: boolean } = {}) {
  const db = getDb();
  const s = getSession(sessionId);
  if (!s) throw new Error("session not found");
  if (s.storyId) return { storyId: s.storyId };
  const transcript: Turn[] = JSON.parse(s.transcript || "[]");
  const storyId = randomUUID();
  const contributorId = randomUUID();
  db.insert(contributors)
    .values({ id: contributorId, displayName: opts.contributorName ?? "Interview contributor", isAnonymous: opts.isAnonymous ?? false })
    .run();
  db.insert(stories)
    .values({
      id: storyId,
      contributorId,
      title: opts.title ?? `Interview at ${s.locationId}`,
      summary: s.summary,
      languageCode: s.languageCode,
      visibility: "private",
      isSynthetic: false,
      status: "pending_review",
      shareToken: randomUUID(),
    })
    .run();
  db.insert(storyLocations)
    .values({ storyId, locationId: s.locationId, role: "primary", confidence: 1 })
    .run();
  db.insert(consents)
    .values({ id: randomUUID(), storyId, consentType: "interview_recording", granted: true, userAgent: "streetlore-interviewer" })
    .run();
  let seq = 0;
  for (const t of transcript) {
    db.insert(transcriptSegments)
      .values({
        id: randomUUID(),
        storyId,
        recordingId: null,
        seq: seq++,
        speakerId: t.role === "interviewer" ? "historian" : "storyteller",
        startMs: null,
        endMs: null,
        text: t.text,
        languageCode: s.languageCode,
      })
      .run();
  }
  db.update(interviewSessions).set({ storyId, updatedAt: new Date().toISOString() }).where(eq(interviewSessions.id, sessionId)).run();
  return { storyId };
}
