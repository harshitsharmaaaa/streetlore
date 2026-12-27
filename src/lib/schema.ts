import {
  sqliteTable,
  text,
  integer,
  real,
  primaryKey,
} from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";

export const contributors = sqliteTable("contributors", {
  id: text("id").primaryKey(),
  displayName: text("display_name").notNull(),
  isAnonymous: integer("is_anonymous", { mode: "boolean" })
    .notNull()
    .default(false),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const locations = sqliteTable("locations", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  placeType: text("place_type").notNull().default("neighbourhood"),
  address: text("address"),
  lat: real("lat").notNull(),
  lng: real("lng").notNull(),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const stories = sqliteTable("stories", {
  id: text("id").primaryKey(),
  contributorId: text("contributor_id")
    .notNull()
    .references(() => contributors.id),
  title: text("title").notNull(),
  summary: text("summary"),
  languageCode: text("language_code").notNull().default("en-IN"),
  recordedAt: text("recorded_at"),
  visibility: text("visibility", {
    enum: ["private", "family", "public"],
  })
    .notNull()
    .default("private"),
  isSynthetic: integer("is_synthetic", { mode: "boolean" })
    .notNull()
    .default(false),
  status: text("status", {
    enum: ["draft", "processing", "pending_review", "published", "failed"],
  })
    .notNull()
    .default("draft"),
  shareToken: text("share_token"),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const recordings = sqliteTable("recordings", {
  id: text("id").primaryKey(),
  storyId: text("story_id")
    .notNull()
    .references(() => stories.id, { onDelete: "cascade" }),
  filePath: text("file_path").notNull(),
  mimeType: text("mime_type"),
  durationSeconds: real("duration_seconds"),
  sizeBytes: integer("size_bytes"),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const transcriptSegments = sqliteTable("transcript_segments", {
  id: text("id").primaryKey(),
  storyId: text("story_id")
    .notNull()
    .references(() => stories.id, { onDelete: "cascade" }),
  recordingId: text("recording_id").references(() => recordings.id, {
    onDelete: "cascade",
  }),
  seq: integer("seq").notNull(),
  speakerId: text("speaker_id"),
  startMs: integer("start_ms"),
  endMs: integer("end_ms"),
  text: text("text").notNull(),
  correctedText: text("corrected_text"),
  correctedAt: text("corrected_at"),
  languageCode: text("language_code"),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const extractions = sqliteTable("extractions", {
  id: text("id").primaryKey(),
  storyId: text("story_id")
    .notNull()
    .references(() => stories.id, { onDelete: "cascade" }),
  model: text("model").notNull(),
  status: text("status").notNull(),
  rawJson: text("raw_json"),
  validatedJson: text("validated_json"),
  error: text("error"),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const entities = sqliteTable("entities", {
  id: text("id").primaryKey(),
  storyId: text("story_id")
    .notNull()
    .references(() => stories.id, { onDelete: "cascade" }),
  type: text("type").notNull(),
  name: text("name").notNull(),
  normalizedName: text("normalized_name").notNull(),
  segmentId: text("segment_id").references(() => transcriptSegments.id, {
    onDelete: "set null",
  }),
  confidence: real("confidence"),
  metadata: text("metadata"),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const entityRelations = sqliteTable("entity_relations", {
  id: text("id").primaryKey(),
  storyId: text("story_id")
    .notNull()
    .references(() => stories.id, { onDelete: "cascade" }),
  sourceEntityId: text("source_entity_id")
    .notNull()
    .references(() => entities.id, { onDelete: "cascade" }),
  targetEntityId: text("target_entity_id")
    .notNull()
    .references(() => entities.id, { onDelete: "cascade" }),
  relation: text("relation").notNull(),
  confidence: real("confidence"),
  segmentId: text("segment_id").references(() => transcriptSegments.id, {
    onDelete: "set null",
  }),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const storyLocations = sqliteTable(
  "story_locations",
  {
    storyId: text("story_id")
      .notNull()
      .references(() => stories.id, { onDelete: "cascade" }),
    locationId: text("location_id")
      .notNull()
      .references(() => locations.id, { onDelete: "cascade" }),
    role: text("role").notNull().default("primary"),
    confidence: real("confidence"),
  },
  (t) => [primaryKey({ columns: [t.storyId, t.locationId, t.role] })],
);

export const translations = sqliteTable("translations", {
  id: text("id").primaryKey(),
  storyId: text("story_id")
    .notNull()
    .references(() => stories.id, { onDelete: "cascade" }),
  targetLanguageCode: text("target_language_code").notNull(),
  kind: text("kind", { enum: ["title", "summary", "transcript"] }).notNull(),
  seq: integer("seq").notNull().default(0),
  sourceText: text("source_text"),
  translatedText: text("translated_text"),
  model: text("model"),
  status: text("status").notNull().default("pending"),
  error: text("error"),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const embeddings = sqliteTable("embeddings", {
  id: text("id").primaryKey(),
  storyId: text("story_id")
    .notNull()
    .references(() => stories.id, { onDelete: "cascade" }),
  chunkType: text("chunk_type").notNull(),
  chunkText: text("chunk_text").notNull(),
  vector: text("vector").notNull(),
  model: text("model").notNull(),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const processingJobs = sqliteTable("processing_jobs", {
  id: text("id").primaryKey(),
  storyId: text("story_id")
    .notNull()
    .references(() => stories.id, { onDelete: "cascade" }),
  type: text("type").notNull(),
  status: text("status", {
    enum: ["pending", "running", "completed", "failed"],
  })
    .notNull()
    .default("pending"),
  provider: text("provider"),
  externalId: text("external_id"),
  attempts: integer("attempts").notNull().default(0),
  payload: text("payload"),
  error: text("error"),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const consents = sqliteTable("consents", {
  id: text("id").primaryKey(),
  storyId: text("story_id")
    .notNull()
    .references(() => stories.id, { onDelete: "cascade" }),
  consentType: text("consent_type").notNull(),
  granted: integer("granted", { mode: "boolean" }).notNull(),
  userAgent: text("user_agent"),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const interviewPrompts = sqliteTable("interview_prompts", {
  id: text("id").primaryKey(),
  locationId: text("location_id")
    .notNull()
    .references(() => locations.id, { onDelete: "cascade" }),
  prompt: text("prompt").notNull(),
  languageCode: text("language_code"),
  ord: integer("ord").notNull().default(0),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const shareCollections = sqliteTable("share_collections", {
  id: text("id").primaryKey(),
  token: text("token").notNull().unique(),
  name: text("name").notNull(),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const shareCollectionStories = sqliteTable(
  "share_collection_stories",
  {
    collectionId: text("collection_id")
      .notNull()
      .references(() => shareCollections.id, { onDelete: "cascade" }),
    storyId: text("story_id")
      .notNull()
      .references(() => stories.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.collectionId, t.storyId] })],
);

export const answers = sqliteTable("answers", {
  id: text("id").primaryKey(),
  locationId: text("location_id").references(() => locations.id, {
    onDelete: "cascade",
  }),
  query: text("query").notNull(),
  answer: text("answer"),
  citations: text("citations"),
  model: text("model"),
  status: text("status").notNull().default("completed"),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const interviewSessions = sqliteTable("interview_sessions", {
  id: text("id").primaryKey(),
  locationId: text("location_id")
    .notNull()
    .references(() => locations.id, { onDelete: "cascade" }),
  languageCode: text("language_code").notNull().default("en-IN"),
  status: text("status").notNull().default("active"),
  topicsCovered: text("topics_covered").notNull().default("[]"),
  transcript: text("transcript").notNull().default("[]"),
  summary: text("summary"),
  storyId: text("story_id").references(() => stories.id),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const archiveDocuments = sqliteTable("archive_documents", {
  id: text("id").primaryKey(),
  locationId: text("location_id")
    .notNull()
    .references(() => locations.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  docType: text("doc_type").notNull().default("document"),
  languageCode: text("language_code").notNull().default("en-IN"),
  filePath: text("file_path").notNull(),
  mimeType: text("mime_type"),
  sarvamJobId: text("sarvam_job_id"),
  parseStatus: text("parse_status").notNull().default("pending"),
  parsedMarkdown: text("parsed_markdown"),
  relatedStories: text("related_stories"),
  status: text("status").notNull().default("pending_review"),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});
