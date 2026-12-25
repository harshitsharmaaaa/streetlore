"use client";

import { useState } from "react";

export default function ShareFamilyButton({ storyId, storyTitle }: { storyId: string; storyTitle: string }) {
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [url, setUrl] = useState<string | null>(null);

  const share = async () => {
    setState("busy");
    try {
      const res = await fetch("/api/collections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: `Family: ${storyTitle}`, storyIds: [storyId] }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed");
      const link = `${window.location.origin}${data.url}`;
      setUrl(link);
      await navigator.clipboard.writeText(link).catch(() => {});
      setState("done");
    } catch {
      setState("idle");
    }
  };

  if (state === "done" && url) {
    return (
      <div className="rounded-xl bg-emerald-50 p-3 text-sm">
        <p className="font-semibold text-emerald-800">Family link copied</p>
        <p className="mt-1 break-all font-mono text-xs text-emerald-900">{url}</p>
      </div>
    );
  }
  return (
    <button type="button" onClick={share} disabled={state === "busy"} className="btn-ghost w-full text-sm disabled:opacity-50">
      {state === "busy" ? "Creating link…" : "👨‍👩‍👧 Share with family"}
    </button>
  );
}
