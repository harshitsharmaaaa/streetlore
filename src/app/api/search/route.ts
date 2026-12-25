import { NextRequest, NextResponse } from "next/server";
import { semanticSearch } from "@/lib/retrieval";
import { getDb } from "@/lib/db";
import { locations, storyLocations } from "@/lib/schema";
import { eq } from "drizzle-orm";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (q.length < 2) return NextResponse.json({ results: [] });
  const results = await semanticSearch({ query: q, limit: 20 });
  const db = getDb();
  const enriched = results.map((r) => {
    const loc = db
      .select({ location: locations })
      .from(storyLocations)
      .innerJoin(locations, eq(storyLocations.locationId, locations.id))
      .where(eq(storyLocations.storyId, r.story.id))
      .all()
      .map((x) => x.location)[0];
    return {
      id: r.story.id,
      title: r.story.title,
      summary: r.story.summary,
      languageCode: r.story.languageCode,
      recordedAt: r.story.recordedAt,
      visibility: r.story.visibility,
      status: r.story.status,
      contributor: r.contributor?.isAnonymous ? "Anonymous contributor" : r.contributor?.displayName,
      location: loc ? { id: loc.id, name: loc.name, lat: loc.lat, lng: loc.lng } : null,
      score: r.score,
    };
  });
  return NextResponse.json({ results: enriched });
}
