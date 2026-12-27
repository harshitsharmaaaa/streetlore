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

