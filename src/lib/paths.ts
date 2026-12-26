import { cpSync, existsSync, mkdirSync } from "node:fs";
import path from "node:path";

// DATA_DIR lets serverless hosts (Netlify functions have a read-only
// bundle dir) point persistence at a writable location such as /tmp.
export const DATA_DIR =
  process.env.DATA_DIR ?? path.join(process.cwd(), "data");

export const SEED_DIR = path.join(process.cwd(), "seed-data");

export function dataFile(...segments: string[]): string {
  return path.join(DATA_DIR, ...segments);
}

// Stored file_path values historically look like "data/audio/x.wav".
// Resolve them relative to DATA_DIR regardless of the leading "data/".
export function resolveStoredPath(rel: string): string {
  const stripped = rel.replace(/^data[\\/]/, "");
  return path.isAbsolute(stripped) ? stripped : path.join(DATA_DIR, stripped);
}

// On a fresh writable DATA_DIR (e.g. serverless /tmp), hydrate it once
// from the bundled seed-data/ directory shipped with the deploy.
export function ensureSeedData(): void {
  const dbTarget = dataFile("streetlore.db");
  if (existsSync(dbTarget)) return;
  if (!existsSync(path.join(SEED_DIR, "streetlore.db"))) return;
  mkdirSync(DATA_DIR, { recursive: true });
  cpSync(SEED_DIR, DATA_DIR, { recursive: true });
}
