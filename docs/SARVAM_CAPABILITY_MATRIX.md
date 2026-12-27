# Sarvam Capability Matrix — verified against docs.sarvam.ai (Dec 2026)

| Capability | Endpoint / Model | Status in StreetLore | Notes |
|---|---|---|---|
| Chat / reasoning | `sarvam-105b` via chat completions | ✅ Used (askPlace, extraction) | `reasoningEffort:"none"` required — low/medium degenerate. Intermittent malformed JSON → retry wrapper exists. |
| STT batch | `saaras:v4` batch API | ✅ Used | Diarization + timestamps batch-only (not REST/realtime). Jobs polled, file read before job init (orphan fix). |
| Translation | Mayura / Sarvam-Translate | ✅ Used | ~1k chars (Mayura) / ~2k chars (Translate) per call; chunking needed for long text. |
| TTS | `bulbul:v4-flash` (bulbul:v3 in seed) | ✅ Used | 200+ voices, 11 langs, ≤2500 chars REST. |
| Embeddings | `embeddinggemma-2`, `POST /v2/embeddings` | ✅ Used | 768-dim unit vectors. Task prefixes REQUIRED and already applied: `task: search result \| query:` / `title: none \| text:`. `dimensions` param unsupported (400). ~8192 token input cap. ₹2/1M tokens. |
| Voice Agents (Samvaad) | Platform + WebSocket/API/SDK channels | ❌ Not integrated | ₹3/min. Agent must be created/deployed (indus.sarvam.ai console or deploy-with-code API). Web widget possible but needs account-level agent setup — external credential blocker. Text-mode interviewer implemented instead. |
| DocAI Parse | `POST /doc-ai/v1/job/parse` | 🔨 Planned | Job-based: submit file → poll status → download ZIP (md/html/json). `language`, `output_format`, `content_type` (printed/handwritten/mixed). 22 Indian languages + English, handwriting supported. Sarvam Vision backbone. |
| DocAI Extract/Split/Classify/Translate | `/doc-ai/v1/job/*` | — | Extract for targeted fields; Split/Classify for multi-doc. Not needed for v1 archive. |
| Realtime STT | saaras realtime | ❌ Not used | Batch chosen deliberately: diarization unavailable on realtime. |

## Key API facts verified
- Auth header: `api-subscription-key`.
- Embeddings: OpenAI-compatible `/v2/embeddings`; serverless, any key.
- DocAI parse response statuses: pending → completed / partially_completed / failed / rejected; result via `/job/{id}/download-url`.
- Voice agents: self-hosted model stack, data residency India, 11-12 languages, interruption handling built-in — but provisioning is console-gated.
