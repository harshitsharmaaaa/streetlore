import { and, eq, lt } from "drizzle-orm";
import { getDb } from "./db";
import { processingJobs, stories } from "./schema";
import { processStory } from "./pipeline";

const POLL_MS = 2000;
const STALE_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 4;

let timer: ReturnType<typeof setInterval> | null = null;
let ticking = false;

async function recoverStale() {
  const db = getDb();
  const cutoff = new Date(Date.now() - STALE_MS).toISOString();
  const stale = db
    .select()
    .from(processingJobs)
    .where(and(eq(processingJobs.status, "running"), lt(processingJobs.updatedAt, cutoff)))
    .all();
  for (const job of stale) {
    const exhausted = job.attempts >= MAX_ATTEMPTS;
    db.update(processingJobs)
      .set({
        status: exhausted ? "failed" : "pending",
        error: exhausted
          ? job.error ?? "Job exceeded max attempts after stale recovery"
          : "Recovered stale running job",
        updatedAt: new Date().toISOString(),
      })
      .where(eq(processingJobs.id, job.id))
      .run();
    if (!exhausted) {
      db.update(stories)
        .set({ status: "processing", updatedAt: new Date().toISOString() })
        .where(eq(stories.id, job.storyId))
        .run();
    }
  }
}

async function runOne() {
  const db = getDb();
  const job = db
    .select()
    .from(processingJobs)
    .where(eq(processingJobs.status, "pending"))
    .orderBy(processingJobs.createdAt)
    .get();
  if (!job) return;
  const claim = db
    .update(processingJobs)
    .set({ status: "running", updatedAt: new Date().toISOString() })
    .where(and(eq(processingJobs.id, job.id), eq(processingJobs.status, "pending")))
    .run();
  if (!claim.changes) return;
  try {
    await processStory(job.storyId, job.id);
  } catch (e) {
    const fresh = db
      .select()
      .from(processingJobs)
      .where(eq(processingJobs.id, job.id))
      .get();
    if (fresh?.status === "failed" && fresh.attempts < MAX_ATTEMPTS) {
      db.update(processingJobs)
        .set({
          status: "pending",
          error: fresh.error ?? (e instanceof Error ? e.message : String(e)),
          updatedAt: new Date().toISOString(),
        })
        .where(eq(processingJobs.id, job.id))
        .run();
    }
  }
}

async function tick() {
  if (ticking) return;
  ticking = true;
  try {
    await recoverStale();
    await runOne();
  } catch (e) {
    console.error("worker tick failed", e);
  } finally {
    ticking = false;
  }
}

export function startWorker() {
  if (timer) return;
  timer = setInterval(() => void tick(), POLL_MS);
  timer.unref?.();
  void tick();
}

export function stopWorker() {
  if (timer) clearInterval(timer);
  timer = null;
}
