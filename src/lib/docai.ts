import { readFile } from "node:fs/promises";
import path from "node:path";
import { unzipSync, strFromU8 } from "fflate";
import { SarvamError } from "./sarvam";

const BASE_URL = process.env.SARVAM_BASE_URL ?? "https://api.sarvam.ai";

function apiKey(): string {
  const key = process.env.SARVAM_API_KEY;
  if (!key) throw new SarvamError("SARVAM_API_KEY is not set", 500, "missing_key");
  return key;
}

async function docFetch(pathname: string, init: RequestInit = {}): Promise<any> {
  const headers = new Headers(init.headers);
  headers.set("api-subscription-key", apiKey());
  const res = await fetch(`${BASE_URL}${pathname}`, { ...init, headers, signal: AbortSignal.timeout(120_000) });
  const text = await res.text();
  let data: any = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) {
    const msg = data?.error?.message ?? data?.detail ?? (typeof data === "string" ? data : res.statusText);
    throw new SarvamError(msg ?? "DocAI request failed", res.status, data?.error?.code);
  }
  return data;
}

const MIME_EXT: Record<string, string> = {
  "application/pdf": "pdf",
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/tiff": "tiff",
};

export async function submitParse(opts: {
  filePath: string;
  fileName: string;
  mimeType: string;
  languageCode: string;
}): Promise<string> {
  const buf = await readFile(opts.filePath);
  const ext = MIME_EXT[opts.mimeType] ?? path.extname(opts.fileName).replace(".", "") ?? "pdf";
  const blob = new Blob([new Uint8Array(buf)], { type: opts.mimeType || "application/octet-stream" });
  const form = new FormData();
  form.append("file", blob, `${opts.fileName}.${ext}`.replace(/\.\w+\.\w+$/, `.${ext}`));
  form.append("language", opts.languageCode);
  form.append("output_format", "md");
  const data = await docFetch("/doc-ai/v1/job/parse", { method: "POST", body: form });
  const jobId = data?.job_id ?? data?.jobId;
  if (!jobId) throw new SarvamError("No job_id returned", 502, "no_job_id");
  return jobId;
}

export async function parseStatus(jobId: string): Promise<string> {
  const data = await docFetch(`/doc-ai/v1/job/${jobId}/status`);
  return String(data?.status ?? "pending");
}

export const TERMINAL = new Set(["completed", "partially_completed", "failed", "rejected"]);

// Downloads the result ZIP and returns concatenated markdown.
export async function fetchParsedMarkdown(jobId: string): Promise<string> {
  const dl = await docFetch(`/doc-ai/v1/job/${jobId}/download-url`);
  const url = dl?.url;
  if (!url) throw new SarvamError("No download URL", 502, "no_download_url");
  const res = await fetch(url, { signal: AbortSignal.timeout(120_000) });
  if (!res.ok) throw new SarvamError(`Download failed ${res.status}`, 502, "download_failed");
  const zipBuf = new Uint8Array(await res.arrayBuffer());
  const files = unzipSync(zipBuf);
  const parts: string[] = [];
  for (const [name, data] of Object.entries(files)) {
    if (/\.(md|txt|markdown)$/i.test(name) || name.toLowerCase().includes("markdown")) {
      parts.push(`\n\n<!-- file: ${name} -->\n` + strFromU8(data));
    }
  }
  if (!parts.length) {
    // fall back: concatenate any text-like file
    for (const [name, data] of Object.entries(files)) {
      if (!name.endsWith("/")) parts.push(`\n\n<!-- file: ${name} -->\n` + strFromU8(data));
    }
  }
  // Strip embedded base64 images — they bloat storage without adding text.
  const cleaned = parts
    .join("\n")
    .replace(/!\[[^\]]*\]\(data:image\/[^)]+\)/g, "[image]")
    .slice(0, 200_000);
  return cleaned;
}
