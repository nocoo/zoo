<p align="center"><img src="../public/assets/brand/icon-rounded.png" width="128" alt="Zoo logo" /></p>
<h1 align="center">Zoo / 小小动物岛</h1>
<p align="center">A Chinese picture-learning island for children aged 1.5–3 to explore with an adult.</p>
<p align="center"><a href="https://zoo.hexly.ai">Website</a> · <a href="../README.md">简体中文</a> · <a href="https://hexly.ai/projects/zoo">Hexly project archive</a></p>

## What It Does

Zoo is a static web app that introduces the everyday world through paper-textured cartoon illustrations. There are no quizzes, rankings, ads or login. Keep sessions short and shared with an adult; numbers 1–30, letters and Chinese characters are optional exploration, not developmental requirements for this age group.

Favorites stay in the current browser's local storage. There are no accounts, analytics, advertisements or microphone requests. Narration plays pregenerated MP3 files only: all 304 non-number/non-alphabet/non-pinyin cards (608 clips) use completed Gemini bilingual recordings, while numbers 1–30, letters A–Z (86 clips) and Pinyin (100 clips) use Edge recordings. There is no browser speech synthesis or runtime TTS.

## Features

- 410 cards across sixteen categories, with pinyin or letter case, a name and a short description.
- Full-viewport pictures with swipes, previous/next controls and desktop arrow keys; Escape or Close restores focus to the original card.
- Animal habitat filters, Pinyin group filters, continuous number browsing from 1–30, random exploration, device-local favorites and separate manual Mandarin/English playback buttons. Opening and switching cards stay silent.
- Each of 410 illustrations has a 640 × 560 thumbnail and a native 2048 × 1792 full-screen WebP with the two previous and two next images preloaded in the viewer; numbers include matching object counts, letters include familiar associations, and Pinyin pairs schoolbook glyphs with non-overlapping everyday objects.
- iPhone Home Screen installation, bounded offline use and a header link to the Hexly project archive.

| Category           | Cards |
| ------------------ | ----: |
| Animal friends     |    60 |
| Numbers            |    30 |
| Letters            |    26 |
| Pinyin             |    50 |
| Colors             |    10 |
| Shapes             |     8 |
| Family             |     7 |
| Chinese characters |    20 |
| Everyday phrases   |    37 |
| Weather and nature |    29 |
| Everyday objects   |    37 |
| Fruit              |    40 |
| Transport          |    15 |
| Vegetables         |    13 |
| Table food         |    16 |
| Places to visit    |    12 |

## Usage

Open [zoo.hexly.ai](https://zoo.hexly.ai), choose a category and tap a card. Share sessions of around 5–10 minutes, then point out and find the subjects in the real world together.

In Safari on iPhone, tap Share → Add to Home Screen to launch **小小动物岛** independently. After an online visit, the app shell and at most 48 recently viewed images can work offline; uncached pictures still need a connection. Audio and the health endpoint bypass offline caching, so offline narration is not guaranteed. iOS may evict browser storage. Close all island windows and reopen to activate a downloaded update.

The current library contains 410 cards across 16 categories: all 608 bilingual Gemini recordings for the 304 non-number/non-alphabet/non-pinyin cards are complete and integrated, while numbers, letters (86 clips) and Pinyin (100 clips) use Edge recordings (not sentence-by-sentence pronunciation approval). Dev and build scripts select completed recordings offline (Gemini ahead of Edge) without calling external providers; further generation, releases and deployment require separate authorization. See [the media pipeline and batch history](05-media-pipeline-and-batch-history.md) and [AGENTS.md](../AGENTS.md) for full provenance and preservation instructions.

## Development

Use Bun 1.5.0 and Node.js 26.15.1 (`cf` CLI and `check:live` still require Node). On the maintainer's machine, follow the approved package-registry policy.

```sh
bun install --frozen-lockfile
bun run dev
bun run check
bun run check:assets
bun run build
bun run build:mac
```

`bun run build:mac` runs the web build first, then uses [build-mac.mjs](../scripts/build-mac.mjs) to compile the native Swift `WKWebView` wrapper under [macos/](../macos) and bundle `.cloudflare/output/v1/workers/default/assets/` into the local offline app `dist-mac/小小动物岛.app` (`dist-mac/` is gitignored; no monorepo split).

Development listens on `127.0.0.1:7058`; local Caddy supplies `https://zoo.dev.hexly.ai`. `bun run preview` serves the production build on the same port, so stop development first. The service worker is registered only in production builds; use production preview on the reserved test port for offline checks rather than caching the development server.

```sh
bun run preview -- --port 17058
```

Deploy with repository-local Cloudflare CLI (`cf`), Build Output v1 (`.cloudflare/output`), and the operator's existing Cloudflare authentication:

```sh
bun run deploy:check
bun run deploy
```

`cloudflare.config.ts` binds the assets-only Worker `zoo` to `zoo.hexly.ai`. There is no application backend, database, binding or runtime secret.

The build emits anonymous `GET /api/live` JSON containing `status: "ok"`, the top-level `package.json` `version` and the build-time Git HEAD as `revision`, served with `Cache-Control: no-store`. It proves static deployment availability and build identity only, not the health of speech providers or other external services. Release builds must use committed source so the revision identifies the deployed source.

## Tests

```sh
bun run format
bun run lint
bun run typecheck
bun run check
bun run check:assets
bun run build
bun scripts/check-pwa.mjs
bun scripts/check-audio-player.ts
python3 -B scripts/check-audio-schedule.py
python3 -B scripts/generate-edge-audio.py --check
python3 -B scripts/generate-audio.py --check --bilingual-day
bun run check:live
```

Content checks verify category counts, unique IDs, image existence and Chinese number readings; the build runs `cf workers types && bun check --no-script` and `cf build`. PWA checks cover app-shell files, the image-cache limit, offline entry, missing-image hints and audio/health cache bypasses. Health checks run `vite preview` (the `@cloudflare/vite-plugin` local Worker runtime) via Node on an ephemeral local port against `.cloudflare/output/v1/workers/default/`, checking GET/HEAD, JSON, version, revision and no-store behavior.

Existing Chromium smoke checks cover category selection, filters, favorites persistence, full-screen navigation and closing, number 30, parent information and 320/390/768/1440 px layouts. Chromium also verifies offline reopening and images. WebKit checks online mobile layout and navigation, but its automated offline reload returned an internal error. Physical iPhone Home Screen, status-bar and offline behavior, as well as actual iOS/Android touch and pronunciation quality, still need device verification. These are basic checks, not a comprehensive quality audit.

## Stack

- React, TypeScript and Vite: static application, interaction and builds.
- [animal-island-ui](https://github.com/guokaigdg/animal-island-ui): controls and base styling; `naive-icons`: UI icons.
- Native Service Worker, Web App Manifest and static MP3 narration: bounded offline use, Home Screen installation and narration.
- Cloudflare Workers Static Assets: static hosting and the build health document.

## Documentation

- [Maintenance contract and local speech jobs](../AGENTS.md)
- [HD illustration originals and export workflow](../design/art/hd/README.md)
- [Hexly project archive](https://hexly.ai/projects/zoo)

The original 176 illustrations in `public/art/hd/`, 159 expansion/addition illustrations in `public/art/expansion/`, 25 basic-cognition illustrations in `public/art/foundations/` and 50 Pinyin illustrations in `public/art/pinyin/` make up all 410 full-size and thumbnail delivery files; the initial page does not download the entire collection. `public/art/hero.webp` preserves the original hero; prior atlas-resolution assets are archived in `design/art/legacy-delivery/`. `design/art/` retains original PNG generations, prompts, row-major subject orders, processing scripts and contact sheets. Card illustrations were made with Azure OpenAI `gpt-image-2.5-sunburst` through the Workflow image-generation process. The UI library and icon package retain MIT notices in their distributions.

## License

[MIT](../LICENSE).
