# StreetLore Demo Video — Production Report

## Deliverables
- **Final video:** `artifacts/video/StreetLore-Demo-Final.mp4` — 87.6s, 1920×1080, 30fps, H.264 High, yuv420p, AAC 48kHz
- **Subtitles:** `artifacts/video/StreetLore-Demo.srt` (12 cues, sidecar only (burn-in removed per founder request))
- **Voiceover:** `artifacts/video/voiceover.wav` + `voiceover-script.md` + per-scene `audio/s1–s9.wav`
- **Public URL:** https://github.com/harshitsharmaaaa/streetlore/releases/download/demo-v1/StreetLore-Demo-Final.mp4 (GitHub Release `demo-v1`, verified 206 unauthenticated)
- **Thumbnail:** `artifacts/video/StreetLore-Demo-Thumbnail.png`

## Voiceover
- Model: `bulbul:v4-flash`, language `en-IN`, speaker `girish_en_documentary` (only en documentary persona in the v4-flash catalogue; `anand` is hi-only)
- 9 scene-aligned chunks generated via REST TTS, mixed with 0.2s lead-ins, limited, loudnorm → **-16.2 LUFS integrated, -3.2 dBTP**
- Script: 9 scenes, ~150 spoken words, no SSML (Bulbul doesn't support it)

## Screen recording
- Playwright Chromium, 1920×1080, one webm per scene (`tests/e2e/video-scenes.spec.ts`), all 8 scenes passed
- Scenes: home hero → memory map pan/marker/location → AI Oral Historian live turn → story studio (play, transcript, segment seek) → Ask This Place live answer → Forgotten Archive doc + suggested links → multilingual story translations → map outro
- Note: Playwright wipes `test-results/` per run — all 8 scenes must be recorded in a single run (documented in spec header)

## Editing
- Per-scene trims with 0.4s fades, concat → `base.mp4` (87.5s)
- Title card: Playwright screenshot of styled HTML (ffmpeg build lacked drawtext; final assembly used a full ffmpeg build with libass from ffmpeg.martin-riedl.de)
- No background music — no licensed track available; VO-only mix chosen over risky generated audio

## Known limitations
- freezedetect flags static UI moments during API waits (interviewer thinking, answer generation) — real product behaviour, not defects
- v8 multilingual scene shows translation details disclosure; narration audio not featured in-video (Bulbul narration covered by VO claim only)
- Archive scene uses a demo-labelled document upload (Charminar photo parsed via DocAI)
