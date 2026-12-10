# Zoo

Static Chinese picture-learning app (React, Vite, TS) for ages 1.5–3 on Cloudflare Workers Static Assets, plus a Swift `WKWebView` wrapper in `macos/`.
Docs: [README](README.md) · [Docs](docs/README.md) · [Media & UI](docs/05-media-pipeline-and-batch-history.md) · [CI/CD](docs/ci-cd.md) · [Retrospective](Retrospective.md)

## Commands & Pitfalls

- Dev: `npm run dev` (`cf dev`) behind `https://zoo.dev.hexly.ai` (`7058`, no SW); stop dev before `npm run preview` (`7058`); offline SW checks use `vite preview --port 17058`.
- Cloudflare CLI (`cf@1.0.0`, `cloudflare.config.ts`): `npm run cf:typegen` (`cf workers types`), `npm run typecheck`, `npm run build` (`cf build` → `.cloudflare/output/v1/workers/default/assets/`), `npm run deploy:check` (`cf deploy --prebuilt --dry-run`).
- Extra checks: `node scripts/check-pwa.mjs`, `node --experimental-strip-types scripts/check-audio-player.ts`, `python3 -B scripts/check-audio-schedule.py`.
- Offline audio checks (no keys): `python3 -B scripts/generate-edge-audio.py --check` and `scripts/generate-audio.py --check --bilingual-day`.
- No repo Git hooks; run `npm run lint`, `npm run typecheck`, `npm run check`, `npm run build`, `node scripts/check-pwa.mjs`, `npm run check:live`, and `npm run deploy:check` manually before pushing.

## Invariants

- Static site (no auth/DB/tracking/API); build-time `GET /api/live` stays anonymous, `no-store`, and bypassed by the service worker.
- Single flat repo: root app + dependency-free Swift `WKWebView` in `macos/` consuming `.cloudflare/output/v1/workers/default/assets/`; no workspaces or duplicate web sources.
- Title/manifest is `小小动物岛`; `sw.js` (emitted to `.cloudflare/output/v1/workers/default/assets/sw.js`) precaches shell only (cap 48 images), bypasses audio/`/api/`/`Range`, and never forces `skipWaiting`.
- Keep 360 cards (15 categories) and Chinese copy/pinyin; never frame topics as developmental targets; UI specs live in `docs/05-*.md`.
- Static MP3s only (no browser/OS TTS); silent on open/switch, stop on hide; `build-media` prefers Gemini over Edge (86 clips).
- Keep `design/{art,audio,audio-edge}/` and `artifacts/audio-schedule/` provenance; archive before regenerating; never regenerate 86 Edge clips.
- Read `GEMINI_API_KEY` only from gitignored `.env` (never print/commit); never call paid APIs, retry errors, or reset ledgers without approval.
- Art/audio approval never authorizes deploy; `https://zoo.hexly.ai` (`zoo`) is read-only unless authorized; deploy via `cf` CLI (`cf deploy --prebuilt`, `cloudflare.config.ts`).

## Quality Exceptions

Follows `system1-quality` ([quality-slots.yml](.github/workflows/quality-slots.yml)); `quality / Z1: Gate` gates CD in [pipeline.yml](.github/workflows/pipeline.yml).

- `L1 Unit`: check scripts, no coverage floor (`ZOO_SKIP_MEDIA_BYTES=1` in CI); iPhone PWA/offline and listening reviews are `manual`.
- `L2 Runtime`, `L3 Integration`, `L4 E2E`: `N/A` (static Worker, no backend API, no CI Playwright suite).
