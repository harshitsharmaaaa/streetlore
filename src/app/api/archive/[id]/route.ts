import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { archiveDocuments } from "@/lib/schema";
import { parseStatus, fetchParsedMarkdown, TERMINAL } from "@/lib/docai";
import { linkDocumentToStories } from "@/lib/retrieval";
import { resolveStoredPath } from "@/lib/paths";
import { existsSync } from "node:fs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  const { id } = await params;
  const db = getDb();
  const doc = db.select().from(archiveDocuments).where(eq(archiveDocuments.id, id)).get();
  if (!doc) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Lazily advance the parse job — works without a separate worker.
  if (doc.parseStatus === "parsing" && doc.sarvamJobId) {
    try {
      const st = await parseStatus(doc.sarvamJobId);
      if (st === "completed" || st === "partially_completed") {
        const md = await fetchParsedMarkdown(doc.sarvamJobId);
        const related = await linkDocumentToStories(md).catch(() => []);
        db.update(archiveDocuments)
          .set({ parseStatus: "done", parsedMarkdown: md, relatedStories: JSON.stringify(related) })
          .where(eq(archiveDocuments.id, id))
          .run();
        doc.parseStatus = "done";
        doc.parsedMarkdown = md;
        doc.relatedStories = JSON.stringify(related);
      } else if (TERMINAL.has(st)) {
        db.update(archiveDocuments).set({ parseStatus: "failed" }).where(eq(archiveDocuments.id, id)).run();
        doc.parseStatus = "failed";
      }
    } catch {
      // leave as parsing; client can retry
    }
  }

  const abs = resolveStoredPath(doc.filePath);
  const fileUrl = `/api/archive/${id}/file`;
  return NextResponse.json({
    id: doc.id,
    title: doc.title,
    docType: doc.docType,
    locationId: doc.locationId,
    languageCode: doc.languageCode,
    status: doc.status,
    parseStatus: doc.parseStatus,
    parsedMarkdown: doc.parsedMarkdown,
    relatedStories: doc.relatedStories ? JSON.parse(doc.relatedStories) : [],
    fileUrl: existsSync(abs) ? fileUrl : null,
    createdAt: doc.createdAt,
  });
}

type RelatedLink = { storyId: string; score: number; title?: string; status?: string };

/**
 * PATCH /api/archive/[id] — human review of a suggested document↔memory
 * link. Body: { storyId, linkStatus: "approved" | "rejected" | "suggested" }.
 * Links are suggestions until a human approves them — never presented as
 * verified corroboration.
 */
export async function PATCH(req: NextRequest, { params }: Params) {
  const { id } = await params;
  const db = getDb();
  const doc = db.select().from(archiveDocuments).where(eq(archiveDocuments.id, id)).get();
  if (!doc) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json().catch(() => null);
  const storyId = String(body?.storyId ?? "");
  const linkStatus = String(body?.linkStatus ?? "");
  if (!storyId || !["approved", "rejected", "suggested"].includes(linkStatus)) {
    return NextResponse.json({ error: "storyId and linkStatus (approved|rejected|suggested) required" }, { status: 400 });
  }

  const links: RelatedLink[] = doc.relatedStories ? JSON.parse(doc.relatedStories) : [];
  const link = links.find((l) => l.storyId === storyId);
  if (!link) return NextResponse.json({ error: "link not found" }, { status: 404 });
  link.status = linkStatus;

  db.update(archiveDocuments)
    .set({ relatedStories: JSON.stringify(links) })
    .where(eq(archiveDocuments.id, id))
    .run();
  return NextResponse.json({ ok: true, storyId, linkStatus });
}

