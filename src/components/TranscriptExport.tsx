"use client";

export function TranscriptExport({
  storyId,
  storyTitle,
  segments,
}: {
  storyId: string;
  storyTitle: string;
  segments: { seq: number; startMs: number | null; endMs: number | null; speakerId: string | null; text: string; correctedText: string | null }[];
}) {
  function download(format: "txt" | "json") {
    const rows = segments.map((s) => ({
      seq: s.seq,
      startMs: s.startMs,
      endMs: s.endMs,
      speakerId: s.speakerId,
      text: s.correctedText ?? s.text,
      corrected: !!s.correctedText,
      machineText: s.correctedText ? s.text : undefined,
    }));
    let blob: Blob;
    let name: string;
    if (format === "json") {
      blob = new Blob([JSON.stringify({ storyId, storyTitle, exportedAt: new Date().toISOString(), segments: rows }, null, 2)], { type: "application/json" });
      name = `${storyId}-transcript.json`;
    } else {
      const lines = [
        `${storyTitle} — StreetLore transcript`,
        `Exported ${new Date().toISOString()}`,
        `Segments: ${rows.length}`,
        "",
        ...rows.map((r) => {
          const ts = r.startMs != null ? `[${Math.floor(r.startMs / 1000)}s]` : "[--]";
          const spk = r.speakerId ? ` (speaker ${r.speakerId})` : "";
          const corr = r.corrected ? " (human-corrected)" : "";
          return `${ts}${spk} ${r.text}${corr}`;
        }),
      ];
      blob = new Blob([lines.join("\n")], { type: "text/plain" });
      name = `${storyId}-transcript.txt`;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex gap-2">
      <button onClick={() => download("txt")} className="chip flex-1 hover:border-[var(--color-indigo)]">
        ⬇ .txt
      </button>
      <button onClick={() => download("json")} className="chip flex-1 hover:border-[var(--color-indigo)]">
        ⬇ .json
      </button>
    </div>
  );
}
