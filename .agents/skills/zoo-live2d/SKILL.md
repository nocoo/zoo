---
name: zoo-live2d
description: "Decompose Zoo cards into Nano Banana 3 RGBA layers, QA 1:1/solo boards, and rig 2.5D Live2D animations in PictureViewer."
---

# Zoo Live2D Authoring & Rollout Workflow

Turn any static Zoo card illustration (`public/art/{hd,expansion,foundations,pinyin}/<id>-full.webp`) into a 60fps interactive 2.5D Live2D character rendered directly in `PictureViewer` (zero extra UI chrome, immediate natural idle motion, tap image for a random playful action, automatic speech lip-sync, static `<img>` hidden when rigged).

Design principles adapt [`live2d-forge`](https://github.com/pengx17/live2d-forge) (amodal occlusion-free decomposition, 1:1 light/dark solo QA, secondary spring inertia) to Zoo's zero-dependency Canvas2D runtime (`src/live2d.ts` + `src/Live2DStage.tsx`), ensuring identical 60fps playback across desktop, iPhone Safari, and macOS `WKWebView`.

## 1. Prerequisites & Tooling Rules

- **Layer model**: Always use **Nano Banana 3** via local Magpie (`POST http://127.0.0.1:3425/v1/images/edits`, `model="group/gemini-image"`, `background="transparent"`, `output_format="png"`). Never silently fall back to GPT Image or green-screen JPEG keying; if Magpie is unreachable or returns an error, report it and stop before retrying.
- **Image processing**: Run Pillow helpers via `uv run --with pillow --no-project python ...`.
- **Approval boundary**: Generating layers calls the Magpie Nano Banana 3 endpoint; confirm batch scope with the owner before fanning out multiple cards.
- **Provenance**: Keep raw Nano Banana 3 RGBA PNGs, `receipt.json`, and `rig_blueprint.json` under `design/art/live2d/<id>/`; export lossless delivery WebPs under `public/art/live2d/<id>/`.

## 2. Semantic Layer Blueprint (2-Pass Decomposition)

Freeze draw order (`layers`), occlusion underlap, and skeletal attachment **before** calling Nano Banana 3. Keep every card on a centered `1024x1024` RGBA coordinate space derived from Zoo's native `2048x1792` full image padded onto `#faf6e8` (`+128 px` top and bottom on `2048x2048`).

### Pass 1 — Structural Layers (5 aligned RGBA PNGs, occlusion-free)

Request all structural parts in ONE `group/gemini-image` call with explicit **amodal fill & underlap** rules so motion never exposes background seams:

| Index | Layer | Purpose & Mandatory Occlusion Contract |
| --- | --- | --- |
| `00` | `tail` | Trailing appendage (tail / ribbon / fin). Extend root **~30 px inward** behind the hip/body so rotation never exposes a cut stump. |
| `01` | `body` | Torso + limbs/paws with feet planted cleanly. No head, collar/mane, ears, or tail. Inpaint and extend upper neck/shoulders **~50 px upward** behind the head/mane so breathing and nodding never leave a gap. |
| `02` | `mane` | Backing layer behind the face (mane / back-hair / shell / hood / wings). **CRITICAL: 100% SOLID, CONTINUOUS FILL** across the center — explicitly forbid any hollow face-shaped cutout or transparent center hole. |
| `03` | `ears` | Both bilateral appendages (`ear_l` + `ear_r`, or left/right wings/horns) cleanly separated horizontally on pure alpha. Extend each base **~15 px inward** so rotating an ear stays tucked behind the head. |
| `04` | `head_clean` | Expressionless face/head base (head contour, muzzle, nose, cheeks) — **NO ears, NO eyes, NO mouth**. Cleanly inpaint fur/skin gouache grain over the eye and mouth regions. |

### Pass 2 — Facial Expressions (4 aligned RGBA PNGs, pixel-locked to original)

Run a second independent `group/gemini-image` call referencing the exact same padded original square so eye/mouth pixel coordinates stay 1:1 locked:

| Index | Layer | Purpose & Purity Contract |
| --- | --- | --- |
| `00` | `eyes_open` | ONLY the original open eyes at exact pixel coordinates on pure alpha. Zero skin, nose, cheeks, or brows. |
| `01` | `eyes_closed` | ONLY two warm dark-brown smiling upturned closed-eye arcs (`◠ ◠`) matching the original illustration's stroke weight and gouache texture, centered on the exact open-eye positions. |
| `02` | `mouth_closed` | ONLY the exact original resting smile stroke directly below the nose (no nose, muzzle, or cheeks). |
| `03` | `mouth_open` | ONLY a friendly open laughing/speaking mouth anchored right under the nose (matching upper stroke curving down into warm coral-red interior + soft pink tongue) on pure alpha. |

> **Adapting non-lion silhouettes**: Keep the 12-key contract when the subject has a backing/tail/ears (e.g. fox, bear, cat, dog, bunny, panda, tiger, squirrel). For subjects lacking a mane or tail (e.g. panda, penguin, frog), either repurpose `mane` for a soft back-silhouette/scarf/wings or omit unused parts by extending `Live2DRig` with optional layer keys rather than shipping blank placeholder textures.

## 3. Running the Decomposition & QA Scripts

Bundled scripts live under `.agents/skills/zoo-live2d/scripts/`:

```bash
# 1. Pad source WebP to 2048x2048 (#faf6e8) and run Pass 1 + Pass 2 via Magpie Nano Banana 3
python3 .agents/skills/zoo-live2d/scripts/prepare_and_decompose.py \
  --id animals-02 \
  --source public/art/hd/animals-02-full.webp \
  --pass1-prompt /path/to/pass1.txt \
  --pass2-prompt /path/to/pass2.txt \
  --work-dir /tmp/zoo-live2d/animals-02

# 2. Generate the 3 QA boards (Pass 1 dark/light solo, Pass 2 zoomed solo, 3-panel 1:1 compare)
uv run --with pillow --no-project python \
  .agents/skills/zoo-live2d/scripts/inspect_and_export.py \
  --work-dir /tmp/zoo-live2d/animals-02 \
  --face-crop 256,200,820,764
```

### Mandatory Visual Inspection Gate (Before Export)

Inspect all three generated boards (`inspect_pass1_solo.png`, `inspect_pass2_solo.png`, `inspect_composite.png`) before exporting into the repo:

1. **Channel & alpha check**: Every layer in `receipt.json` MUST be `color_type == 6` (4-channel RGBA) with clean transparency (`eyes_*` / `mouth_*` typically 98.5–99.8% transparent).
2. **Dark/light solo board (`#1E2228` vs `#faf6e8`)**:
   - Zero grey/cream halo or opaque box fringe on `#1E2228`.
   - `mane` / backing layer MUST be solid-filled (zero hollow face cutout).
   - `body` upper neck and `tail` root show visible underlap extension.
   - `head_clean` has zero leftover eye smudges or mouth ghosts.
3. **Zoomed expression solo board**:
   - `eyes_open`, `eyes_closed`, `mouth_closed`, `mouth_open` contain ONLY eye/mouth pigment (zero nose, muzzle, or cheek bleed).
4. **3-panel 1:1 comparison (`Orig | Rest Composite | Happy/Open Composite`)**:
   - **Orig vs Rest** must match 1:1 in color, brushwork grain, and alignment.
   - **Happy/Open** (`eyes_closed` + `mouth_open`) must sit cleanly centered under the nose with natural proportions.
5. **Occlusion repair (max 1–2 rounds)**: If a backing layer still copies a face cutout or foreground imprint, isolate that layer in a targeted single-part prompt emphasizing `100% SOLID CONTINUOUS FILL` and re-check the 3 boards. Do not ship hollow backing layers.

### Deterministic Split, Pivot Measurement & Export

Once the 3 boards pass inspection, run `--export` with the exact horizontal midline (`--split-x`) that cleanly separates left/right ears and eyes:

```bash
uv run --with pillow --no-project python \
  .agents/skills/zoo-live2d/scripts/inspect_and_export.py \
  --work-dir /tmp/zoo-live2d/animals-02 \
  --id animals-02 \
  --split-x 512 \
  --export
```

`--export` automatically:
1. Strips faint alpha noise (`alpha <= 8` → `0`) for tight bounding boxes.
2. Splits bilateral `ears`, `eyes_open`, and `eyes_closed` into `ear_l`/`ear_r`, `eye_l_open`/`eye_r_open`, `eye_l_closed`/`eye_r_closed`.
3. Saves all 12 lossless WebPs (`method=6`) to `public/art/live2d/<id>/`.
4. Saves raw PNGs, receipts, and measured `rig_blueprint.json` to `design/art/live2d/<id>/`.
5. Prints a suggested `pivots` block computed from exact pixel bounding boxes.

## 4. Skeleton Pivots, 2.5D Parallax & Spring Physics

Register the measured rig in `src/live2d.ts` (`live2dRigs`). Fine-tune pivot coordinates from the exported bboxes using these anatomical anchor rules:

| Pivot | Exact Anchor Placement | Motion & Physics Role |
| --- | --- | --- |
| `body` | Bottom-center of planted paws (`x = cx`, `y ≈ y1 - 10`) | Breathing scales torso upward (`±1.8% Y`, `∓0.9% X`) while paws stay glued to the ground; tap bounce squishes cleanly here. |
| `tail` | Inner hip root tucked behind body (`x ≈ x1 - 18`, `y ≈ y1 - 19`) | Continuous sinusoidal sway + spring impulse (`k=26, d=3.4`) on tap. |
| `neck` | Chin/upper-chest junction (`x ≈ head cx`, `y ≈ head y1 - 30`) | Master head-group rotation (`headRot = headZ * 0.14 + headX * 0.055`) + breathing bob (`-6.5 px`). |
| `mane` | Visual center of backing layer | Follows `neck` with **spring-damped secondary lag** (`k=18, d=4.2`), reduced rotation (`0.78×`), opposite inertia roll (`-headZ.v * 0.35`), and radial fluff scale. |
| `earL` / `earR` | Inner-bottom root tucked behind head contour | Back-layer parallax (`-7 px X, -4 px Y`) + counter-rotation + independent spring bounce (`k=42, d=4.6`). |
| `eyeL` / `eyeR` | Exact bbox center of open eye | Front-layer parallax (`+16 px X, +11 px Y`), smooth open-eye vertical squash → curved-arc blink crossfade, plus lagged warm corneal catchlight (`+3.5 px X, +2.5 px Y`). |
| `mouth` | Top-center directly under nose (`x = cx`, `y ≈ y0 + 7`) | Front-layer parallax (`+14 px X, +9 px Y`); crossfades `mouth_closed` → `mouth_open` scaled smoothly downward from the upper lip anchor for speech lip-sync and joyful actions. |

### Framing & Aspect Alignment

Because Zoo illustrations are `2048x1792` (`8:7`) while Nano Banana 3 outputs `1024x1024` (`1:1`, padded `+64 px` top/bottom at `1024` scale), `src/Live2DStage.tsx` computes scale against `(1024, 1024 * 1792 / 2048)` so the animated character fills the exact same viewport footprint as static cards without shrinking or shifting.

### Viewer UX Contract (Keep It Simple for Toddlers)

- **No debug chrome**: `PictureViewer` renders `<Live2DStage>` directly inside `.viewer-art` with zero extra buttons or sliders.
- **Replace static image**: When `getLive2DRig(picture.id)` matches, do NOT render `<Illustration />` at all.
- **Immediate natural idle**: Breathing, autonomous gentle 2.5D gaze/tilt, natural random blinking, and tail sway start immediately on open (scaled down to `0.25×` when `prefers-reduced-motion: reduce`).
- **Tap for random action**: In `PictureViewer.tsx`, clean taps (`Math.hypot(dx, dy) < 12`, preserving horizontal swipe!) increment `actionTrigger`, picking a non-repeating action from 6 playful presets (`happyGiggle`, `playfulRoar`, `earWiggle`, `tailSwish`, `shyNod`, `curiousTilt`).
- **Speech lip-sync**: Clicking existing Mandarin/English reading pills sets `island.speaking = true` until `ended`/`stop`/`error`, automatically driving organic mouth motion and speaking head nods without intercepting `HTMLAudioElement` via Web Audio (avoiding iOS Safari mute bugs).

## 5. Integration & Verification Checklist

1. Add the new `Live2DRig` entry in `src/live2d.ts`.
2. Regenerate content-hashed URLs: `bun scripts/build-media.mjs` (writes `media.live2d.<id>` into `src/media.json`).
3. Run the full quality gate:
   ```bash
   bun run format && bun run lint && bun run typecheck && bun run check
   bun run build && bun scripts/check-pwa.mjs && bun scripts/check-audio-player.ts
   python3 -B scripts/check-audio-schedule.py && bun run check:live && bun run deploy:check
   ```
4. Live browser verification on `https://zoo.dev.hexly.ai`:
   - Open the newly rigged card: verify `.viewer-art` has `1` `<canvas class="picture-image live2d-canvas is-ready">` and `0` static `<img>` elements.
   - Confirm all `/art/live2d/<id>/*.webp` requests return HTTP `200` with `0` console/network errors.
   - Click the canvas several times to confirm varied random actions play cleanly without closing/switching; swipe or click Next/Prev to confirm adjacent static cards render normally and returning restores Live2D cleanly.
5. Commit atomically (explicitly staging `public/art/live2d/<id>`, `design/art/live2d/<id>`, `src/live2d.ts`, `src/media.json`, and any engine updates).
