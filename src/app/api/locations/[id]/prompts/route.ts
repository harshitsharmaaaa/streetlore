import { NextResponse } from "next/server";
import { getLocation } from "@/lib/queries";
import { ensurePromptsForLocation } from "@/lib/prompts";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
  const { id } = await params;
  const location = getLocation(id);
  if (!location) return NextResponse.json({ error: "Location not found" }, { status: 404 });
  try {
    const prompts = await ensurePromptsForLocation(id);
    return NextResponse.json({ prompts });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Prompt generation failed", prompts: [] },
      { status: 502 },
    );
  }
}
