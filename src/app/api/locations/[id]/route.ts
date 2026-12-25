import { NextRequest, NextResponse } from "next/server";
import { getLocation, listStoriesForLocation } from "@/lib/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  const { id } = await params;
  const location = getLocation(id);
  if (!location) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ location, stories: listStoriesForLocation(id) });
}
