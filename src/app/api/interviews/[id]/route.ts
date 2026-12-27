import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { answerInterview, publishInterview } from "@/lib/interviewer";
import { getDb } from "@/lib/db";
import { interviewSessions } from "@/lib/schema";
import { eq } from "drizzle-orm";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  const { id } = await params;
  const s = getDb().select().from(interviewSessions).where(eq(interviewSessions.id, id)).get();
  if (!s) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({
    id: s.id,
    status: s.status,
    languageCode: s.languageCode,
    summary: s.summary,
    storyId: s.storyId,
    transcript: JSON.parse(s.transcript || "[]"),
    topics: JSON.parse(s.topicsCovered || "[]"),
  });
}

const postSchema = z.union([
  z.object({ answer: z.string().min(1).max(4000) }),
  z.object({ action: z.literal("publish"), title: z.string().optional(), contributorName: z.string().optional(), isAnonymous: z.boolean().optional() }),
]);

export async function POST(req: NextRequest, { params }: Params) {
  const { id } = await params;
  const parsed = postSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  try {
    if ("answer" in parsed.data) {
      const result = await answerInterview(id, parsed.data.answer);
      return NextResponse.json(result);
    }
    const result = await publishInterview(id, parsed.data);
    return NextResponse.json(result);
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Failed" }, { status: 500 });
  }
}
