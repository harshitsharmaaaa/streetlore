import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { archiveDocuments, locations, stories } from "@/lib/schema";
import { inArray } from "drizzle-orm";
import { dataFile } from "@/lib/paths";
import { submitParse } from "@/lib/docai";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BYTES = 20 * 1024 * 1024;
const ALLOWED = new Set(["application/pdf", "image/png", "image/jpeg", "image/webp", "image/tiff"]);

export async function GET(req: NextRequest) {
  const locationId = req.nextUrl.searchParams.get("locationId");
  const db = getDb();
  const rows = db.select().from(archiveDocuments).all();
  const filtered = locationId ? rows.filter((r) => r.locationId === locationId) : rows;
  // Enrich related-story suggestions with titles for display.
  const relIds = [...new Set(filtered.flatMap((r) => {
    try { return (JSON.parse(r.relatedStories || "[]") as { storyId: string }[]).map((x) => x.storyId); }
    catch { return []; }
  }))];
  const titleById = new Map<string, string>();
  if (relIds.length) {
    for (const s of db.select({ id: stories.id, title: stories.title }).from(stories).where(inArray(stories.id, relIds)).all()) {
      titleById.set(s.id, s.title);
    }
  }
  const documents = filtered.map((r) => ({
    ...r,
    relatedStories: (() => {
      try {
        return (JSON.parse(r.relatedStories || "[]") as { storyId: string; score: number }[])
          .map((x) => ({ ...x, title: titleById.get(x.storyId) ?? x.storyId }));
      } catch { return []; }
    })(),
  }));
  return NextResponse.json({ documents });
}

export async function POST(req: NextRequest) {
  const form = await req.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: "Expected multipart form" }, { status: 400 });
  const file = form.get("file");
  const locationId = String(form.get("locationId") ?? "");
  const title = String(form.get("title") ?? "").trim() || "Untitled document";
  const docType = String(form.get("docType") ?? "document");
  const languageCode = String(form.get("languageCode") ?? "en-IN");
  if (!(file instanceof File)) return NextResponse.json({ error: "file required" }, { status: 400 });
  const db = getDb();
  if (!db.select({ id: locations.id }).from(locations).where(eq(locations.id, locationId)).get()) {
    return NextResponse.json({ error: "Unknown location" }, { status: 400 });
  }
  const mime = file.type || "application/octet-stream";
  const okMime = ALLOWED.has(mime) || /\.(pdf|png|jpe?g|webp|tiff?)$/i.test(file.name);
  if (!okMime) return NextResponse.json({ error: "Unsupported file type (pdf or image)" }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "File too large (20MB max)" }, { status: 400 });

  const id = randomUUID();
  const dir = dataFile("archive");
  mkdirSync(dir, { recursive: true });
  const ext = path.extname(file.name).replace(".", "") || (mime === "application/pdf" ? "pdf" : "jpg");
  const rel = `archive/${id}.${ext}`;
  writeFileSync(path.join(dir, `${id}.${ext}`), Buffer.from(await file.arrayBuffer()));

  db.insert(archiveDocuments)
    .values({ id, locationId, title, docType, languageCode, filePath: rel, mimeType: mime, parseStatus: "parsing" })
    .run();

  try {
    const abs = path.join(dir, `${id}.${ext}`);
    const jobId = await submitParse({ filePath: abs, fileName: title, mimeType: mime, languageCode });
    db.update(archiveDocuments).set({ sarvamJobId: jobId }).where(eq(archiveDocuments.id, id)).run();
  } catch (e) {
    db.update(archiveDocuments).set({ parseStatus: "failed" }).where(eq(archiveDocuments.id, id)).run();
    return NextResponse.json({ error: e instanceof Error ? e.message : "Parse submit failed", id }, { status: 502 });
  }
  return NextResponse.json({ id });
}
