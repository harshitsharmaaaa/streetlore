import Link from "next/link";
import { desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { contributors, stories } from "@/lib/schema";
import ModerationClient from "@/components/ModerationClient";

export const dynamic = "force-dynamic";

export default function AdminPage() {
  const db = getDb();
  const pending = db
    .select({ story: stories, contributor: contributors })
    .from(stories)
    .innerJoin(contributors, eq(contributors.id, stories.contributorId))
    .where(inArray(stories.status, ["pending_review", "processing", "failed"]))
    .orderBy(desc(stories.createdAt))
    .all();

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <p className="chip">Moderation</p>
      <h1 className="mt-3 font-serif text-4xl font-semibold">Review queue</h1>
      <p className="mt-2 text-[var(--color-ink-soft)]">
        New recordings land here after Sarvam processing. Publish approved memories to the map, keep them private, or remove them.
      </p>
      <div className="mt-8 space-y-4">
        {pending.length === 0 && (
          <div className="card p-8 text-center text-[var(--color-ink-soft)]">Queue is empty — nothing awaiting review.</div>
        )}
        {pending.map(({ story, contributor }) => (
          <ModerationClient
            key={story.id}
            story={{
              id: story.id,
              title: story.title,
              summary: story.summary,
              status: story.status,
              visibility: story.visibility,
              languageCode: story.languageCode,
              createdAt: story.createdAt,
              contributor: contributor.isAnonymous ? "Anonymous" : contributor.displayName,
            }}
          />
        ))}
      </div>
      <p className="mt-8 text-center text-xs text-[var(--color-ink-soft)]">
        Individual stories can also be reviewed at{" "}
        <Link href="/map" className="font-semibold text-[var(--color-indigo)] hover:underline">their story pages</Link>.
      </p>
    </div>
  );
}
