---
name: zoo-live2d
description: "Decompose Zoo cards into Nano Banana 3 RGBA layers, QA 1:1/solo boards, and rig 2.5D Live2D animations in PictureViewer."
---

# Zoo Live2D Authoring & Rollout Workflow

Turn any static Zoo card illustration (`public/art/{hd,expansion,foundations,pinyin}/<id>-full.webp`) into a 60fps interactive 2.5D Live2D character rendered directly in `PictureViewer` (zero extra UI chrome, immediate natural idle motion, tap image for a random playful action, automatic speech lip-sync, static `<img>` hidden when rigged).

Design principles adapt [`live2d-forge`](https://github.com/pengx17/live2d-forge) (amodal occlusion-free decomposition, 1:1 light/dark solo QA, secondary spring inertia) to Zoo's zero-dependency Canvas2D runtime (`src/live2d.ts` + `src/Live2DStage.tsx`), ensuring identical 60fps playback across desktop, iPhone Safari, and macOS `WKWebView`.

## 1. Nano Banana 3 Native Multi-Layer Method & Prerequisites

- **Why Nano Banana 3 multi-layer**: Instead of generating opaque cutouts and chromakeying a background (which creates dark/cream edge halos and loses watercolor translucency), Nano Banana 3 natively decomposes one input illustration into **multiple pixel-aligned 4-channel RGBA PNGs** (`color_type == 6`) in a single edit request.
- **Endpoint & parameters**: Call local Magpie's OpenAI-compatible image-edit endpoint directly:
  - `POST http://127.0.0.1:3425/v1/images/edits` (`Authorization: Bearer magpie`)
  - Multipart fields: `model="group/gemini-image"`, `size="1024x1024"`, `background="transparent"`, `output_format="png"`, `n="1"`, `image[]=<padded 2048x2048 source PNG>`, and `prompt=<numbered layer specification>`.
  - The response `data[]` array returns one base64 PNG per requested layer in order (`layer_00.png`, `layer_01.png`, ...). Every returned PNG **must** be verified as `1024x1024` 4-channel RGBA (`color_type == 6`).
  - Never silently fall back to another image model or opaque/green-screen keying; if Magpie is unreachable or errors, report it and stop before retrying.
- **Square coordinate prep**: Zoo full illustrations are `2048x1792` (`8:7`). Pad `+128 px` top and bottom with paper `#faf6e8` to a `2048x2048` square (`source_sq.png`) so every `1024x1024` Nano Banana 3 output stays 1:1 pixel-locked to the original card.
- **Concurrency & timeout control**:
  - Run **1 Magpie request at a time per worker** (sequential Pass 1, then Pass 2; peak ≤5 active calls across a parallel batch) to avoid tripping upstream proxy HTTP/2 connection resets.
  - When Pass 1 requires 4–5 detailed layers, **split Pass 1 into two fast sequential sub-calls** of 2–3 layers each (e.g. `tail + body + front_prop`, then `ears + head_clean`) so every request finishes well under the ~3m30s HTTP/2 stream window.
- **Image processing**: Run Pillow scripts via `uv run --with pillow --no-project python ...`.
- **Approval boundary & provenance**: Confirm batch scope with the owner before fanning out multiple cards. Keep raw Nano Banana 3 RGBA PNGs, `receipt.json`, repair artifacts, and `rig_blueprint.json` under `design/art/live2d/<id>/`; export cleaned lossless WebPs (`method=6`) under `public/art/live2d/<id>/`.

## 2. Inspect Source & Freeze Layer Blueprint

Always inspect the source illustration (`public/art/{hd,expansion,foundations,pinyin}/<id>-full.webp`) visually **before** writing prompts to verify exact eye count (1 vs 2), resting mouth visibility, tail/wings/props, and whether painted eye highlights already exist.

### Supported Layer Keys & Exact Draw Order

`src/live2d.ts` and `src/Live2DStage.tsx` support **4 required** and **9 optional** layers, drawn back-to-front in this exact order:

1. `tail` *(optional)* — Trailing appendage (tail, fluke, bird tail, or back wings behind thorax).
2. `body` **(required)** — Torso + limbs/feet planted cleanly, with a solid convex upper-neck dome behind `head_clean`.
3. `ear_l` / `ear_r` when `earAttach: "body"` *(optional)* — Body-attached flippers or side wings (e.g. penguin, owl, chick).
4. `front_prop` when `frontPropAttach: "body"` *(optional)* — Foreground prop anchored to the torso (e.g. bamboo, waving arm, acorn, eucalyptus twig, folded bird wing).
5. `mane` *(optional)* — Solid continuous backing layer behind the face with lagged spring inertia (e.g. lion mane).
6. **Head group** (rotates around `pivots.neck` with 2.5D parallax):
   - `ear_l` / `ear_r` when `earAttach: "head"` *(default, optional)* — Head-attached ears, horns, antennae, or snail eye-stalks.
   - `head_clean` **(required)** — Expressionless head/face base (contour, muzzle, nose, cheeks, whiskers) with eyes and mouth cleanly inpainted out.
   - `eye_l_open` / `eye_l_closed` **(required)** and `eye_r_open` / `eye_r_closed` *(optional; omit both + `pivots.eyeR` for 1-eye side profiles)*.
   - `mouth_closed` / `mouth_open` *(both optional; include `pivots.mouth` if either is present)*.
   - `front_prop` when `frontPropAttach: "head"` *(optional)* — Head-attached foreground feature (e.g. elephant trunk).

### Silhouette Archetypes (Pick What Fits 1:1)

| Archetype | Layer & Flag Pattern | Examples |
| --- | --- | --- |
| Classic mammal | `tail`, `body`, `ear_l`/`ear_r`, `head_clean`, 2 eyes, `mouth_closed`/`mouth_open` (+ `mane` if fluffy collar) | Lion, Cat, Dog, Tiger, Fox, Pig, Zebra |
| Tailless mammal | Omit `tail` (do not ship blank layers) | Bear, Panda, Koala |
| Held / foreground prop | Add `front_prop` + `frontPropAttach: "body"` (or `"head"` for trunk); inpaint solid torso/face behind it | Panda bamboo, Monkey waving arm, Squirrel acorn, Koala twig, Duck/Goose folded wing, Elephant trunk |
| Body-attached wings / flippers | Put left/right wings in `ear_l`/`ear_r` with `earAttach: "body"` and `earAmplitude: 1.5–1.7` | Penguin, Owl, Chick |
| 1-eye side profile | Emit ONLY `eye_l_open` + `eye_l_closed`; omit `eye_r_open`, `eye_r_closed`, and `pivots.eyeR` | Dolphin, Butterfly |
| Mouthless resting face | Either omit mouth entirely (trunk/snout covers it) OR emit `mouth_open` only (no `mouth_closed`, keeping rest 100% 1:1 while enabling laugh/lip-sync) | Elephant (no mouth), Butterfly (`mouth_open` only) |
| Painted eye catchlights | Set `eyeCatchlight: false` so runtime skips procedural white dots over original painted highlights | Panda, Monkey, Owl, Goose, Butterfly, Snail |

### Multi-Layer Prompt Contracts (Amodal Underlap)

Request structural layers in Pass 1 (or split Pass 1a/1b of 2–3 layers each) and facial expressions in Pass 2, always passing the exact same `source_sq.png` reference so every layer stays pixel-locked:

- **Pass 1 — Structural Layers (occlusion-free underlap)**:
  - `tail`: Extend root **+30–40 px inward** behind the hip/body so ±20° wagging never exposes a cut stump.
  - `body`: Remove head, ears, tail, and foreground props; extend a **solid convex neck/shoulder dome +45–55 px** behind `head_clean` (never a hollow hole, and keep it tucked inside the head silhouette so tilting never shows a double head).
  - `mane` *(if used)*: Explicitly require **100% SOLID, CONTINUOUS FILL** across the center — forbid any hollow face-shaped cutout.
  - `ears` / `wings` / `stalks`: Generate both bilateral parts separated cleanly on pure alpha; extend each base **+15–25 px inward** behind the parent contour.
  - `front_prop` *(if used)*: Isolate prop (plus gripping paws if attached) cleanly with rounded/feathered shoulder taper where it meets the body/face.
  - `head_clean`: Full expressionless head with **NO ears/stalks, NO eyes, NO mouth** — smoothly inpaint fur/skin watercolor grain over eye and mouth areas while preserving nose, cheeks, and whiskers.
- **Pass 2 — Facial Expressions (pixel-locked purity)**:
  - `eyes_open`: ONLY the original open eye(s) at exact pixel coordinates on pure alpha (zero skin, nose, cheeks, or brows).
  - `eyes_closed`: ONLY warm dark-brown smiling upturned arcs (`◠ ◠`, or warm cream arcs on dark patches like panda) matching the illustration's stroke weight, centered exactly on `eyes_open`.
  - `mouth_closed` *(when original has a visible resting mouth/beak)*: ONLY the exact 1:1 original resting smile/beak at exact coordinates (zero nose or muzzle).
  - `mouth_open` *(when speaking/laughing mouth is used)*: ONLY a friendly open laughing mouth or open chirping beak anchored directly beneath the nose/upper-bill on pure alpha.

## 3. Running Decomposition, QA Boards & Export

Bundled helper scripts live under `.agents/skills/zoo-live2d/scripts/`:

```bash
# 1. Pad source WebP to 2048x2048 (#faf6e8) and run Pass 1, then Pass 2 sequentially
python3 .agents/skills/zoo-live2d/scripts/prepare_and_decompose.py \
  --id animals-06 \
  --source public/art/hd/animals-06-full.webp \
  --pass1-prompt /tmp/zoo-live2d/animals-06/pass1.txt \
  --work-dir /tmp/zoo-live2d/animals-06

python3 .agents/skills/zoo-live2d/scripts/prepare_and_decompose.py \
  --id animals-06 \
  --source public/art/hd/animals-06-full.webp \
  --pass2-prompt /tmp/zoo-live2d/animals-06/pass2.txt \
  --work-dir /tmp/zoo-live2d/animals-06
```

For fixed 12-layer lion-style cards, `inspect_and_export.py` builds the 3 QA boards and exports WebPs directly:

```bash
uv run --with pillow --no-project python \
  .agents/skills/zoo-live2d/scripts/inspect_and_export.py \
  --work-dir /tmp/zoo-live2d/animals-06 \
  --face-crop 256,200,820,764

uv run --with pillow --no-project python \
  .agents/skills/zoo-live2d/scripts/inspect_and_export.py \
  --work-dir /tmp/zoo-live2d/animals-06 \
  --id animals-06 \
  --split-x 512 \
  --export
```

For cards with optional layer sets (missing `mane`/`tail`, `front_prop`, `earAttach: "body"`, 1-eye, or `mouth_open`-only), write a short per-card Pillow helper in `/tmp/zoo-live2d/<id>/` that follows the exact same alpha cleanup (`alpha <= 8 -> 0`), splitting, QA board generation, motion stress check, WebP export (`lossless=True, method=6`), and `rig_blueprint.json` output.

### Mandatory Visual Inspection Gate (Before Export)

Visually inspect all generated QA boards before exporting into the repo:

1. **Channel & alpha check**: Every raw PNG in `receipt.json` MUST be `1024x1024` `color_type == 6` RGBA (`eyes_*`/`mouth_*` typically 98.5–99.8% transparent).
2. **Dark/light solo board (`#1E2228` vs `#faf6e8`)**:
   - Zero grey/cream halo or opaque box fringe on `#1E2228`.
   - Solid underlap on `body` upper neck, `tail` root, ear/wing bases, and `mane` (zero hollow cutouts).
   - `head_clean` has zero leftover eye smudges or mouth ghosts.
3. **Zoomed expression solo board**: `eyes_*` and `mouth_*` contain ONLY eye/mouth/beak pigment (zero nose, muzzle, or cheek bleed).
4. **3-panel 1:1 comparison (`Orig | Rest Composite | Happy/Open Composite`)**:
   - **Orig vs Rest** matches 1:1 in color, scale, gouache grain, and silhouette.
   - **Happy/Open** sits cleanly anchored under the nose with natural proportions.
5. **Motion stress test**: Render extreme poses (`±10°` head tilt, `±14 px` nod/shift, `±18°` ears/wings/tail/props, open mouth) on `#faf6e8` to prove zero exposed gaps, double-head domes, or back-edge notches.
6. **Targeted repairs vs deterministic trims**:
   - Run **at most 1 targeted Nano Banana 3 repair round** for only the flawed layer(s) when a part has scale drift, a hollow cutout, ghosting, or misaligned expression.
   - When visible resting pixels are already 1:1 and only hidden/feathered underlap needs shaping (e.g. trimming an oversized `body` neck dome behind `head_clean`, trimming stray blurred overhang outside a `tail` contour, or splitting diagonal antennae via connected components instead of a vertical `split_x`), apply a **deterministic Pillow alpha mask** and save the trimmed PNG + receipt in `design/art/live2d/<id>/` rather than burning extra API calls.
7. **Clean bilateral split**: Verify `0` non-zero alpha pixels cross `split_x` (or use connected-component separation for overlapping diagonal antennae).

## 4. Skeleton Pivots, 2.5D Parallax & Spring Physics

Register the measured rig in `src/live2d.ts` (`live2dRigs`). Place pivot coordinates anatomically from exported bboxes:

| Pivot | Exact Anchor Placement | Motion & Physics Role |
| --- | --- | --- |
| `body` | Bottom-center of planted paws/feet (`x = cx`, `y ≈ y1 - 10`) | Breathing scales torso upward (`±1.8% Y`, `∓0.9% X`) while feet stay grounded; tap bounce squishes cleanly here. |
| `tail` | Inner hip/fluke/wing root tucked behind `body` | Continuous sinusoidal sway + spring impulse (`k=26, d=3.4`) scaled by `tailAmplitude`. |
| `neck` | Chin/upper-chest junction (`x ≈ head cx`, `y ≈ head y1 - 30`) | Master head-group rotation (`headRot = headZ * 0.14 + headX * 0.055`) + breathing bob (`-6.5 px`). |
| `mane` | Visual center of backing layer | Follows `neck` with spring-damped secondary lag (`k=18, d=4.2`), reduced rotation (`0.78×`), opposite inertia roll, and radial fluff scale. |
| `earL` / `earR` (`head`) | Inner-bottom ear/stalk root tucked behind `head_clean` | Back-layer parallax (`-7 px X, -4 px Y`), counter-rotation, and independent spring bounce (`k=42, d=4.6`) scaled by `earAmplitude`. |
| `earL` / `earR` (`body`) | Inner-top shoulder joint tucked into `body` | Follows body breathing scale + continuous idle flap (`±0.06 rad`) + tap wing impulse scaled by `earAmplitude`. |
| `frontProp` | Grip/shoulder anchor (`body`) or nasal bridge (`head`) | Gentle sway + bobbing (`body`) or curved lift + stretch (`head`, e.g. trunk) on tap and speech. |
| `eyeL` / `eyeR` | Exact bbox center of each open eye | Front-layer parallax (`+16 px X, +11 px Y`), smooth vertical squash → arc-blink crossfade, optional warm catchlight (`eyeCatchlight !== false`). |
| `mouth` | Top-center directly under nose/upper-bill (`x = cx`, `y ≈ y0 + 7`) | Front-layer parallax (`+14 px X, +9 px Y`); crossfades `mouth_closed` → `mouth_open` scaled downward from upper lip for speech lip-sync and joyful taps. |

### Framing & Toddler-First Viewer UX Contract

- **Exact 8:7 framing**: `src/Live2DStage.tsx` scales the `1024x1024` padded rig against `(1024, 1024 * 1792 / 2048)` so rigged cards match static cards' exact viewport footprint.
- **Zero extra UI chrome**: `PictureViewer` renders `<Live2DStage>` directly inside `.viewer-art` with no debug buttons or sliders, and hides static `<Illustration />` completely when `getLive2DRig(picture.id)` matches.
- **Immediate idle + tap action + speech lip-sync**: Natural idle motion starts immediately (`0.25×` under `prefers-reduced-motion: reduce`); clean taps (`Math.hypot(dx, dy) < 12`, preserving swipe) pick a non-repeating action from 6 playful presets; Mandarin/English audio pills set `island.speaking = true` to drive organic lip-sync without touching Web Audio (avoiding iOS Safari mute issues).

## 5. Integration & Verification Checklist

1. Add the new `Live2DRig` entry in `src/live2d.ts` (and verify `public/art/live2d/<id>/` + `design/art/live2d/<id>/`).
2. Regenerate content-hashed URLs: `bun scripts/build-media.mjs` (updates `media.live2d.<id>` in `src/media.json`).
3. Run the full quality gate:
   ```bash
   bun run format && bun run lint && bun run typecheck && bun run check
   bun run build && bun scripts/check-pwa.mjs && bun scripts/check-audio-player.ts
   python3 -B scripts/check-audio-schedule.py && bun run check:live && bun run deploy:check
   ```
4. Live browser verification on `https://zoo.dev.hexly.ai`:
   - Confirm `.viewer-art` has `1` `<canvas class="picture-image live2d-canvas is-ready">` and `0` static `<img>` elements.
   - Confirm all `/art/live2d/<id>/*.webp` requests return HTTP `200` with `0` console/network errors.
   - Click the canvas several times to confirm varied playful actions play without closing/switching, and verify adjacent unrigged cards still render static `<img>` cleanly.
5. Commit atomically (explicitly staging `public/art/live2d/<id>`, `design/art/live2d/<id>`, `src/live2d.ts`, `src/media.json`, and any runtime updates).
