import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createShareCollection } from "@/lib/queries";

export const dynamic = "force-dynamic";

const schema = z.object({
  name: z.string().min(1).max(120),
  storyIds: z.array(z.string()).min(1).max(50),
});

export async function POST(req: NextRequest) {
  const body = schema.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const { token } = createShareCollection(body.data.name, body.data.storyIds);
  return NextResponse.json({ token, url: `/share/${token}` });
}
