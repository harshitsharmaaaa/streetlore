import { NextRequest, NextResponse } from "next/server";
import { after } from "next/server";
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { getDb } from "@/lib/db";
import {
  contributors,
  consents,
  locations,
  processingJobs,
  recordings,
  stories,
  storyLocations,
} from "@/lib/schema";
import { eq } from "drizzle-orm";
import { processStory } from "@/lib/pipeline";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_AUDIO = new Set([
  "audio/webm",
  "audio/mp4",
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/x-wav",
  "audio/wave",
  "audio/aac",
  "audio/ogg",
  "audio/flac",
  "audio/x-m4a",
  "video/webm",
]);

const EXT_BY_MIME: Record<string, string> = {
  "audio/webm": "webm",
  "video/webm": "webm",
  "audio/mp4": "m4a",
  "audio/x-m4a": "m4a",
  "audio/mpeg": "mp3",
  "audio/mp3": "mp3",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "audio/wave": "wav",
  "audio/aac": "aac",
  "audio/ogg": "ogg",
  "audio/flac": "flac",
};

const createSchema = z.object({
  contributorName: z.string().trim().min(1).max(120),
  isAnonymous: z.boolean().default(false),
  languageCode: z.string().trim().min(2).max(10).default("en-IN"),
  recordedAt: z.string().trim().max(40).optional().nullable(),
  visibility: z.enum(["private", "family", "public"]).default("private"),
  consent: z.literal("true"),
  locationId: z.string().trim().optional().nullable(),
  lat: z.coerce.number().min(-90).max(90).optional().nullable(),
  lng: z.coerce.number().min(-180).max(180).optional().nullable(),
  locationName: z.string().trim().max(160).optional().nullable(),
  locationDescription: z.string().trim().max(500).optional().nullable(),
  durationSeconds: z.coerce.number().min(0).max(7200).optional().nullable(),
  keyterms: z.string().optional().nullable(),
});

export async function POST(req: NextRequest) {
  const db = getDb();
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "Expected multipart form data" }, { status: 400 });
  }
  const audio = form.get("audio");
  if (!(audio instanceof File)) {
    return NextResponse.json({ error: "Audio file is required" }, { status: 400 });
  }
  const mime = audio.type || "application/octet-stream";
  const allowed = ALLOWED_AUDIO.has(mime) || /\.(webm|mp3|wav|m4a|aac|ogg|flac)$/i.test(audio.name);
  if (!allowed) {
    return NextResponse.json({ error: "Unsupported audio format" }, { status: 415 });
  }
  if (audio.size > 60 * 1024 * 1024) {
    return NextResponse.json({ error: "Audio file is too large (max 60MB)" }, { status: 413 });
  }

  const fields = Object.fromEntries(form.entries());
  const parsed = createSchema.safeParse({
    contributorName: fields.contributorName,
    isAnonymous: fields.isAnonymous === "true" || fields.isAnonymous === "on",
    languageCode: fields.languageCode || "en-IN",
    recordedAt: fields.recordedAt || null,
    visibility: fields.visibility || "private",
    consent: fields.consent,
    locationId: fields.locationId || null,
    lat: fields.lat || null,
    lng: fields.lng || null,
    locationName: fields.locationName || null,
    locationDescription: fields.locationDescription || null,
    durationSeconds: fields.durationSeconds || null,
    keyterms: fields.keyterms || null,
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid submission", details: parsed.error.flatten() }, { status: 400 });
  }
  const input = parsed.data;
  if (!input.locationId && (input.lat == null || input.lng == null)) {
    return NextResponse.json({ error: "A location is required: pick a place on the map or enable GPS." }, { status: 400 });
  }

  const audioDir = path.join(process.cwd(), "data", "audio");
  mkdirSync(audioDir, { recursive: true });
  const ext = EXT_BY_MIME[mime] ?? path.extname(audio.name).replace(".", "") ?? "webm";
  const recordingId = randomUUID();
  const storyId = randomUUID();
  const contributorId = randomUUID();
  const jobId = randomUUID();
  const shareToken = randomUUID();
  const relPath = path.join("data", "audio", `${recordingId}.${ext}`);
  const absPath = path.join(process.cwd(), relPath);
  writeFileSync(absPath, Buffer.from(await audio.arrayBuffer()));

  db.insert(contributors)
    .values({
      id: contributorId,
      displayName: input.isAnonymous ? "Anonymous contributor" : input.contributorName,
      isAnonymous: input.isAnonymous,
    })
    .run();

  let locationId = input.locationId ?? null;
  if (!locationId) {
    locationId = randomUUID();
    db.insert(locations)
      .values({
        id: locationId,
        name: input.locationName?.trim() || "Dropped pin",
        description: input.locationDescription ?? null,
        placeType: "point",
        lat: input.lat!,
        lng: input.lng!,
      })
      .run();
  } else {
    const exists = db.select({ id: locations.id }).from(locations).where(eq(locations.id, locationId!)).get();
    if (!exists) {
      return NextResponse.json({ error: "Unknown location" }, { status: 400 });
    }
  }

  db.insert(stories)
    .values({
      id: storyId,
      contributorId,
      title: "Untitled memory",
      summary: null,
      languageCode: input.languageCode,
      recordedAt: input.recordedAt ?? null,
      visibility: input.visibility,
      isSynthetic: false,
      status: "processing",
      shareToken,
    })
    .run();

  db.insert(recordings)
    .values({
      id: recordingId,
      storyId,
      filePath: relPath,
      mimeType: mime,
      durationSeconds: input.durationSeconds ?? null,
      sizeBytes: audio.size,
    })
    .run();

  db.insert(storyLocations)
    .values({ storyId, locationId: locationId!, role: "primary", confidence: 1 })
    .run();

  db.insert(consents)
    .values([
      {
        id: randomUUID(),
        storyId,
        consentType: "informed_recording_consent",
        granted: true,
        userAgent: req.headers.get("user-agent"),
      },
      {
        id: randomUUID(),
        storyId,
        consentType: "publication_permission",
        granted: input.visibility !== "private",
        userAgent: req.headers.get("user-agent"),
      },
    ])
    .run();

  db.insert(processingJobs)
    .values({
      id: jobId,
      storyId,
      type: "process",
      status: "pending",
      provider: "sarvam",
      payload: JSON.stringify({ keyterms: input.keyterms ?? null }),
    })
    .run();

  after(async () => {
    try {
      await processStory(storyId, jobId);
    } catch (e) {
      console.error("processStory failed", storyId, e);
    }
  });

  return NextResponse.json({ storyId, jobId, shareToken, status: "processing" });
}
