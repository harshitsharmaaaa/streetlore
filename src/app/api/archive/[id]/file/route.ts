import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { archiveDocuments } from "@/lib/schema";
import { resolveStoredPath } from "@/lib/paths";
import { readFileSync, existsSync } from "node:fs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  const { id } = await params;
  const db = getDb();
  const doc = db.select().from(archiveDocuments).where(eq(archiveDocuments.id, id)).get();
  if (!doc) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const abs = resolveStoredPath(doc.filePath);
  if (!existsSync(abs)) return NextResponse.json({ error: "File missing" }, { status: 404 });
  const buf = readFileSync(abs);
  const mime = doc.mimeType ?? "application/octet-stream";
  return new NextResponse(new Uint8Array(buf), {
    headers: { "Content-Type": mime, "Cache-Control": "private, max-age=3600" },
  });
}
