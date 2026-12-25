"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

const LANGUAGES = [
  ["en-IN", "English"],
  ["hi-IN", "हिन्दी"],
  ["bn-IN", "বাংলা"],
  ["gu-IN", "ગુજરાતી"],
  ["kn-IN", "ಕನ್ನಡ"],
  ["ml-IN", "മലയാളം"],
  ["mr-IN", "मराठी"],
  ["od-IN", "ଓଡ଼ିଆ"],
  ["pa-IN", "ਪੰਜਾਬੀ"],
  ["ta-IN", "தமிழ்"],
  ["te-IN", "తెలుగు"],
  ["as-IN", "অসমীয়া"],
  ["ur-IN", "اردو"],
  ["ne-IN", "नेपाली"],
] as const;

type LocationOption = { id: string; name: string; placeType: string; lat: number; lng: number; storyCount: number };

function pickMime() {
  const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/aac"];
  return candidates.find((c) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(c)) ?? "";
}

export default function CaptureForm() {
  const [locations, setLocations] = useState<LocationOption[]>([]);
  const [contributorName, setContributorName] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [languageCode, setLanguageCode] = useState("en-IN");
  const [recordedAt, setRecordedAt] = useState("");
  const [visibility, setVisibility] = useState<"private" | "family" | "public">("private");
  const [consent, setConsent] = useState(false);
  const [locationMode, setLocationMode] = useState<"existing" | "new">("existing");
  const [locationId, setLocationId] = useState("");
  const [locationName, setLocationName] = useState("");
  const [lat, setLat] = useState("");
  const [lng, setLng] = useState("");
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [duration, setDuration] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [job, setJob] = useState<{ storyId: string; shareToken: string; status: string } | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch("/api/locations")
      .then((r) => r.json())
      .then((d) => {
        const locs = (d.locations ?? []) as LocationOption[];
        setLocations(locs);
        if (locs.length) setLocationId(locs[0].id);
        const firstWithStories = locs.find((l) => l.storyCount > 0);
        if (firstWithStories) setLocationId(firstWithStories.id);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [audioUrl]);

  const setAudio = (file: File | Blob, name = "recording.webm") => {
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    const f = file instanceof File ? file : new File([file], name, { type: file.type || "audio/webm" });
    setAudioFile(f);
    setAudioUrl(URL.createObjectURL(f));
    const a = new Audio(URL.createObjectURL(f));
    a.onloadedmetadata = () => setDuration(Number.isFinite(a.duration) ? a.duration : null);
  };

  const startRecording = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mime = pickMime();
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      mediaRecorderRef.current = rec;
      chunksRef.current = [];
      rec.ondataavailable = (e) => {
        if (e.data.size) chunksRef.current.push(e.data);
      };
      rec.onstop = () => {
        const type = rec.mimeType || "audio/webm";
        const blob = new Blob(chunksRef.current, { type });
        const ext = type.includes("mp4") ? "m4a" : type.includes("mpeg") ? "mp3" : type.includes("ogg") ? "ogg" : "webm";
        setAudio(blob, `recording.${ext}`);
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      };
      rec.start();
      setRecording(true);
    } catch (e) {
      setError("Microphone access was denied. You can upload an audio file instead.");
    }
  };

  const stopRecording = () => {
    mediaRecorderRef.current?.stop();
    setRecording(false);
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setError("Geolocation is not available on this device.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude.toFixed(6));
        setLng(pos.coords.longitude.toFixed(6));
      },
      () => setError("Could not get your location. Enter coordinates manually."),
    );
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!audioFile) {
      setError("Add a recording or upload an audio file first.");
      return;
    }
    if (!consent) {
      setError("Please confirm you have the storyteller's consent.");
      return;
    }
    if (!contributorName.trim() && !isAnonymous) {
      setError("Enter the storyteller's name or choose anonymous contribution.");
      return;
    }
    if (locationMode === "existing" && !locationId) {
      setError("Choose a place for this memory.");
      return;
    }
    if (locationMode === "new" && (!locationName.trim() || !lat || !lng)) {
      setError("Name the place and provide coordinates (or use GPS).");
      return;
    }
    setSubmitting(true);
    const fd = new FormData();
    fd.set("audio", audioFile);
    fd.set("contributorName", isAnonymous ? "Anonymous contributor" : contributorName.trim());
    fd.set("isAnonymous", isAnonymous ? "true" : "false");
    fd.set("languageCode", languageCode);
    fd.set("recordedAt", recordedAt);
    fd.set("visibility", visibility);
    fd.set("consent", "true");
    fd.set("durationSeconds", duration?.toString() ?? "");
    if (locationMode === "existing") {
      fd.set("locationId", locationId);
    } else {
      fd.set("lat", lat);
      fd.set("lng", lng);
      fd.set("locationName", locationName.trim());
    }
    try {
      const res = await fetch("/api/stories", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Upload failed");
      setJob({ storyId: data.storyId, shareToken: data.shareToken, status: "processing" });
      pollStatus(data.storyId, data.shareToken);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
      setSubmitting(false);
    }
  };

  const pollStatus = async (storyId: string, shareToken: string) => {
    const started = Date.now();
    while (Date.now() - started < 8 * 60 * 1000) {
      await new Promise((r) => setTimeout(r, 3000));
      try {
        const res = await fetch(`/api/stories/${storyId}?key=${shareToken}`);
        const data = await res.json();
        const status = data?.story?.status;
        setJob({ storyId, shareToken, status: status ?? "processing" });
        if (status === "pending_review" || status === "published" || status === "failed") {
          setSubmitting(false);
          return;
        }
      } catch {
        // keep polling
      }
    }
    setSubmitting(false);
    setError("Processing is taking longer than expected. Check the story page later.");
  };

  if (job && (job.status === "pending_review" || job.status === "published")) {
    return (
      <div className="card mx-auto max-w-2xl p-8 text-center">
        <p className="font-serif text-3xl font-semibold">Memory captured</p>
        <p className="mt-3 text-[var(--color-ink-soft)]">
          Sarvam has transcribed and structured the story. Review it, choose who can hear it, then publish.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href={`/stories/${job.storyId}?key=${job.shareToken}`} className="btn-primary">Review & publish</Link>
          <Link href="/map" className="btn-ghost">Back to map</Link>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[1fr_360px]">
      <div className="space-y-6">
        <section className="card p-6">
          <h2 className="font-serif text-2xl font-semibold">1 · The storyteller</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="text-sm font-semibold">Name or relation</span>
              <input
                value={contributorName}
                onChange={(e) => setContributorName(e.target.value)}
                disabled={isAnonymous}
                placeholder="e.g. Dadi, Ramesh's mother"
                className="mt-1 w-full rounded-xl border border-[var(--color-line)] bg-white px-3 py-2 text-sm disabled:opacity-50"
              />
            </label>
            <label className="flex items-end gap-2 pb-2 text-sm">
              <input type="checkbox" checked={isAnonymous} onChange={(e) => setIsAnonymous(e.target.checked)} />
              Keep this contributor anonymous
            </label>
            <label className="block">
              <span className="text-sm font-semibold">Spoken language</span>
              <select value={languageCode} onChange={(e) => setLanguageCode(e.target.value)} className="mt-1 w-full rounded-xl border border-[var(--color-line)] bg-white px-3 py-2 text-sm">
                {LANGUAGES.map(([code, label]) => <option key={code} value={code}>{label}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="text-sm font-semibold">Approximate date (optional)</span>
              <input type="date" value={recordedAt} onChange={(e) => setRecordedAt(e.target.value)} className="mt-1 w-full rounded-xl border border-[var(--color-line)] bg-white px-3 py-2 text-sm" />
            </label>
          </div>
        </section>

        <section className="card p-6">
          <h2 className="font-serif text-2xl font-semibold">2 · The place</h2>
          <div className="mt-4 flex gap-2">
            <button type="button" onClick={() => setLocationMode("existing")} className={`chip ${locationMode === "existing" ? "!border-[var(--color-indigo)] !text-[var(--color-indigo)]" : ""}`}>Existing place</button>
            <button type="button" onClick={() => setLocationMode("new")} className={`chip ${locationMode === "new" ? "!border-[var(--color-accent)] !text-[var(--color-accent)]" : ""}`}>New place</button>
          </div>
          {locationMode === "existing" ? (
            <select value={locationId} onChange={(e) => setLocationId(e.target.value)} className="mt-4 w-full rounded-xl border border-[var(--color-line)] bg-white px-3 py-2 text-sm">
              {locations.map((l) => <option key={l.id} value={l.id}>{l.name} — {l.placeType}</option>)}
            </select>
          ) : (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="block sm:col-span-2">
                <span className="text-sm font-semibold">Place name</span>
                <input value={locationName} onChange={(e) => setLocationName(e.target.value)} placeholder="e.g. Gole Market, behind the fountain" className="mt-1 w-full rounded-xl border border-[var(--color-line)] bg-white px-3 py-2 text-sm" />
              </label>
              <label className="block">
                <span className="text-sm font-semibold">Latitude</span>
                <input value={lat} onChange={(e) => setLat(e.target.value)} inputMode="decimal" placeholder="28.6315" className="mt-1 w-full rounded-xl border border-[var(--color-line)] bg-white px-3 py-2 text-sm" />
              </label>
              <label className="block">
                <span className="text-sm font-semibold">Longitude</span>
                <input value={lng} onChange={(e) => setLng(e.target.value)} inputMode="decimal" placeholder="77.2167" className="mt-1 w-full rounded-xl border border-[var(--color-line)] bg-white px-3 py-2 text-sm" />
              </label>
              <button type="button" onClick={useMyLocation} className="btn-ghost sm:col-span-2 !py-2 text-sm">Use my current location</button>
            </div>
          )}
        </section>

        <section className="card p-6">
          <h2 className="font-serif text-2xl font-semibold">3 · The recording</h2>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {!recording ? (
              <button type="button" onClick={startRecording} className="btn-accent">● Record audio</button>
            ) : (
              <button type="button" onClick={stopRecording} className="btn-primary">■ Stop recording</button>
            )}
            <span className="text-sm text-[var(--color-ink-soft)]">or</span>
            <button type="button" onClick={() => fileInputRef.current?.click()} className="btn-ghost">Upload audio file</button>
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*,.webm,.mp3,.wav,.m4a,.ogg,.flac"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) setAudio(f, f.name);
              }}
            />
          </div>
          {audioUrl && (
            <div className="mt-4">
              <audio src={audioUrl} controls className="w-full" />
              <p className="mt-2 text-xs text-[var(--color-ink-soft)]">
                {audioFile?.name} {duration ? `· ${Math.round(duration)}s` : ""}
              </p>
            </div>
          )}
          {recording && <p className="mt-3 text-sm font-semibold text-[var(--color-accent)]">Recording… speak naturally; pauses are fine.</p>}
        </section>

        <section className="card p-6">
          <h2 className="font-serif text-2xl font-semibold">4 · Privacy & consent</h2>
          <label className="mt-4 flex items-start gap-3 rounded-2xl border border-[var(--color-line)] bg-white p-4 text-sm">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1" />
            <span>
              The storyteller has consented to this recording being stored, transcribed, translated and — if I choose — shared with family or the public. I understand private stories stay private by default.
            </span>
          </label>
          <label className="mt-4 block">
            <span className="text-sm font-semibold">Who can access it?</span>
            <select value={visibility} onChange={(e) => setVisibility(e.target.value as typeof visibility)} className="mt-1 w-full rounded-xl border border-[var(--color-line)] bg-white px-3 py-2 text-sm">
              <option value="private">Only me / family link</option>
              <option value="family">Family (share link)</option>
              <option value="public">Public memory map</option>
            </select>
          </label>
        </section>
      </div>

      <aside className="space-y-4">
        <div className="card sticky top-24 p-6">
          <h3 className="font-serif text-xl font-semibold">Ready to preserve it?</h3>
          <p className="mt-2 text-sm text-[var(--color-ink-soft)]">
            StreetLore will transcribe the audio with Saaras v4, extract people/places/events with Sarvam 105B, translate it, and prepare it for your review.
          </p>
          {error && <p className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          {job && job.status === "processing" && (
            <div className="mt-4 rounded-xl bg-[var(--color-paper-dark)] p-3 text-sm">
              <p className="font-semibold">Processing with Sarvam…</p>
              <p className="mt-1 text-xs text-[var(--color-ink-soft)]">Transcription → extraction → translation → indexing. This can take a minute.</p>
            </div>
          )}
          <button type="submit" disabled={submitting} className="btn-primary mt-5 w-full disabled:opacity-50">
            {submitting ? "Submitting…" : "Preserve this memory"}
          </button>
          <p className="mt-3 text-center text-xs text-[var(--color-ink-soft)]">No account needed. You’ll get a private review link.</p>
        </div>
      </aside>
    </form>
  );
}
