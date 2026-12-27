"use client";

import { useRef, useState } from "react";
import Link from "next/link";

type LocationOption = { id: string; name: string; placeType: string; storyCount: number };
type Citation = {
  storyId: string;
  storyTitle: string;
  segmentIndex: number;
  segmentId: string | null;
  startMs: number | null;
  endMs: number | null;
  quote: string;
  note: string;
  languageCode: string;
  recordedAt: string | null;
  contributor: string;
};
type ConflictAccount = {
  storyId: string;
  storyTitle: string;
  segmentIndex: number;
  startMs: number | null;
  quote: string;
  contributor: string;
};
type Conflict = {
  claimA: string;
  accountA: ConflictAccount;
  claimB: string;
  accountB: ConflictAccount;
  note: string;
};
type Answer = {
  answer: string;
  confidence: number;
  citations: Citation[];
  limitations: string[];
};

export default function AskBox({
  fixedLocation,
  locations,
}: {
  fixedLocation?: { id: string; name: string };
  locations?: LocationOption[];
}) {
  const [locationId, setLocationId] = useState(fixedLocation?.id ?? locations?.[0]?.id ?? "");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ answer: Answer; citations: Citation[]; conflicts?: Conflict[] } | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const listen = async (text: string) => {
    if (speaking) {
      audioRef.current?.pause();
      setSpeaking(false);
      return;
    }
    setSpeaking(true);
    try {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, languageCode: "en-IN" }),
      });
      if (!res.ok) throw new Error("TTS failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audioRef.current = audio;
      audio.onended = () => {
        setSpeaking(false);
        URL.revokeObjectURL(url);
      };
      await audio.play();
    } catch {
      setSpeaking(false);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!locationId || query.trim().length < 3) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch(`/api/locations/${locationId}/ask`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: query.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Request failed");
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card p-5">
      <form onSubmit={submit} className="space-y-3">
        {!fixedLocation && locations && (
          <select
            value={locationId}
            onChange={(e) => setLocationId(e.target.value)}
            className="w-full rounded-xl border border-[var(--color-line)] bg-white px-3 py-2 text-sm"
          >
            {locations.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name} ({l.storyCount} memories)
              </option>
            ))}
          </select>
        )}
        <textarea
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          rows={3}
          placeholder={fixedLocation ? `Ask about ${fixedLocation.name}… e.g. “What was here 40 years ago?”` : "Ask about a place…"}
          className="w-full resize-none rounded-xl border border-[var(--color-line)] bg-white px-3 py-2 text-sm outline-none focus:border-[var(--color-indigo)]"
        />
        <div className="flex flex-wrap gap-2">
          {["What was here decades ago?", "Who lived here?", "What changed over time?", "Any stories from the 80s?"].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setQuery(s)}
              className="chip hover:border-[var(--color-indigo)] hover:text-[var(--color-indigo)]"
            >
              {s}
            </button>
          ))}
        </div>
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs text-[var(--color-ink-soft)]">Answers cite original transcripts and audio timestamps.</p>
          <button type="submit" disabled={loading || !locationId} className="btn-primary !px-5 !py-2 text-sm disabled:opacity-50">
            {loading ? "Thinking…" : "Ask"}
          </button>
        </div>
      </form>
      {error && <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {result && (
        <div className="mt-5 space-y-4 border-t border-[var(--color-line)] pt-5">
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm leading-relaxed">{result.answer.answer}</p>
            <div className="flex shrink-0 flex-col items-end gap-2">
              <span className="chip">{Math.round(result.answer.confidence * 100)}% confidence</span>
              <button
                type="button"
                onClick={() => listen(result.answer.answer)}
                className="chip hover:border-[var(--color-indigo)]"
                title="Read the answer aloud (Sarvam Bulbul TTS)"
              >
                {speaking ? "⏸ Stop" : "🔊 Listen"}
              </button>
            </div>
          </div>
          {result.answer.limitations?.length > 0 && (
            <div className="rounded-xl bg-[var(--color-paper-dark)] p-3 text-xs text-[var(--color-ink-soft)]">
              <p className="font-semibold">Limitations</p>
              <ul className="mt-1 list-disc pl-4">
                {result.answer.limitations.map((l, i) => <li key={i}>{l}</li>)}
              </ul>
            </div>
          )}
          {result.conflicts && result.conflicts.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-ink-soft)]">
                Conflicting accounts — shown separately, not merged
              </p>
              <div className="mt-2 space-y-2">
                {result.conflicts.map((cf, i) => (
                  <div key={i} className="rounded-xl border border-amber-200 bg-amber-50/60 p-3 text-sm">
                    <div className="grid gap-3 sm:grid-cols-2">
                      {[
                        { claim: cf.claimA, acc: cf.accountA, label: "Account A" },
                        { claim: cf.claimB, acc: cf.accountB, label: "Account B" },
                      ].map(({ claim, acc, label }) => (
                        <div key={label} className="rounded-lg bg-white p-3">
                          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-ink-soft)]">{label}</p>
                          <p className="mt-1">{claim}</p>
                          <Link
                            href={`/stories/${acc.storyId}${acc.startMs != null ? `?t=${Math.floor(acc.startMs / 1000)}` : ""}`}
                            className="mt-2 inline-block text-xs font-semibold text-[var(--color-indigo)] hover:underline"
                          >
                            {acc.storyTitle} · {acc.contributor}
                            {acc.startMs != null ? ` · ${Math.floor(acc.startMs / 1000)}s` : ""}
                          </Link>
                          {acc.quote && <p className="mt-1 text-xs italic text-[var(--color-ink-soft)]">“{acc.quote.slice(0, 160)}{acc.quote.length > 160 ? "…" : ""}”</p>}
                        </div>
                      ))}
                    </div>
                    {cf.note && <p className="mt-2 text-xs text-[var(--color-ink-soft)]">{cf.note}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}
          {result.citations.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-ink-soft)]">Evidence</p>
              <div className="mt-2 space-y-2">
                {result.citations.map((c, i) => (
                  <div key={i} className="rounded-xl border border-[var(--color-line)] bg-white p-3 text-sm">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-ink-soft)]">
                      <Link
                        href={`/stories/${c.storyId}${c.startMs != null ? `?t=${Math.floor(c.startMs / 1000)}` : ""}`}
                        className="font-semibold text-[var(--color-indigo)] hover:underline"
                      >
                        {c.storyTitle}
                      </Link>
                      <span>· {c.contributor}</span>
                      {c.recordedAt && <span>· {c.recordedAt}</span>}
                      {c.startMs != null && <span>· {Math.floor(c.startMs / 1000)}s</span>}
                    </div>
                    <p className="mt-2 italic text-[var(--color-ink)]">“{c.quote}”</p>
                    {c.note && <p className="mt-1 text-xs text-[var(--color-ink-soft)]">{c.note}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
