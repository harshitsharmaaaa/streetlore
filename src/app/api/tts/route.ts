import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { textToSpeech } from "@/lib/sarvam";

export const dynamic = "force-dynamic";

const schema = z.object({
  text: z.string().min(1).max(4000),
  languageCode: z.string().default("en-IN"),
});

export async function POST(req: NextRequest) {
  const body = schema.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  try {
    const audio = await textToSpeech({
      text: body.data.text,
      languageCode: body.data.languageCode,
    });
    return new NextResponse(new Uint8Array(audio), {
      headers: { "Content-Type": "audio/wav", "Cache-Control": "private, max-age=3600" },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "TTS failed" },
      { status: 502 },
    );
  }
}
