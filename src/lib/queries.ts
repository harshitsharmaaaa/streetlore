import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { getDb } from "./db";
import {
  contributors,
  embeddings,
  entities,
  entityRelations,
  extractions,
  locations,
  recordings,
  stories,
  storyLocations,
  transcriptSegments,
  translations,
} from "./schema";

export function visibleStoryWhere(extra?: ReturnType<typeof and>) {
  const base = eq(stories.visibility, "public");
  return extra ? and(base, extra) : base;
}

export function listLocationsWithCounts() {
  const db = getDb();
  const rows = db
    .select({
      id: locations.id,
      name: locations.name,
      description: locations.description,
      placeType: locations.placeType,
      address: locations.address,
      lat: locations.lat,
      lng: locations.lng,
      storyCount: sql<number>`count(distinct ${stories.id})`,
      latestStoryAt: sql<string | null>`max(${stories.createdAt})`,
    })
    .from(locations)
    .leftJoin(storyLocations, eq(storyLocations.locationId, locations.id))
    .leftJoin(
      stories,
      and(eq(stories.id, storyLocations.storyId), eq(stories.visibility, "public"), eq(stories.status, "published")),
    )
    .groupBy(locations.id)
    .all();
  return rows.map((r) => ({ ...r, storyCount: Number(r.storyCount ?? 0) }));
}

export function getLocation(id: string) {
  const db = getDb();
  return db.select().from(locations).where(eq(locations.id, id)).get();
}

export function listStoriesForLocation(locationId: string) {
  const db = getDb();
  return db
    .select({
      story: stories,
      contributor: contributors,
      role: storyLocations.role,
      confidence: storyLocations.confidence,
    })
    .from(storyLocations)
    .innerJoin(stories, eq(stories.id, storyLocations.storyId))
    .innerJoin(contributors, eq(contributors.id, stories.contributorId))
    .where(
      and(
        eq(storyLocations.locationId, locationId),
        eq(stories.visibility, "public"),
        eq(stories.status, "published"),
      ),
    )
    .orderBy(desc(stories.createdAt))
    .all();
}

export function getStoryBundle(id: string) {
  const db = getDb();
  const story = db.select().from(stories).where(eq(stories.id, id)).get();
  if (!story) return null;
  const contributor = db
    .select()
    .from(contributors)
    .where(eq(contributors.id, story.contributorId))
    .get();
  const recording = db
    .select()
    .from(recordings)
    .where(eq(recordings.storyId, id))
    .all()
    .at(0);
  const segments = db
    .select()
    .from(transcriptSegments)
    .where(eq(transcriptSegments.storyId, id))
    .all()
    .sort((a, b) => a.seq - b.seq);
  const extraction = db
    .select()
    .from(extractions)
    .where(and(eq(extractions.storyId, id), eq(extractions.status, "completed")))
    .all()
    .at(-1);
  const ents = db.select().from(entities).where(eq(entities.storyId, id)).all();
  const rels = db
    .select()
    .from(entityRelations)
    .where(eq(entityRelations.storyId, id))
    .all();
  const locs = db
    .select({ location: locations, role: storyLocations.role, confidence: storyLocations.confidence })
    .from(storyLocations)
    .innerJoin(locations, eq(storyLocations.locationId, locations.id))
    .where(eq(storyLocations.storyId, id))
    .all();
  const trans = db
    .select()
    .from(translations)
    .where(eq(translations.storyId, id))
    .all();
  return { story, contributor, recording, segments, extraction, entities: ents, relations: rels, locations: locs, translations: trans };
}

export function canViewStory(
  story: { visibility: string; shareToken: string | null },
  key?: string | null,
) {
  if (story.visibility === "public") return true;
  if (key && story.shareToken && key === story.shareToken) return true;
  return false;
}

export function listPublishedStories(limit = 200) {
  const db = getDb();
  return db
    .select({ story: stories, contributor: contributors })
    .from(stories)
    .innerJoin(contributors, eq(contributors.id, stories.contributorId))
    .where(and(eq(stories.visibility, "public"), eq(stories.status, "published")))
    .orderBy(desc(stories.createdAt))
    .limit(limit)
    .all();
}

export function getMapMemories() {
  const locationsWithCounts = listLocationsWithCounts().filter((l) => l.storyCount > 0);
  return locationsWithCounts.map((loc) => {
    const locStories = listStoriesForLocation(loc.id).map((s) => ({
      id: s.story.id,
      title: s.story.title,
      summary: s.story.summary,
      languageCode: s.story.languageCode,
      recordedAt: s.story.recordedAt,
      createdAt: s.story.createdAt,
      isSynthetic: s.story.isSynthetic,
      contributor: s.contributor?.isAnonymous ? "Anonymous contributor" : s.contributor?.displayName,
    }));
    return { ...loc, stories: locStories };
  });
}

export function getEmbeddingsForStories(storyIds: string[]) {
  const db = getDb();
  if (!storyIds.length) return [];
  return db
    .select()
    .from(embeddings)
    .where(inArray(embeddings.storyId, storyIds))
    .all();
}
