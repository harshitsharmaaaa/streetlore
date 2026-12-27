import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { startInterview } from "@/lib/interviewer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  locationId: z.string().min(1),
  languageCode: z.string().default("en-IN"),
});

export async function POST(req: NextRequest) {
  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  try {
    const result = await startInterview(parsed.data.locationId, parsed.data.languageCode);
    return NextResponse.json(result);
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Failed" }, { status: 500 });
  }
}
