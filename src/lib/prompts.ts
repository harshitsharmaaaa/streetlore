import { z } from "zod";
import { getDb } from "./db";
import { locations, interviewPrompts } from "./schema";
import { eq } from "drizzle-orm";
import { chatCompletion } from "./sarvam";

const promptSchema = z.object({ prompts: z.array(z.string().min(5)).min(4).max(8) });

export function listPrompts(locationId: string) {
  return getDb()
    .select()
    .from(interviewPrompts)
    .where(eq(interviewPrompts.locationId, locationId))
    .orderBy(interviewPrompts.ord)
    .all();
}

export async function ensurePromptsForLocation(locationId: string) {
  const existing = listPrompts(locationId);
  if (existing.length) return existing;
  const location = getDb().select().from(locations).where(eq(locations.id, locationId)).get();
  if (!location) return [];
  const raw = await chatCompletion({
    messages: [
      {
        role: "system",
        content:
          "You write gentle oral-history interview prompts for elderly storytellers. Output JSON only.",
      },
      {
        role: "user",
        content: `Write 6 interview questions a grandchild could ask an elder about memories of "${location.name}" (${location.placeType}, ${location.address ?? "New Delhi"}). Questions should invite personal stories: what it looked like, what they did there, who they knew, what changed. Warm, simple, one sentence each. Return {"prompts": ["...", ...]} in English.`,
      },
    ],
    maxTokens: 1200,
    temperature: 0.7,
    reasoningEffort: "none",
  });
  const parsed = promptSchema.parse(JSON.parse(raw));
  const db = getDb();
  parsed.prompts.forEach((p, i) => {
    db.insert(interviewPrompts)
      .values({
        id: `prompt-${locationId}-${i}-${Date.now().toString(36)}`,
        locationId,
        prompt: p,
        ord: i,
      })
      .run();
  });
  return listPrompts(locationId);
}
