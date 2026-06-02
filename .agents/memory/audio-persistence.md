---
name: Audio persistence pattern
description: Why and how audio WAV URLs must be data URLs not blob URLs in this project
---

The app stores audio per segment in PodcastEpisode.segments[].audioUrl, which gets persisted to the JSON DB (local_database.json). blob: URLs are session-scoped and die on page reload — any audio stored as blob: URL is unplayable after reload.

**Rule:** `pcmToWav()` must return a `data:audio/wav;base64,...` URL built with btoa(), not `URL.createObjectURL(blob)`.

**Why:** The episode is serialized to JSON and stored server-side; data URLs survive serialization whereas blob: URLs become dead links.

**How to apply:** `mergeWavs()` also returns a data URL via btoa(). fetch() handles data: URLs natively so the merge logic is unchanged. Segment size: ~5s audio ≈ 320KB base64 string, acceptable for local JSON storage.
