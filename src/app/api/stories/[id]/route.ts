import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { stories } from "@/lib/schema";
import { canViewStory, getStoryBundle } from "@/lib/queries";
import { eq } from "drizzle-orm";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, { params }: Params) {
  const { id } = await params;
  const key = req.nextUrl.searchParams.get("key");
  const story = getDb().select().from(stories).where(eq(stories.id, id)).get();
  if (!story) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!canViewStory(story, key)) {
    return NextResponse.json({ error: "This memory is private" }, { status: 403 });
  }
  const bundle = getStoryBundle(id);
  return NextResponse.json(bundle);
}

const patchSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  summary: z.string().trim().max(2000).optional().nullable(),
  visibility: z.enum(["private", "family", "public"]).optional(),
  status: z.enum(["draft", "processing", "pending_review", "published", "failed"]).optional(),
});

export async function PATCH(req: NextRequest, { params }: Params) {
  const { id } = await params;
  const db = getDb();
  const story = db.select().from(stories).where(eq(stories.id, id)).get();
  if (!story) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const body = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update", details: parsed.error.flatten() }, { status: 400 });
  }
  const update: Record<string, unknown> = { updatedAt: new Date().toISOString() };
  if (parsed.data.title !== undefined) update.title = parsed.data.title;
  if (parsed.data.summary !== undefined) update.summary = parsed.data.summary;
  if (parsed.data.visibility !== undefined) update.visibility = parsed.data.visibility;
  if (parsed.data.status !== undefined) {
    if (parsed.data.status === "published" && story.status !== "pending_review" && story.status !== "published") {
      return NextResponse.json({ error: "Story must finish processing before publishing" }, { status: 409 });
    }
    update.status = parsed.data.status;
  }
  db.update(stories).set(update).where(eq(stories.id, id)).run();
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  const { id } = await params;
  const db = getDb();
  const story = db.select().from(stories).where(eq(stories.id, id)).get();
  if (!story) return NextResponse.json({ error: "Not found" }, { status: 404 });
  db.delete(stories).where(eq(stories.id, id)).run();
  return NextResponse.json({ ok: true });
}
