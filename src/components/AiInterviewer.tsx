"use client";

import { useState } from "react";
import Link from "next/link";

type Turn = { role: "interviewer" | "storyteller"; text: string };

export default function AiInterviewer({ locationId, locationName }: { locationId: string; locationName: string }) {
  const [open, setOpen] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [summary, setSummary] = useState<string | null>(null);
  const [storyId, setStoryId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/interviews", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ locationId, languageCode: "en-IN" }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "Failed to start");
      setSessionId(j.sessionId);
      setTurns([{ role: "interviewer", text: j.question }]);
      setDone(j.done);
      setOpen(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to start");
    } finally {
      setBusy(false);
    }
  }

  async function send() {
    const text = input.trim();
    if (!text || !sessionId || busy) return;
    setInput("");
    setBusy(true);
    setError(null);
    setTurns((t) => [...t, { role: "storyteller", text }]);
    try {
      const res = await fetch(`/api/interviews/${sessionId}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ answer: text }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "Failed");
      setTurns((t) => [...t, { role: "interviewer", text: j.question }]);
      setDone(j.done);
      if (j.summary) setSummary(j.summary);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function publish() {
    if (!sessionId) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/interviews/${sessionId}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "publish", isAnonymous: true }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "Failed");
      setStoryId(j.storyId);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <button
        onClick={start}
        disabled={busy}
        className="card mt-4 block w-full p-5 text-left hover:border-[var(--color-indigo)]"
      >
        <p className="font-serif text-lg font-semibold">🗣 Talk to the AI oral historian</p>
        <p className="mt-1 text-sm text-[var(--color-ink-soft)]">
          A guided conversation about {locationName} — the historian asks, you answer in your own words.
          {busy ? " Starting…" : ""}
        </p>
        {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      </button>
    );
  }

  return (
    <div className="card mt-4 p-5">
      <div className="flex items-center justify-between">
        <p className="font-serif text-lg font-semibold">AI oral historian — {locationName}</p>
        <span className="chip">{done ? "interview complete" : "in progress"}</span>
      </div>
      <div className="mt-4 max-h-96 space-y-3 overflow-y-auto">
        {turns.map((t, i) => (
          <div key={i} className={t.role === "interviewer" ? "pr-8" : "pl-8"}>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--color-ink-soft)]">
              {t.role === "interviewer" ? "Historian" : "You"}
            </p>
            <p className="mt-0.5 rounded-xl px-3 py-2 text-sm leading-relaxed"
               style={{ background: t.role === "interviewer" ? "var(--color-paper, #f4f1ea)" : "var(--color-indigo)", color: t.role === "interviewer" ? "inherit" : "#fff" }}>
              {t.text}
            </p>
          </div>
        ))}
        {busy && <p className="text-sm text-[var(--color-ink-soft)]">Historian is thinking…</p>}
      </div>
      {summary && (
        <div className="mt-4 rounded-xl border border-[var(--color-accent)]/40 bg-[var(--color-accent)]/5 p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-accent)]">Interview summary</p>
          <p className="mt-1 text-sm">{summary}</p>
        </div>
      )}
      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      {!done ? (
        <div className="mt-4 flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && send()}
            placeholder="Type your answer… (or say 'skip' / 'I'm done')"
            className="flex-1 rounded-lg border border-[var(--color-line)] bg-white px-3 py-2 text-sm"
            disabled={busy}
          />
          <button onClick={send} disabled={busy || !input.trim()} className="btn-primary !px-4 !py-2 text-sm">
            Send
          </button>
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          {storyId ? (
            <Link href={`/stories/${storyId}`} className="btn-primary !px-4 !py-2 text-sm">View saved story →</Link>
          ) : (
            <button onClick={publish} disabled={busy} className="btn-primary !px-4 !py-2 text-sm">
              Save interview as story draft
            </button>
          )}
          <p className="text-xs text-[var(--color-ink-soft)]">Saved privately for review — never auto-published.</p>
        </div>
      )}
    </div>
  );
}
