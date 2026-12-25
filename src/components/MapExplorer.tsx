"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";

type StoryPin = {
  id: string;
  title: string;
  summary: string | null;
  languageCode: string;
  recordedAt: string | null;
  createdAt: string;
  isSynthetic: boolean;
  contributor: string | null;
};

type MemoryLocation = {
  id: string;
  name: string;
  description: string | null;
  placeType: string;
  address: string | null;
  lat: number;
  lng: number;
  storyCount: number;
  stories: StoryPin[];
};

function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}

function yearOf(story: StoryPin) {
  const src = story.recordedAt ?? story.createdAt ?? "";
  const m = src.match(/(19|20)\d{2}/);
  return m ? Number(m[0]) : null;
}

export default function MapExplorer({ memories }: { memories: MemoryLocation[] }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import("maplibre-gl").Map | null>(null);
  const markersRef = useRef<import("maplibre-gl").Marker[]>([]);
  const [query, setQuery] = useState("");
  const [language, setLanguage] = useState("all");
  const [decade, setDecade] = useState("all");
  const [placeType, setPlaceType] = useState("all");
  const [ready, setReady] = useState(false);

  const languages = useMemo(
    () => Array.from(new Set(memories.flatMap((m) => m.stories.map((s) => s.languageCode)))).sort(),
    [memories],
  );
  const decades = useMemo(() => {
    const set = new Set<number>();
    memories.forEach((m) => m.stories.forEach((s) => {
      const y = yearOf(s);
      if (y) set.add(Math.floor(y / 10) * 10);
    }));
    return Array.from(set).sort((a, b) => b - a);
  }, [memories]);
  const placeTypes = useMemo(
    () => Array.from(new Set(memories.map((m) => m.placeType))).sort(),
    [memories],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return memories
      .map((m) => {
        const stories = m.stories.filter((s) => {
          if (language !== "all" && s.languageCode !== language) return false;
          if (placeType !== "all" && m.placeType !== placeType) return false;
          if (decade !== "all") {
            const y = yearOf(s);
            if (y == null || Math.floor(y / 10) * 10 !== Number(decade)) return false;
          }
          if (q) {
            const hay = `${m.name} ${m.description ?? ""} ${s.title} ${s.summary ?? ""}`.toLowerCase();
            if (!q.split(/\s+/).every((t) => hay.includes(t))) return false;
          }
          return true;
        });
        return { ...m, stories, storyCount: stories.length };
      })
      .filter((m) => m.storyCount > 0);
  }, [memories, query, language, decade, placeType]);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      if (!containerRef.current || mapRef.current) return;
      const ml = await import("maplibre-gl");
      ml.setWorkerUrl("/maplibre-gl-worker.mjs");
      if (cancelled || !containerRef.current) return;
      const map = new ml.Map({
        container: containerRef.current,
        style: "https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json",
        center: [77.209, 28.631],
        zoom: 13,
        attributionControl: { compact: true },
      });
      map.on("error", (e) => {
        console.error("map error", e.error ?? e);
      });
      map.addControl(new ml.NavigationControl({ visualizePitch: true }), "top-right");
      mapRef.current = map;
      map.on("load", () => setReady(true));
    }
    init().catch((e) => console.error("map init failed", e));
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];
    let ml: typeof import("maplibre-gl") | null = null;
    import("maplibre-gl").then((mod) => {
      ml = mod;
      const bounds: [number, number][] = [];
      for (const loc of filtered) {
        const el = document.createElement("div");
        el.className = "marker-pin cluster";
        el.textContent = String(loc.storyCount);
        el.title = `${loc.name} — ${loc.storyCount} memor${loc.storyCount === 1 ? "y" : "ies"}`;
        const popupHtml = `
          <div style="padding:14px;max-width:280px">
            <p style="font-weight:700;font-size:14px;margin:0 0 4px">${esc(loc.name)}</p>
            <p style="font-size:12px;color:#4a4868;margin:0 0 10px">${esc(loc.placeType)} · ${loc.storyCount} memor${loc.storyCount === 1 ? "y" : "ies"}</p>
            <div style="display:flex;flex-direction:column;gap:6px">
              ${loc.stories
                .slice(0, 4)
                .map(
                  (s) => `
                  <a href="/stories/${s.id}" style="font-size:12px;color:#3133a3;text-decoration:none">
                    ${esc(s.title)}${s.isSynthetic ? ' <span style="color:#b45309">(demo)</span>' : ""}
                  </a>`,
                )
                .join("")}
            </div>
            <a href="/locations/${loc.id}" style="display:inline-block;margin-top:10px;font-size:12px;font-weight:600;color:#e96c2f;text-decoration:none">Open place →</a>
          </div>`;
        const marker = new ml!.Marker({ element: el })
          .setLngLat([loc.lng, loc.lat])
          .setPopup(new ml!.Popup({ offset: 24 }).setHTML(popupHtml))
          .addTo(map);
        markersRef.current.push(marker);
        bounds.push([loc.lng, loc.lat]);
      }
      if (bounds.length && filtered.length !== memories.length) {
        const lats = bounds.map((b) => b[1]);
        const lngs = bounds.map((b) => b[0]);
        map.fitBounds(
          [
            [Math.min(...lngs), Math.min(...lats)],
            [Math.max(...lngs), Math.max(...lats)],
          ],
          { padding: 60, maxZoom: 15, duration: 600 },
        );
      }
    });
  }, [filtered, ready, memories.length]);

  return (
    <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
      <aside className="space-y-4">
        <div className="card p-4">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search memories, places, decades…"
            className="w-full rounded-xl border border-[var(--color-line)] bg-white px-3 py-2 text-sm outline-none focus:border-[var(--color-indigo)]"
          />
          <div className="mt-3 grid grid-cols-2 gap-2">
            <select value={language} onChange={(e) => setLanguage(e.target.value)} className="rounded-xl border border-[var(--color-line)] bg-white px-2 py-2 text-sm">
              <option value="all">All languages</option>
              {languages.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
            <select value={placeType} onChange={(e) => setPlaceType(e.target.value)} className="rounded-xl border border-[var(--color-line)] bg-white px-2 py-2 text-sm">
              <option value="all">All places</option>
              {placeTypes.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button onClick={() => setDecade("all")} className={`chip ${decade === "all" ? "!border-[var(--color-indigo)] !text-[var(--color-indigo)]" : ""}`}>All time</button>
            {decades.map((d) => (
              <button key={d} onClick={() => setDecade(String(d))} className={`chip ${decade === String(d) ? "!border-[var(--color-indigo)] !text-[var(--color-indigo)]" : ""}`}>
                {d}s
              </button>
            ))}
          </div>
        </div>
        <div className="card max-h-[560px] overflow-auto p-3">
          <p className="px-1 pb-2 text-xs font-semibold uppercase tracking-wide text-[var(--color-ink-soft)]">
            {filtered.length} place{filtered.length === 1 ? "" : "s"} in view
          </p>
          <div className="space-y-2">
            {filtered.map((m) => (
              <Link key={m.id} href={`/locations/${m.id}`} className="block rounded-xl border border-[var(--color-line)] bg-white p-3 hover:border-[var(--color-indigo)]">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-semibold">{m.name}</p>
                  <span className="chip !px-2 !py-0.5 text-[10px]">{m.storyCount}</span>
                </div>
                <p className="mt-1 line-clamp-2 text-xs text-[var(--color-ink-soft)]">
                  {m.stories[0]?.title}
                </p>
              </Link>
            ))}
            {!filtered.length && <p className="p-3 text-sm text-[var(--color-ink-soft)]">No memories match these filters yet.</p>}
          </div>
        </div>
      </aside>
      <div className="relative h-[70vh] min-h-[480px] overflow-hidden rounded-3xl border border-[var(--color-line)]">
        <div ref={containerRef} className="absolute inset-0" />
        {!ready && (
          <div className="absolute inset-0 z-10 grid place-items-center bg-[var(--color-paper)]/80 text-sm text-[var(--color-ink-soft)]">
            Loading map…
          </div>
        )}
        <div className="pointer-events-none absolute bottom-3 left-3 z-10 rounded-xl bg-white/90 px-3 py-2 text-[11px] text-[var(--color-ink-soft)] backdrop-blur">
          © OpenStreetMap · © CARTO · Voyager style · {memories.length} places · {memories.reduce((a, m) => a + m.storyCount, 0)} memories
        </div>
      </div>
    </div>
  );
}
