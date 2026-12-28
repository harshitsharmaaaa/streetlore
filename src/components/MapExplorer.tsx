"use client";

import "leaflet/dist/leaflet.css";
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
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const layerRef = useRef<import("leaflet").LayerGroup | null>(null);
  const leafletRef = useRef<typeof import("leaflet") | null>(null);
  const [query, setQuery] = useState("");
  const [language, setLanguage] = useState("all");
  const [decade, setDecade] = useState("all");
  const [placeType, setPlaceType] = useState("all");
  const [ready, setReady] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const didInitialFit = useRef(false);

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
      .filter((m) => {
        const filtering = query.trim() || language !== "all" || decade !== "all" || placeType !== "all";
        return filtering ? m.storyCount > 0 : true;
      });
  }, [memories, query, language, decade, placeType]);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      if (!containerRef.current || mapRef.current) return;
      const L = await import("leaflet");
      if (cancelled || !containerRef.current) return;
      leafletRef.current = L;
      const map = L.map(containerRef.current, {
        center: [28.6315, 77.209],
        zoom: 13,
        zoomControl: true,
        attributionControl: true,
      });
      L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
        {
          maxZoom: 19,
          attribution:
            'Tiles &copy; Esri &mdash; Source: Esri, DeLorme, NAVTEQ, USGS, Intermap, iPC, NRCAN, Esri Japan, METI, Esri China (Hong Kong), Esri (Thailand), TomTom, 2012 | <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        },
      ).addTo(map);
      layerRef.current = L.layerGroup().addTo(map);
      mapRef.current = map;
      map.whenReady(() => setReady(true));
    }
    init().catch((e) => {
      console.error("map init failed", e);
      setMapError(e instanceof Error ? e.message : String(e));
    });
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!L || !map || !layer || !ready) return;
    layer.clearLayers();
    const bounds: [number, number][] = [];
    for (const loc of filtered) {
      const popupHtml = `
        <div style="padding:14px;max-width:280px;font-family:inherit">
          <img src="/locations/${loc.id}.jpg" alt="${esc(loc.name)}" style="width:100%;height:120px;object-fit:cover;border-radius:10px;margin-bottom:10px;display:block" onerror="this.remove()" />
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
      const icon = L.divIcon({
        className: "",
        html: `<div class="marker-pin cluster${loc.storyCount === 0 ? " empty" : ""}">${loc.storyCount || "·"}</div>`,
        iconSize: [34, 34],
        iconAnchor: [17, 17],
      });
      L.marker([loc.lat, loc.lng], { icon })
        .bindPopup(popupHtml, { maxWidth: 300 })
        .addTo(layer);
      bounds.push([loc.lat, loc.lng]);
    }
    if (bounds.length) {
      if (filtered.length !== memories.length || !didInitialFit.current) {
        map.fitBounds(bounds, { padding: [50, 50], maxZoom: 16 });
        didInitialFit.current = true;
      }
    }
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
        <div ref={containerRef} className="absolute inset-0 z-0" />
        {!ready && !mapError && (
          <div className="absolute inset-0 z-10 grid place-items-center bg-[var(--color-paper)]/80 text-sm text-[var(--color-ink-soft)]">
            Loading map…
          </div>
        )}
        {mapError && (
          <div className="absolute inset-0 z-10 grid place-items-center bg-[var(--color-paper)] p-6 text-center text-sm text-red-700">
            <div>
              <p className="font-semibold">Map failed to load</p>
              <p className="mt-1 text-xs">{mapError}</p>
            </div>
          </div>
        )}
        <div className="pointer-events-none absolute bottom-3 left-3 z-10 rounded-xl bg-white/90 px-3 py-2 text-[11px] text-[var(--color-ink-soft)] backdrop-blur">
          © Esri, HERE, Garmin, © OpenStreetMap contributors · {memories.length} places · {memories.reduce((a, m) => a + m.storyCount, 0)} memories
        </div>
      </div>
    </div>
  );
}
