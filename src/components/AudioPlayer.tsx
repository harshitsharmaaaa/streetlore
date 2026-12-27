"use client";

import { useEffect, useRef, useState } from "react";

type Segment = {
  id: string;
  seq: number;
  speakerId: string | null;
  startMs: number | null;
  endMs: number | null;
  text: string;
};

function fmt(sec: number) {
  if (!Number.isFinite(sec)) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export default function AudioPlayer({
  src,
  segments = [],
  title = "Original recording",
  initialSeekSec,
}: {
  src: string;
  segments?: Segment[];
  title?: string;
  initialSeekSec?: number;
}) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [rate, setRate] = useState(1);
  const [activeSeq, setActiveSeq] = useState<number | null>(null);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onTime = () => {
      setTime(audio.currentTime);
      if (segments.length) {
        const ms = audio.currentTime * 1000;
        const active = segments.find((s) => s.startMs != null && s.endMs != null && ms >= s.startMs && ms <= s.endMs);
        setActiveSeq(active ? active.seq : null);
      }
    };
    const onMeta = () => {
      setDuration(audio.duration || 0);
      if (initialSeekSec && initialSeekSec > 0) {
        audio.currentTime = Math.min(initialSeekSec, audio.duration || initialSeekSec);
        setTime(audio.currentTime);
      }
    };
    const onEnd = () => setPlaying(false);
    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("loadedmetadata", onMeta);
    audio.addEventListener("ended", onEnd);
    return () => {
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("loadedmetadata", onMeta);
      audio.removeEventListener("ended", onEnd);
    };
  }, [segments]);

  const toggle = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) audio.pause();
    else audio.play();
    setPlaying(!playing);
  };

  const seek = (sec: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = sec;
    setTime(sec);
  };

  const cycleRate = () => {
    const next = rate === 1 ? 1.25 : rate === 1.25 ? 1.5 : rate === 1.5 ? 0.75 : 1;
    setRate(next);
    if (audioRef.current) audioRef.current.playbackRate = next;
  };

  return (
    <div className="card overflow-hidden">
      <div className="flex items-center gap-4 bg-[var(--color-indigo-deep)] p-4 text-white">
        <button
          onClick={toggle}
          className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-white text-[var(--color-indigo-deep)] transition hover:scale-105"
          aria-label={playing ? "Pause" : "Play"}
        >
          {playing ? "❚❚" : "▶"}
        </button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{title}</p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/20">
            <div
              className="h-full bg-[var(--color-gold)] transition-[width]"
              style={{ width: `${duration ? (time / duration) * 100 : 0}%` }}
            />
          </div>
          <div className="mt-1 flex justify-between text-[11px] text-white/70">
            <span>{fmt(time)}</span>
            <span>{fmt(duration)}</span>
          </div>
        </div>
        <button onClick={cycleRate} className="rounded-full border border-white/30 px-3 py-1 text-xs font-semibold">
          {rate}×
        </button>
      </div>
      <audio ref={audioRef} src={src} preload="metadata" />
      {segments.length > 0 && (
        <div className="max-h-72 overflow-auto p-3">
          {segments.map((s) => {
            const active = activeSeq === s.seq;
            return (
              <button
                key={s.id}
                onClick={() => s.startMs != null && seek(s.startMs / 1000)}
                className={`mb-2 block w-full rounded-xl px-3 py-2 text-left text-sm transition ${
                  active ? "bg-[var(--color-gold)]/20 ring-1 ring-[var(--color-gold)]" : "hover:bg-[var(--color-paper-dark)]"
                }`}
              >
                <span className="mr-2 text-[11px] font-semibold text-[var(--color-accent)]">
                  {s.startMs != null ? fmt(s.startMs / 1000) : "—"}
                  {s.speakerId ? ` · spk ${s.speakerId}` : ""}
                </span>
                <span>{s.text}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
