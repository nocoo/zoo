# Zoo

Static Chinese picture-learning app (React, Vite, TS) for ages 1.5–3 on Cloudflare Workers Static Assets, plus a Swift `WKWebView` wrapper in `macos/`.
Docs: [README](README.md) · [Docs](docs/README.md) · [Media & UI](docs/05-media-pipeline-and-batch-history.md) · [CI/CD](docs/ci-cd.md) · [Retrospective](Retrospective.md)

## Commands & Pitfalls

- Dev: `bun run dev` (`cf dev`) behind `https://zoo.dev.hexly.ai` (`7058`, no SW); stop dev before `bun run preview` (`7058`); offline SW checks use `vite preview --port 17058`.
- Toolchain: Bun `1.5.0` (`bunfig.toml`, `bun.lock`) with Node `26.15.1` kept for `cf` CLI (`cloudflare.config.ts` loading fails on Bun) and `check:live` (`vite preview` under Bun times out).
- Cloudflare CLI (`cf@1.0.0`, `cloudflare.config.ts`): `bun run cf:typegen` (`cf workers types`), `bun run typecheck` (`cf workers types && bun check --no-script`), `bun run build` (`cf build` → `.cloudflare/output/v1/workers/default/assets/`), `bun run deploy:check` (`cf deploy --prebuilt --dry-run`).
- Extra checks: `bun run check` (S1+S2: `bun fmt --check --no-script && bun lint --no-script --max-warnings=0 && bun run typecheck`), `bun run check:assets` (`bun scripts/check.ts`), `bun scripts/check-pwa.mjs`, `bun scripts/check-audio-player.ts`, `python3 -B scripts/check-audio-schedule.py`, `bun run format`, `bun run lint`.
- Offline audio checks (no keys): `python3 -B scripts/generate-edge-audio.py --check` and `scripts/generate-audio.py --check --bilingual-day`.
- Keep `sharp` in `overrides` (`0.35.5`): required transitively by `miniflare` and directly by `scripts/generate-icons.mjs` (`flatten`, `ensureAlpha`, SVG `composite` `dest-in`, `create`).
- Repo hook `.githooks/pre-commit` (enable via `git config core.hooksPath .githooks`) runs `bun fmt --staged`, `bun lint --staged --max-warnings=0`, staged snapshot `bun check --no-script` + `ZOO_SKIP_MEDIA_BYTES=1 bun scripts/check.ts` + `bun scripts/check-audio-player.ts`, and `gitleaks git --staged`.
- No `css/*`/`html/*` rules in `bun lint` and `security/noSecrets` is handled by `gitleaks`.

## Invariants

- Static site (no auth/DB/tracking/API); build-time `GET /live.json` (per `system1-live`; legacy `/api/live` redirects `301` to `/live.json`) stays anonymous, `no-store`, and bypassed by the service worker.
- Single flat repo: root app + dependency-free Swift `WKWebView` in `macos/` consuming `.cloudflare/output/v1/workers/default/assets/`; no workspaces or duplicate web sources.
- Title/manifest is `小小动物岛`; `sw.js` (emitted to `.cloudflare/output/v1/workers/default/assets/sw.js`) precaches shell only (cap 48 images), bypasses audio/`/api/`/`Range`, and never forces `skipWaiting`.
- Keep 410 cards (16 categories, including 50 `pinyin` cards) and Chinese copy/pinyin; never frame topics as developmental targets; UI specs live in `docs/05-*.md`.
- Static MP3s only (no browser/OS TTS); silent on open/switch, stop on hide; `build-media` prefers Gemini over Edge (86 numbers/letters + 100 pinyin Edge clips).
- Keep `design/{art,audio,audio-edge}/` and `artifacts/audio-schedule/` provenance; archive before regenerating; never regenerate 86 Edge clips.
- Read `GEMINI_API_KEY` only from gitignored `.env` (never print/commit); never call paid APIs, retry errors, or reset ledgers without approval.
- Art/audio approval never authorizes deploy; `https://zoo.hexly.ai` (`zoo`) is read-only unless authorized; deploy via `cf` CLI (`cf deploy --prebuilt`, `cloudflare.config.ts`).

## Quality Exceptions

Follows `system1-quality` ([quality-slots.yml](.github/workflows/quality-slots.yml)); `quality / Z1: Gate` gates CD in [pipeline.yml](.github/workflows/pipeline.yml).

- `L1 Unit`: check scripts, no coverage floor (`ZOO_SKIP_MEDIA_BYTES=1` in CI); iPhone PWA/offline and listening reviews are `manual`.
- `L2 Runtime`, `L3 Integration`, `L4 E2E`: `N/A` (static Worker, no backend API, no CI Playwright suite).

## Skills

- `zoo-live2d` ([SKILL.md](.agents/skills/zoo-live2d/SKILL.md)): Decompose cards with Nano Banana 3, run 1:1/solo QA, and rig 2.5D Live2D animations.
