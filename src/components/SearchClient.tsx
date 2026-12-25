"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Result = {
  id: string;
  title: string;
  summary: string | null;
  languageCode: string;
  recordedAt: string | null;
  contributor: string | null;
  location: { id: string; name: string; lat: number; lng: number } | null;
  score: number;
};

export default function SearchClient() {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const query = q.trim();
    const t = setTimeout(async () => {
      if (query.length < 2) {
        setResults([]);
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
        const data = await res.json();
        setResults(data.results ?? []);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 350);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <div>
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search memories by meaning, place, person, event, or language…"
        className="w-full rounded-2xl border border-[var(--color-line)] bg-white px-4 py-3 text-base outline-none focus:border-[var(--color-indigo)]"
        autoFocus
      />
      <p className="mt-2 text-sm text-[var(--color-ink-soft)]">
        {loading ? "Searching…" : results.length ? `${results.length} memories found` : q.trim().length >= 2 ? "No public memories matched yet." : "Semantic + keyword search across published stories."}
      </p>
      <div className="mt-5 grid gap-4">
        {results.map((r) => (
          <Link key={r.id} href={`/stories/${r.id}`} className="card block p-5 hover:border-[var(--color-indigo)]">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-serif text-xl font-semibold">{r.title}</h3>
              <span className="chip">{r.languageCode}</span>
              {r.location && <span className="chip">{r.location.name}</span>}
            </div>
            {r.summary && <p className="mt-2 line-clamp-2 text-sm text-[var(--color-ink-soft)]">{r.summary}</p>}
            <p className="mt-3 text-xs text-[var(--color-ink-soft)]">
              {r.contributor ?? "Unknown contributor"} {r.recordedAt ? `· ${r.recordedAt}` : ""}
            </p>
          </Link>
        ))}
      </div>
    </div>
  );
}
