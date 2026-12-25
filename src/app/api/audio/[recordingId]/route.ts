import { NextRequest, NextResponse } from "next/server";
import { createReadStream, existsSync } from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { getDb } from "@/lib/db";
import { recordings, stories } from "@/lib/schema";
import { canViewStory } from "@/lib/queries";
import { eq } from "drizzle-orm";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ recordingId: string }> };

export async function GET(req: NextRequest, { params }: Params) {
  const { recordingId } = await params;
  const db = getDb();
  const rec = db.select().from(recordings).where(eq(recordings.id, recordingId)).get();
  if (!rec) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const story = db.select().from(stories).where(eq(stories.id, rec.storyId)).get();
  if (!story) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const key = req.nextUrl.searchParams.get("key");
  if (!canViewStory(story, key)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const dataRoot = path.resolve(process.cwd(), "data") + path.sep;
  const abs = path.resolve(/* turbopackIgnore: true */ process.cwd(), rec.filePath);
  if (!abs.startsWith(dataRoot)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (!existsSync(abs)) return NextResponse.json({ error: "Audio file missing" }, { status: 404 });
  const ext = path.extname(abs).toLowerCase();
  const mime =
    rec.mimeType ??
    (ext === ".mp3" ? "audio/mpeg" : ext === ".wav" ? "audio/wav" : ext === ".m4a" ? "audio/mp4" : ext === ".ogg" ? "audio/ogg" : "audio/webm");
  const stream = Readable.toWeb(createReadStream(abs)) as ReadableStream;
  return new NextResponse(stream, {
    headers: {
      "Content-Type": mime,
      "Content-Length": String(rec.sizeBytes ?? 0),
      "Cache-Control": "private, max-age=3600",
    },
  });
}
