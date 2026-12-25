"use client";

import { useState } from "react";
import Link from "next/link";

type Story = {
  id: string;
  title: string;
  summary: string | null;
  status: string;
  visibility: string;
  languageCode: string;
  createdAt: string;
  contributor: string;
};

export default function ModerationClient({ story }: { story: Story }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [removed, setRemoved] = useState(false);

  const act = async (action: "publish" | "private" | "delete") => {
    setBusy(action);
    try {
      if (action === "delete") {
        await fetch(`/api/stories/${story.id}`, { method: "DELETE" });
        setRemoved(true);
        return;
      }
      const body =
        action === "publish"
          ? { status: "published", visibility: "public" }
          : { status: "published", visibility: "private" };
      await fetch(`/api/stories/${story.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      setRemoved(true);
    } finally {
      setBusy(null);
    }
  };

  if (removed) return null;

  const canPublish = story.status === "pending_review" || story.status === "published";

  return (
    <div className="card p-5">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-serif text-lg font-semibold">{story.title}</h3>
        <span className="chip">{story.status}</span>
        <span className="chip">{story.languageCode}</span>
      </div>
      {story.summary && <p className="mt-2 line-clamp-2 text-sm text-[var(--color-ink-soft)]">{story.summary}</p>}
      <p className="mt-2 text-xs text-[var(--color-ink-soft)]">
        {story.contributor} · {story.createdAt?.slice(0, 10)}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link href={`/stories/${story.id}`} className="btn-ghost !px-4 !py-2 text-sm">Review</Link>
        {canPublish && story.status !== "published" && (
          <button type="button" onClick={() => act("publish")} disabled={busy !== null} className="btn-primary !px-4 !py-2 text-sm disabled:opacity-50">
            {busy === "publish" ? "…" : "Publish to map"}
          </button>
        )}
        <button type="button" onClick={() => act("private")} disabled={busy !== null} className="btn-ghost !px-4 !py-2 text-sm disabled:opacity-50">
          {busy === "private" ? "…" : "Keep private"}
        </button>
        <button type="button" onClick={() => act("delete")} disabled={busy !== null} className="btn-ghost !px-4 !py-2 text-sm !text-red-600 disabled:opacity-50">
          {busy === "delete" ? "…" : "Delete"}
        </button>
      </div>
    </div>
  );
}
