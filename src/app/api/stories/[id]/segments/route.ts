import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb, getSqlite } from "@/lib/db";
import { stories, transcriptSegments } from "@/lib/schema";

const EDITABLE = new Set(["draft", "private", "pending_review"]);

/**
 * PATCH /api/stories/[id]/segments — human transcript correction.
 * Body: { seq: number, correctedText: string | null }
 * Corrections are only allowed before publication; the raw machine
 * transcript (text) is never overwritten — provenance is preserved.
 */
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const db = getDb();
  const story = db.select().from(stories).where(eq(stories.id, id)).get();
  if (!story) return NextResponse.json({ error: "not found" }, { status: 404 });
  if (!EDITABLE.has(story.status)) {
    return NextResponse.json(
      { error: `transcript is locked once a story is ${story.status}` },
      { status: 409 },
    );
  }

  const body = await req.json().catch(() => null);
  const seq = Number(body?.seq);
  const correctedText = body?.correctedText;
  if (!Number.isInteger(seq) || seq < 0) {
    return NextResponse.json({ error: "seq required" }, { status: 400 });
  }
  if (correctedText !== null && typeof correctedText !== "string") {
    return NextResponse.json({ error: "correctedText must be string or null" }, { status: 400 });
  }
  if (typeof correctedText === "string" && correctedText.length > 20000) {
    return NextResponse.json({ error: "correctedText too long" }, { status: 400 });
  }

  const seg = db
    .select()
    .from(transcriptSegments)
    .where(and(eq(transcriptSegments.storyId, id), eq(transcriptSegments.seq, seq)))
    .get();
  if (!seg) return NextResponse.json({ error: "segment not found" }, { status: 404 });

  const value = correctedText?.trim() ? correctedText.trim() : null;
  db.update(transcriptSegments)
    .set({
      correctedText: value,
      correctedAt: value ? new Date().toISOString() : null,
    })
    .where(eq(transcriptSegments.id, seg.id))
    .run();

  getSqlite().prepare("UPDATE stories SET updated_at = datetime('now') WHERE id = ?").run(id);
  return NextResponse.json({ ok: true, seq, correctedText: value });
}
