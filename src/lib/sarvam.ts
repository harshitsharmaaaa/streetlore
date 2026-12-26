import { readFile } from "node:fs/promises";
import path from "node:path";

const BASE_URL = process.env.SARVAM_BASE_URL ?? "https://api.sarvam.ai";

export class SarvamError extends Error {
  status: number;
  code?: string;
  requestId?: string;
  constructor(message: string, status: number, code?: string, requestId?: string) {
    super(message);
    this.name = "SarvamError";
    this.status = status;
    this.code = code;
    this.requestId = requestId;
  }
}

function apiKey(): string {
  const key = process.env.SARVAM_API_KEY;
  if (!key) throw new SarvamError("SARVAM_API_KEY is not set", 500, "missing_key");
  return key;
}

function redact(message: string): string {
  return message.replace(/sk_[A-Za-z0-9_-]+/g, "sk_***");
}

async function sarvamFetch<T>(
  path: string,
  init: RequestInit = {},
  attempt = 0,
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("api-subscription-key", apiKey());
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers,
    signal: init.signal ?? AbortSignal.timeout(120_000),
  });
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) {
    const err = (data as { error?: { code?: string; message?: string }; detail?: string }) ?? {};
    const message =
      err.error?.message ?? err.detail ?? (typeof data === "string" ? data : res.statusText);
    const code = err.error?.code;
    const requestId = (data as { request_id?: string })?.request_id;
    if ((res.status === 429 || res.status >= 500) && attempt < 3) {
      const retryAfter = Number(res.headers.get("retry-after") ?? "2");
      await new Promise((r) => setTimeout(r, Math.min(retryAfter * 1000, 8000) * (attempt + 1)));
      return sarvamFetch<T>(path, init, attempt + 1);
    }
    throw new SarvamError(redact(message ?? "Sarvam request failed"), res.status, code, requestId);
  }
  return data as T;
}

export type ChatMessage = {
  role: "system" | "user" | "assistant" | "developer" | "tool";
  content: string;
};

export async function chatCompletion(opts: {
  model?: string;
  messages: ChatMessage[];
  jsonSchema?: { name: string; schema: Record<string, unknown> };
  maxTokens?: number;
  temperature?: number;
  reasoningEffort?: "none" | "low" | "medium" | "high" | "max";
}): Promise<string> {
  const model = opts.model ?? "sarvam-105b";
  const body: Record<string, unknown> = {
    model,
    messages: opts.messages,
    temperature: opts.temperature ?? 0.2,
    max_tokens: opts.maxTokens ?? 4096,
    stream: false,
  };
  if (opts.reasoningEffort) body.reasoning_effort = opts.reasoningEffort;
  if (opts.jsonSchema) {
    body.response_format = {
      type: "json_schema",
      json_schema: {
        name: opts.jsonSchema.name,
        strict: true,
        schema: opts.jsonSchema.schema,
      },
    };
  } else {
    body.response_format = { type: "json_object" };
  }
  const data = await sarvamFetch<{
    choices?: { message?: { content?: string | null } }[];
  }>("/v2/chat/completions", { method: "POST", body: JSON.stringify(body) });
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new SarvamError("Empty chat completion", 502, "empty_completion");
  return content;
}

export async function translateText(opts: {
  input: string;
  sourceLanguageCode: string;
  targetLanguageCode: string;
  mode?: "formal" | "modern-colloquial" | "classic-colloquial" | "code-mixed";
  speakerGender?: "Male" | "Female";
}): Promise<{ translatedText: string; model: string; detectedSource?: string }> {
  const mayuraLanguages = new Set([
    "en-IN", "hi-IN", "bn-IN", "gu-IN", "kn-IN", "ml-IN", "mr-IN", "pa-IN", "ta-IN", "te-IN", "od-IN",
  ]);
  const pairOk =
    mayuraLanguages.has(opts.sourceLanguageCode) && mayuraLanguages.has(opts.targetLanguageCode);
  const model = pairOk ? "mayura:v1" : "sarvam-translate:v1";
  const body: Record<string, unknown> = {
    input: opts.input,
    source_language_code: opts.sourceLanguageCode,
    target_language_code: opts.targetLanguageCode,
    model,
  };
  if (model === "mayura:v1" && opts.mode) body.mode = opts.mode;
  if (opts.speakerGender) body.speaker_gender = opts.speakerGender;
  const data = await sarvamFetch<{
    translated_text?: string;
    translatedText?: string;
    source_language_code?: string;
  }>("/translate", { method: "POST", body: JSON.stringify(body) });
  const translated = data.translated_text ?? data.translatedText;
  if (!translated) throw new SarvamError("Empty translation", 502, "empty_translation");
  return {
    translatedText: translated,
    model,
    detectedSource: data.source_language_code,
  };
}

export async function embedTexts(opts: {
  texts: string[];
  kind: "query" | "document";
  model?: string;
}): Promise<number[][]> {
  const model = opts.model ?? "embeddinggemma-2";
  const prefix =
    opts.kind === "query"
      ? "task: search result | query: "
      : "title: none | text: ";
  const data = await sarvamFetch<{
    data?: { embedding?: number[] }[];
  }>("/v2/embeddings", {
    method: "POST",
    body: JSON.stringify({
      model,
      input: opts.texts.map((t) => prefix + t),
    }),
  });
  const vectors = (data.data ?? []).map((d) => d.embedding ?? []);
  if (vectors.length !== opts.texts.length || vectors.some((v) => v.length === 0)) {
    throw new SarvamError("Embedding response mismatch", 502, "embedding_mismatch");
  }
  return vectors;
}

export async function textToSpeech(opts: {
  text: string;
  languageCode: string;
  speaker?: string;
  model?: string;
}): Promise<Buffer> {
  const model = opts.model ?? "bulbul:v4-flash";
  const body: Record<string, unknown> = {
    text: opts.text,
    language_code: opts.languageCode,
    model,
    output_audio_codec: "wav",
    speech_sample_rate: 22050,
  };
  if (opts.speaker) body.speaker = opts.speaker;
  const data = await sarvamFetch<{ audios?: string[] }>("/text-to-speech", {
    method: "POST",
    body: JSON.stringify(body),
  });
  const b64 = data.audios?.[0];
  if (!b64) throw new SarvamError("Empty TTS audio", 502, "empty_tts");
  return Buffer.from(b64, "base64");
}

type BatchJobParameters = {
  model: string;
  mode: string;
  language_code?: string;
  with_diarization?: boolean;
  num_speakers?: number;
  timestamp_granularity?: "word" | "segment";
  keyterms?: string[];
};

type JobStatus = {
  job_state: string;
  job_id: string;
  error_message?: string;
  job_details?: {
    inputs?: { file_name: string; file_id: string }[];
    outputs?: { file_name: string; file_id: string }[];
    state?: string;
    error_message?: string | null;
  }[];
};

export async function transcribeAudioBatch(opts: {
  filePath: string;
  fileName: string;
  mimeType?: string;
  languageCode?: string;
  keyterms?: string[];
  numSpeakers?: number;
  timeoutMs?: number;
}): Promise<{ transcript: unknown; languageCode?: string }> {
  const jobParameters: BatchJobParameters = {
    model: "saaras:v4",
    mode: "transcribe",
    language_code: opts.languageCode && opts.languageCode !== "auto" ? opts.languageCode : "unknown",
    with_diarization: true,
    timestamp_granularity: "segment",
  };
  if (opts.numSpeakers) jobParameters.num_speakers = opts.numSpeakers;
  if (opts.keyterms?.length) jobParameters.keyterms = opts.keyterms.slice(0, 50);

  const bytes = await readFile(opts.filePath);

  const init = await sarvamFetch<{ job_id: string }>("/speech-to-text/job/v1", {
    method: "POST",
    body: JSON.stringify({ job_parameters: jobParameters }),
  });
  const jobId = init.job_id;
  if (!jobId) throw new SarvamError("Batch job init failed", 502, "job_init_failed");

  const upload = await sarvamFetch<{
    upload_urls?: Record<string, { file_url: string }>;
  }>("/speech-to-text/job/v1/upload-files", {
    method: "POST",
    body: JSON.stringify({ job_id: jobId, files: [opts.fileName] }),
  });
  const uploadUrl = upload.upload_urls?.[opts.fileName]?.file_url;
  if (!uploadUrl) throw new SarvamError("No upload URL returned", 502, "upload_url_missing");

  const put = await fetch(uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": opts.mimeType ?? "application/octet-stream" },
    body: new Uint8Array(bytes),
  });
  if (!put.ok) {
    const retry = await fetch(uploadUrl, {
      method: "POST",
      headers: { "Content-Type": opts.mimeType ?? "application/octet-stream" },
      body: new Uint8Array(bytes),
    });
    if (!retry.ok) throw new SarvamError(`Audio upload failed (${put.status}/${retry.status})`, 502, "upload_failed");
  }

  await sarvamFetch(`/speech-to-text/job/v1/${jobId}/start`, { method: "POST" });

  const timeout = opts.timeoutMs ?? 10 * 60 * 1000;
  const started = Date.now();
  let status: JobStatus | null = null;
  while (Date.now() - started < timeout) {
    await new Promise((r) => setTimeout(r, 5000));
    status = await sarvamFetch<JobStatus>(`/speech-to-text/job/v1/${jobId}/status`);
    const state = status.job_state?.toLowerCase();
    if (state === "completed" || state === "failed") break;
  }
  if (!status || status.job_state?.toLowerCase() !== "completed") {
    throw new SarvamError(
      `Transcription job ${status?.job_state ?? "timeout"}: ${status?.error_message ?? ""}`,
      502,
      "transcription_failed",
    );
  }

  const outputNames = (status.job_details ?? [])
    .flatMap((d) => d.outputs ?? [])
    .map((o) => o.file_name)
    .filter(Boolean);
  const files = outputNames.length ? outputNames : ["0.json"];
  const download = await sarvamFetch<{
    download_urls?: Record<string, { file_url: string }>;
  }>("/speech-to-text/job/v1/download-files", {
    method: "POST",
    body: JSON.stringify({ job_id: jobId, files }),
  });
  const firstName = files[0];
  const url = download.download_urls?.[firstName]?.file_url;
  if (!url) throw new SarvamError("No transcript download URL", 502, "download_url_missing");
  const res = await fetch(url);
  if (!res.ok) throw new SarvamError(`Transcript download failed (${res.status})`, 502, "download_failed");
  const transcript = (await res.json()) as unknown;
  const lang = (transcript as { language_code?: string })?.language_code;
  return { transcript, languageCode: lang };
}

export function safeFileName(name: string): string {
  const base = path.basename(name).replace(/[^\w.\-]+/g, "_");
  return base || "recording";
}
