import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { askPlace } from "@/lib/retrieval";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

const schema = z.object({
  query: z.string().trim().min(3).max(500),
});

export async function POST(req: NextRequest, { params }: Params) {
  const { id } = await params;
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid question" }, { status: 400 });
  }
  try {
    const result = await askPlace({ locationId: id, query: parsed.data.query });
    return NextResponse.json(result);
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "ask failed" }, { status: 500 });
  }
}
