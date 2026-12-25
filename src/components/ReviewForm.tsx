"use client";

import { useState } from "react";
import Link from "next/link";

export default function ReviewForm({
  storyId,
  title,
  summary,
  visibility,
  status,
  shareToken,
}: {
  storyId: string;
  title: string;
  summary: string;
  visibility: string;
  status: string;
  shareToken: string | null;
}) {
  const [t, setT] = useState(title);
  const [s, setS] = useState(summary);
  const [v, setV] = useState(visibility);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const save = async (publish: boolean) => {
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/stories/${storyId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: t,
          summary: s || null,
          visibility: v,
          ...(publish ? { status: "published" } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Save failed");
      setMessage(publish ? "Published. It will appear on the Memory Map if public." : "Saved.");
      if (publish) setTimeout(() => window.location.reload(), 800);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const shareUrl = typeof window !== "undefined" && shareToken ? `${window.location.origin}/stories/${storyId}?key=${shareToken}` : "";

  return (
    <div className="card p-5">
      <h3 className="font-serif text-xl font-semibold">Review before sharing</h3>
      <p className="mt-1 text-sm text-[var(--color-ink-soft)]">
        Check the transcript and extraction below. Edit the title/summary, choose visibility, then publish.
      </p>
      <label className="mt-4 block">
        <span className="text-sm font-semibold">Title</span>
        <input value={t} onChange={(e) => setT(e.target.value)} className="mt-1 w-full rounded-xl border border-[var(--color-line)] bg-white px-3 py-2 text-sm" />
      </label>
      <label className="mt-3 block">
        <span className="text-sm font-semibold">Summary</span>
        <textarea value={s} onChange={(e) => setS(e.target.value)} rows={3} className="mt-1 w-full rounded-xl border border-[var(--color-line)] bg-white px-3 py-2 text-sm" />
      </label>
      <label className="mt-3 block">
        <span className="text-sm font-semibold">Visibility</span>
        <select value={v} onChange={(e) => setV(e.target.value)} className="mt-1 w-full rounded-xl border border-[var(--color-line)] bg-white px-3 py-2 text-sm">
          <option value="private">Private</option>
          <option value="family">Family (share link)</option>
          <option value="public">Public memory map</option>
        </select>
      </label>
      {message && <p className="mt-3 rounded-xl bg-[var(--color-paper-dark)] p-3 text-sm">{message}</p>}
      {v !== "public" && shareToken && (
        <div className="mt-3 rounded-xl border border-[var(--color-line)] bg-white p-3 text-xs">
          <p className="font-semibold">Family share link</p>
          <p className="mt-1 break-all text-[var(--color-indigo)]">{shareUrl}</p>
        </div>
      )}
      <div className="mt-4 flex flex-wrap gap-3">
        <button onClick={() => save(false)} disabled={saving} className="btn-ghost">Save draft</button>
        <button onClick={() => save(true)} disabled={saving || status === "published"} className="btn-primary">
          {status === "published" ? "Published" : "Publish memory"}
        </button>
        {status !== "pending_review" && status !== "published" && (
          <span className="self-center text-xs text-[var(--color-ink-soft)]">Status: {status}</span>
        )}
      </div>
      <p className="mt-3 text-xs text-[var(--color-ink-soft)]">
        Only public stories appear on the Memory Map and in Ask This Place. Family/private stories are reachable via the share link.
      </p>
    </div>
  );
}
