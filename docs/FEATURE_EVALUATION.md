# Feature Evaluation — honest scorecard

Method: live API verification + Playwright e2e (16/16) + manual curl probes.
Scores are internal targets, not claims of final quality.

| Dimension | Score | Evidence | Weakness / next task |
|---|---:|---|---|
| Oral historian quality | 7/10 | Live turn verified; structured JSON + topic tracking; e2e covers start→question | No voice channel; no interruption handling; eval scenarios (language switch, skip, contradiction) not yet scripted |
| Recording/transcription | 8/10 | Saaras batch pipeline, segments w/ timestamps, correction UI added | Diarization untested on real multi-speaker audio; no WER eval set |
| Retrieval relevance | 7.5/10 | Hybrid lexical+semantic; Chowpatty bhelpuri question answered w/ real citation | Semantic uses chunk embeddings only; no reranker; no date/entity filters yet |
| Citation correctness | 8/10 | Citations validated vs DB, timestamps attached, human-corrected flagged | Quote is model-generated text, not always verbatim segment text |
| Document processing | 8/10 | DocAI Parse verified end-to-end (photo → 200k md); auto story linking | OCR quality on poor scans/handwriting unmeasured; no page-level citations |
| Translation/narration | 8/10 | Mayura/Sarvam-Translate + Bulbul TTS in pipeline; originals preserved | Chunking at sentence boundaries; no named-entity preservation eval |
| UX | 7/10 | Consistent card design, map popups, archive viewer | No Lighthouse run; a11y audit pending; mobile recording flow unverified |
| Backend reliability | 8.5/10 | Durable worker, retries, idempotent stages, guarded migrations | Worker crash-recovery fault injection not done |
| Security/provenance | 8.5/10 | Consent flow, pending_review gate, original-vs-corrected separation, locked published transcripts | No contributor auth — edit rights are status-based only |
| Demo experience | 7/10 | 33 locations, 29 stories, pan-India, photos, archive, interviewer | Demo video + submission pack pending |

## Eval benchmarks still owed
- 20+ labelled Ask This Place questions (cross-language, dates, people,
  contradictions, no-evidence abstention) — dataset not yet built.
- Interview scenario suite (10 cases from mandate §4).
- DocAI parse quality set (clean scan / newspaper / handwriting / multilingual).
- WER set for Saaras on Indian names + code-mixed speech.
