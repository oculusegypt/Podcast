---
name: Tone-aware TTS
description: How segment tone field is used in Gemini TTS calls
---

The `/api/generate-audio-segment` endpoint accepts an optional `tone` field from the frontend. The backend maps it to an Arabic instruction string prepended to the speech text:

Supported tone IDs: normal, excited, dramatic, whisper, happy, serious, angry, sad.

The instruction format: `انطق العبارة التالية ${toneInstr}: ${text}`

**Why:** Gemini TTS responds to natural language voice direction in the prompt. The tone badges displayed per segment in the UI directly affect audio output.

**How to apply:** Always pass `tone: seg.tone` in the POST body to `/api/generate-audio-segment`. Unknown tones fall back to "normal" (طبيعية وعفوية).
