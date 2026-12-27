"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function TranscriptSegment({
  storyId,
  seq,
  startMs,
  speakerId,
  text,
  correctedText,
  editable,
}: {
  storyId: string;
  seq: number;
  startMs: number | null;
  speakerId: string | null;
  text: string;
  correctedText: string | null;
  editable: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(correctedText ?? text);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const corrected = !!correctedText && correctedText !== text;
  const shown = corrected ? correctedText : text;

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/stories/${storyId}/segments`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ seq, correctedText: draft === text ? null : draft }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error ?? `save failed (${res.status})`);
      }
      setEditing(false);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "save failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="rounded-xl border border-[var(--color-line)] bg-white p-3 text-sm">
      <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-ink-soft)]">
        <span className="font-semibold text-[var(--color-accent)]">
          {startMs != null ? `${Math.floor(startMs / 1000)}s` : "—"}
        </span>
        {speakerId && <span>speaker {speakerId}</span>}
        <span>segment {seq}</span>
        {corrected && (
          <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-medium text-emerald-800">
            human-corrected
          </span>
        )}
        {editable && !editing && (
          <button
            onClick={() => { setDraft(shown); setEditing(true); }}
            className="ml-auto text-xs font-semibold text-[var(--color-accent)] hover:underline"
          >
            Correct
          </button>
        )}
      </div>

      {editing ? (
        <div className="mt-2 space-y-2">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={3}
            className="w-full rounded-lg border border-[var(--color-line)] p-2 text-sm"
          />
          {corrected && (
            <p className="text-xs text-[var(--color-ink-soft)]">
              Machine transcript: <span className="line-through">{text}</span>
            </p>
          )}
          {error && <p className="text-xs text-red-600">{error}</p>}
          <div className="flex gap-2">
            <button
              onClick={save}
              disabled={saving}
              className="rounded-lg bg-[var(--color-accent)] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
            >
              {saving ? "Saving…" : "Save correction"}
            </button>
            <button
              onClick={() => setEditing(false)}
              className="rounded-lg border border-[var(--color-line)] px-3 py-1.5 text-xs font-semibold"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <>
          <p className="mt-1">{shown}</p>
          {corrected && (
            <p className="mt-1 text-xs text-[var(--color-ink-soft)]">
              Original (machine): <span className="line-through">{text}</span>
            </p>
          )}
        </>
      )}
    </div>
  );
}
