"use client";

import { useEffect, useMemo, useState } from "react";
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

function yearOf(r: Result) {
  const src = r.recordedAt ?? "";
  const m = src.match(/(19|20)\d{2}/);
  return m ? Number(m[0]) : null;
}

export default function SearchClient() {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [loading, setLoading] = useState(false);
  const [lang, setLang] = useState("all");
  const [decade, setDecade] = useState("all");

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

  const languages = useMemo(
    () => Array.from(new Set(results.map((r) => r.languageCode))).sort(),
    [results],
  );
  const decades = useMemo(() => {
    const set = new Set<number>();
    results.forEach((r) => {
      const y = yearOf(r);
      if (y) set.add(Math.floor(y / 10) * 10);
    });
    return Array.from(set).sort((a, b) => b - a);
  }, [results]);

  const filtered = results.filter((r) => {
    if (lang !== "all" && r.languageCode !== lang) return false;
    if (decade !== "all") {
      const y = yearOf(r);
      if (y == null || Math.floor(y / 10) * 10 !== Number(decade)) return false;
    }
    return true;
  });

  return (
    <div>
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search memories by meaning, place, person, event, or language…"
        className="w-full rounded-2xl border border-[var(--color-line)] bg-white px-4 py-3 text-base outline-none focus:border-[var(--color-indigo)]"
        autoFocus
      />
      {results.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          <select value={lang} onChange={(e) => setLang(e.target.value)} className="rounded-xl border border-[var(--color-line)] bg-white px-3 py-1.5 text-sm">
            <option value="all">All languages</option>
            {languages.map((l) => (
              <option key={l} value={l}>{l}</option>
            ))}
          </select>
          <select value={decade} onChange={(e) => setDecade(e.target.value)} className="rounded-xl border border-[var(--color-line)] bg-white px-3 py-1.5 text-sm">
            <option value="all">All decades</option>
            {decades.map((d) => (
              <option key={d} value={d}>{d}s</option>
            ))}
          </select>
          {(lang !== "all" || decade !== "all") && (
            <button
              type="button"
              onClick={() => { setLang("all"); setDecade("all"); }}
              className="text-xs font-semibold text-[var(--color-indigo)] hover:underline"
            >
              Clear filters
            </button>
          )}
        </div>
      )}
      <p className="mt-2 text-sm text-[var(--color-ink-soft)]">
        {loading
          ? "Searching…"
          : filtered.length
            ? `${filtered.length} ${filtered.length === results.length ? "" : "of "}${results.length} memories found`
            : q.trim().length >= 2
              ? results.length ? "No memories match these filters." : "No public memories matched yet."
              : "Semantic + keyword search across published stories."}
      </p>
      <div className="mt-5 grid gap-4">
        {filtered.map((r) => (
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
