import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { mkdirSync } from "node:fs";
import path from "node:path";
import * as schema from "./schema";
import { DATA_DIR, ensureSeedData } from "./paths";

const DB_PATH =
  process.env.DATABASE_PATH ?? path.join(DATA_DIR, "streetlore.db");

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS contributors (
  id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  is_anonymous INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS locations (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  place_type TEXT NOT NULL DEFAULT 'neighbourhood',
  address TEXT,
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS stories (
  id TEXT PRIMARY KEY,
  contributor_id TEXT NOT NULL REFERENCES contributors(id),
  title TEXT NOT NULL,
  summary TEXT,
  language_code TEXT NOT NULL DEFAULT 'en-IN',
  recorded_at TEXT,
  visibility TEXT NOT NULL DEFAULT 'private' CHECK(visibility IN ('private','family','public')),
  is_synthetic INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','processing','pending_review','published','failed')),
  share_token TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS recordings (
  id TEXT PRIMARY KEY,
  story_id TEXT NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
  file_path TEXT NOT NULL,
  mime_type TEXT,
  duration_seconds REAL,
  size_bytes INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS transcript_segments (
  id TEXT PRIMARY KEY,
  story_id TEXT NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
  recording_id TEXT REFERENCES recordings(id) ON DELETE CASCADE,
  seq INTEGER NOT NULL,
  speaker_id TEXT,
  start_ms INTEGER,
  end_ms INTEGER,
  text TEXT NOT NULL,
  corrected_text TEXT,
  corrected_at TEXT,
  language_code TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS extractions (
  id TEXT PRIMARY KEY,
  story_id TEXT NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
  model TEXT NOT NULL,
  status TEXT NOT NULL,
  raw_json TEXT,
  validated_json TEXT,
  error TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS entities (
  id TEXT PRIMARY KEY,
  story_id TEXT NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  name TEXT NOT NULL,
  normalized_name TEXT NOT NULL,
  segment_id TEXT REFERENCES transcript_segments(id) ON DELETE SET NULL,
  confidence REAL,
  metadata TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS entity_relations (
  id TEXT PRIMARY KEY,
  story_id TEXT NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
  source_entity_id TEXT NOT NULL REFERENCES entities(id) ON DELETE CASCADE,
  target_entity_id TEXT NOT NULL REFERENCES entities(id) ON DELETE CASCADE,
  relation TEXT NOT NULL,
  confidence REAL,
  segment_id TEXT REFERENCES transcript_segments(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS story_locations (
  story_id TEXT NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
  location_id TEXT NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'primary',
  confidence REAL,
  PRIMARY KEY (story_id, location_id, role)
);
CREATE TABLE IF NOT EXISTS translations (
  id TEXT PRIMARY KEY,
  story_id TEXT NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
  target_language_code TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('title','summary','transcript')),
  seq INTEGER NOT NULL DEFAULT 0,
  source_text TEXT,
  translated_text TEXT,
  model TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  error TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS embeddings (
  id TEXT PRIMARY KEY,
  story_id TEXT NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
  chunk_type TEXT NOT NULL,
  chunk_text TEXT NOT NULL,
  vector TEXT NOT NULL,
  model TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS processing_jobs (
  id TEXT PRIMARY KEY,
  story_id TEXT NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','running','completed','failed')),
  provider TEXT,
  external_id TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  payload TEXT,
  error TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS consents (
  id TEXT PRIMARY KEY,
  story_id TEXT NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
  consent_type TEXT NOT NULL,
  granted INTEGER NOT NULL,
  user_agent TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS answers (
  id TEXT PRIMARY KEY,
  location_id TEXT REFERENCES locations(id) ON DELETE CASCADE,
  query TEXT NOT NULL,
  answer TEXT,
  citations TEXT,
  model TEXT,
  status TEXT NOT NULL DEFAULT 'completed',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS interview_prompts (
  id TEXT PRIMARY KEY,
  location_id TEXT NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
  prompt TEXT NOT NULL,
  language_code TEXT,
  ord INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS share_collections (
  id TEXT PRIMARY KEY,
  token TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS share_collection_stories (
  collection_id TEXT NOT NULL REFERENCES share_collections(id) ON DELETE CASCADE,
  story_id TEXT NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
  PRIMARY KEY (collection_id, story_id)
);
CREATE TABLE IF NOT EXISTS interview_sessions (
  id TEXT PRIMARY KEY,
  location_id TEXT NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
  language_code TEXT NOT NULL DEFAULT 'en-IN',
  status TEXT NOT NULL DEFAULT 'active',
  topics_covered TEXT NOT NULL DEFAULT '[]',
  transcript TEXT NOT NULL DEFAULT '[]',
  summary TEXT,
  story_id TEXT REFERENCES stories(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS archive_documents (
  id TEXT PRIMARY KEY,
  location_id TEXT NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  doc_type TEXT NOT NULL DEFAULT 'document',
  language_code TEXT NOT NULL DEFAULT 'en-IN',
  file_path TEXT NOT NULL,
  mime_type TEXT,
  sarvam_job_id TEXT,
  parse_status TEXT NOT NULL DEFAULT 'pending',
  parsed_markdown TEXT,
  related_stories TEXT,
  status TEXT NOT NULL DEFAULT 'pending_review',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_stories_status ON stories(status);
CREATE INDEX IF NOT EXISTS idx_stories_visibility ON stories(visibility);
CREATE INDEX IF NOT EXISTS idx_segments_story ON transcript_segments(story_id);
CREATE INDEX IF NOT EXISTS idx_entities_story ON entities(story_id);
CREATE INDEX IF NOT EXISTS idx_embeddings_story ON embeddings(story_id);
CREATE INDEX IF NOT EXISTS idx_story_locations_location ON story_locations(location_id);
`;

let dbInstance: ReturnType<typeof drizzle> | null = null;

declare global {
  var __streetloreDb: ReturnType<typeof drizzle> | undefined;
}

export function getDb() {
  if (dbInstance) return dbInstance;
  if (globalThis.__streetloreDb) {
    dbInstance = globalThis.__streetloreDb;
    return dbInstance;
  }
  ensureSeedData();
  mkdirSync(path.dirname(DB_PATH), { recursive: true });
  const sqlite = new Database(DB_PATH);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  sqlite.exec(SCHEMA_SQL);
  try { sqlite.exec("ALTER TABLE archive_documents ADD COLUMN related_stories TEXT"); } catch {}
  try { sqlite.exec("ALTER TABLE archive_documents ADD COLUMN parsed_markdown TEXT"); } catch {}
  try { sqlite.exec("ALTER TABLE transcript_segments ADD COLUMN corrected_text TEXT"); } catch {}
  try { sqlite.exec("ALTER TABLE transcript_segments ADD COLUMN corrected_at TEXT"); } catch {}
  dbInstance = drizzle(sqlite, { schema });
  globalThis.__streetloreDb = dbInstance;
  return dbInstance;
}

export function getSqlite() {
  return getDb().$client as Database.Database;
}
