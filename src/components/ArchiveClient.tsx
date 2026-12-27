"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

type Doc = {
  id: string;
  title: string;
  docType: string;
  locationId: string;
  status: string;
  parseStatus: string;
  parsedMarkdown: string | null;
  relatedStories?: { storyId: string; score: number; title?: string; status?: string }[] | string | null;
  fileUrl: string | null;
  createdAt: string;
};

const DOC_TYPES = ["newspaper", "letter", "diary", "photograph", "pamphlet", "record", "other"];

export default function ArchiveClient({ locations, initialLocationId }: { locations: { id: string; name: string }[]; initialLocationId?: string }) {
  const [docs, setDocs] = useState<Doc[]>([]);
  const [locationId, setLocationId] = useState(initialLocationId ?? locations[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [docType, setDocType] = useState("newspaper");
  const [languageCode, setLanguageCode] = useState("en-IN");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  async function refresh() {
    const res = await fetch("/api/archive");
    const j = await res.json();
    setDocs((j.documents ?? []).map((d: Doc) => ({
      ...d,
      relatedStories: typeof d.relatedStories === "string" ? JSON.parse(d.relatedStories || "[]") : d.relatedStories,
    })));
  }

  useEffect(() => { refresh(); }, []);

  // Poll docs that are still parsing.
  useEffect(() => {
    const parsing = docs.some((d) => d.parseStatus === "parsing");
    if (!parsing) return;
    pollRef.current = setInterval(async () => {
      for (const d of docs.filter((x) => x.parseStatus === "parsing")) {
        await fetch(`/api/archive/${d.id}`).catch(() => {});
      }
      await refresh();
    }, 8000);
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [docs]);

  async function upload() {
    if (!file || !locationId) return;
    setBusy(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("locationId", locationId);
      form.append("title", title || file.name);
      form.append("docType", docType);
      form.append("languageCode", languageCode);
      const res = await fetch("/api/archive", { method: "POST", body: form });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "Upload failed");
      setFile(null); setTitle("");
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  async function reviewLink(docId: string, storyId: string, linkStatus: "approved" | "rejected") {
    await fetch(`/api/archive/${docId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ storyId, linkStatus }),
    }).catch(() => {});
    await refresh();
  }

  const locName = (id: string) => locations.find((l) => l.id === id)?.name ?? id;

  return (
    <div className="mt-8 space-y-8">
      <section className="card p-5">
        <h2 className="font-serif text-xl font-semibold">Add a document</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <select value={locationId} onChange={(e) => setLocationId(e.target.value)} className="rounded-lg border border-[var(--color-line)] bg-white px-3 py-2 text-sm">
            {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title (e.g. '1987 theatre programme')" className="rounded-lg border border-[var(--color-line)] bg-white px-3 py-2 text-sm" />
          <select value={docType} onChange={(e) => setDocType(e.target.value)} className="rounded-lg border border-[var(--color-line)] bg-white px-3 py-2 text-sm">
            {DOC_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <select value={languageCode} onChange={(e) => setLanguageCode(e.target.value)} className="rounded-lg border border-[var(--color-line)] bg-white px-3 py-2 text-sm">
            <option value="en-IN">English</option>
            <option value="hi-IN">हिन्दी</option>
            <option value="bn-IN">বাংলা</option>
            <option value="ta-IN">தமிழ்</option>
            <option value="te-IN">తెలుగు</option>
            <option value="mr-IN">मराठी</option>
          </select>
          <input type="file" accept=".pdf,image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="text-sm sm:col-span-2" />
        </div>
        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
        <button onClick={upload} disabled={busy || !file} className="btn-primary mt-4 !px-5 !py-2 text-sm disabled:opacity-50">
          {busy ? "Uploading…" : "Upload & parse with Sarvam Vision"}
        </button>
        <p className="mt-2 text-xs text-[var(--color-ink-soft)]">PDF or image, up to 20MB. Parsing runs in the background — this page updates automatically.</p>
      </section>

      <section>
        <h2 className="font-serif text-xl font-semibold">Archive documents</h2>
        {docs.length === 0 && <p className="mt-3 text-sm text-[var(--color-ink-soft)]">No documents yet.</p>}
        <div className="mt-4 space-y-3">
          {docs.map((d) => (
            <div key={d.id} className="card p-4">
              <div className="flex flex-wrap items-center gap-2">
                <button onClick={() => setOpenId(openId === d.id ? null : d.id)} className="text-left">
                  <p className="font-semibold">{d.title}</p>
                  <p className="text-xs text-[var(--color-ink-soft)]">
                    {d.docType} · {locName(d.locationId)} · {d.createdAt?.slice(0, 10)}
                  </p>
                </button>
                <span className="chip ml-auto">{d.parseStatus === "done" ? "parsed" : d.parseStatus === "parsing" ? "parsing…" : d.parseStatus}</span>
                <span className="chip">{d.status}</span>
              </div>
              {openId === d.id && (
                <div className="mt-4 space-y-3">
                  {d.fileUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={d.fileUrl} alt={d.title} className="max-h-96 rounded-lg border border-[var(--color-line)]" />
                  )}
                  {d.parsedMarkdown ? (
                    <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded-lg bg-[var(--color-paper,#f6f4ee)] p-4 text-xs leading-relaxed">{d.parsedMarkdown}</pre>
                  ) : (
                    <p className="text-sm text-[var(--color-ink-soft)]">
                      {d.parseStatus === "parsing" ? "Sarvam Vision is reading this document — check back in a few seconds." : "No parsed text yet."}
                    </p>
                  )}
                  {Array.isArray(d.relatedStories) && d.relatedStories.length > 0 && (
                    <div className="rounded-lg border border-[var(--color-indigo)]/30 bg-[var(--color-indigo)]/5 p-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-indigo)]">
                        Possibly related memories ({d.relatedStories.length})
                      </p>
                      <div className="mt-2 space-y-2">
                        {d.relatedStories.map((r) => {
                          const st = r.status ?? "suggested";
                          return (
                            <div key={r.storyId} className="flex flex-wrap items-center gap-2">
                              <Link
                                href={`/stories/${r.storyId}`}
                                className={`chip ${st === "rejected" ? "opacity-50 line-through" : "hover:border-[var(--color-indigo)]"} ${st === "approved" ? "border-emerald-400 bg-emerald-50" : ""}`}
                              >
                                {r.title ?? r.storyId} · {(r.score * 100).toFixed(0)}%
                                {st === "approved" && " ✓"}
                                {st === "rejected" && " ✕"}
                              </Link>
                              {st !== "approved" && (
                                <button onClick={() => reviewLink(d.id, r.storyId, "approved")} className="text-xs font-semibold text-emerald-700 hover:underline">
                                  Approve
                                </button>
                              )}
                              {st !== "rejected" && (
                                <button onClick={() => reviewLink(d.id, r.storyId, "rejected")} className="text-xs font-semibold text-red-600 hover:underline">
                                  Reject
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                      <p className="mt-2 text-xs text-[var(--color-ink-soft)]">
                        Suggested by semantic similarity — approve a link only after checking both sources. Approved links are human-verified connections, not machine claims.
                      </p>
                    </div>
                  )}
                  <p className="text-xs text-[var(--color-ink-soft)]">
                    AI-parsed text — verify against the original before citing. Status: {d.status} (human review required before publish).
                  </p>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
