# استوديو البودكاست الذكي 2026

Arabic AI Podcast Studio — generate podcast, radio drama, and documentary scripts via Gemini/NVIDIA AI, then produce per-segment TTS audio and mix into a WAV master.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000 / assigned PORT)
- `pnpm --filter @workspace/podcast-studio run dev` — run the frontend (Vite on assigned PORT)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `SESSION_SECRET` (already set)

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React 19 + Vite + Tailwind v4 + framer-motion + lucide-react
- Backend: Express 5 + `@google/genai` + JSON file DB (`local_database.json`)
- AI: Google Gemini (TTS + text) with API key rotation, NVIDIA Step-3.7-Flash (text fallback)

## Where things live

- `artifacts/podcast-studio/src/App.tsx` — entire frontend (sticky sidebar, segments, settings)
- `artifacts/podcast-studio/src/types.ts` — HostProfile, PodcastSegment, PodcastEpisode, ApiKeyInfo, AppSettings
- `artifacts/podcast-studio/src/utils/audio.ts` — pcmToWav, mergeWavs
- `artifacts/api-server/src/routes/podcast.ts` — all podcast API routes + Gemini/NVIDIA logic
- `artifacts/api-server/src/routes/index.ts` — router registration
- `local_database.json` (workspace root, created at runtime) — settings + projects persistence

## Architecture decisions

- JSON file DB (`local_database.json`) at `process.cwd()` (workspace root) — no PostgreSQL needed for this app
- API key rotation: keys stored in DB `settings.apiKeys[]`, backend cycles them on quota/block/invalid errors
- Audio: Gemini TTS returns raw PCM base64 at 24 kHz → frontend converts to WAV via `pcmToWav`; merging done client-side via `mergeWavs`
- `@google/genai` is externalized from esbuild bundle (matched by `"@google/*"` external rule) and loaded at runtime
- Text generation fallback chain: NVIDIA Step-3.7-Flash → Gemini (or reversed by `textProvider` setting)
- Sidebar is `sticky top-14 h-[calc(100vh-3.5rem)]` for fixed-while-scrolling UX

## Product

Three production modes:
1. **بودكاست** — conversational podcast with 2–4 hosts, any Arabic dialect
2. **إذاعي** — radio drama/horror/scifi with dramatic voice directions
3. **وثائقي** — documentary narration with fusha Arabic and expert commentators

Features: sticky config sidebar, per-segment voice override (18 voices), RefreshCw audio regeneration, API key rotation UI (green=active, blue=waiting, gray=exhausted), NVIDIA Step-3.7-Flash text provider toggle, cover art generation (Gemini image or SVG fallback), project persistence, WAV mixing.

## Voice profiles (full list)

Male: hisham (default-1), charon (default-2), majid, omran, jaber, sultan, hassan, nidal, fares, samer, fenrir, zephyr  
Female: basma, layan, noor, kore, aoede, puck

## Gotchas

- `@google/genai` v1.52+ installed; esbuild externalizes it via `"@google/*"` rule — must be in `dependencies` not devDependencies
- Gemini TTS model: `gemini-2.5-flash-preview-tts` (with fallback to `gemini-1.5-flash`)
- JSON body limit set to 50 MB in `app.ts` (for bulk project sync with audio data URIs)
- The `local_database.json` is created at runtime in the workspace root — not committed to git

## User preferences

_Populate as needed._

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
