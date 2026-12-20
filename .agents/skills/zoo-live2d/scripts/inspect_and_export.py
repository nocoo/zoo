#!/usr/bin/env python3
"""Build 1:1 & dark/light solo QA boards, then clean, split, measure pivots, and export Live2D WebP layers."""

from __future__ import annotations

import argparse
import json
from pathlib import Path
import shutil

from PIL import Image

PAPER_RGBA = (250, 246, 232, 255)
DARK_RGBA = (30, 34, 40, 255)
ROOT = Path(__file__).resolve().parents[4]


def clean_alpha(im: Image.Image, thresh: int = 8) -> Image.Image:
    rgba = im.convert("RGBA")
    r, g, b, a = rgba.split()
    a = a.point(lambda v: 0 if v <= thresh else v)
    return Image.merge("RGBA", (r, g, b, a))


def split_lr(im: Image.Image, mid_x: int) -> tuple[Image.Image, Image.Image]:
    w, h = im.size
    left = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    right = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    left.paste(im.crop((0, 0, mid_x, h)), (0, 0))
    right.paste(im.crop((mid_x, 0, w, h)), (mid_x, 0))
    return left, right


def build_qa_boards(work_dir: Path, face_crop: tuple[int, int, int, int]) -> None:
    orig = Image.open(work_dir / "source_sq.png").resize((1024, 1024), Image.Resampling.LANCZOS).convert("RGBA")
    p1 = [Image.open(work_dir / f"pass1_structure/layer_{i:02d}.png").convert("RGBA") for i in range(5)]
    p2 = [Image.open(work_dir / f"pass2_expressions/layer_{i:02d}.png").convert("RGBA") for i in range(4)]

    for tag, group in [("pass1", p1), ("pass2", p2)]:
        for idx, im in enumerate(group):
            hist = im.getchannel("A").histogram()
            total = sum(hist)
            print(
                f"{tag}[{idx}]: trans={hist[0] / total * 100:.1f}% opaque={hist[255] / total * 100:.1f}% bbox={im.getbbox()}"
            )

    b1 = Image.new("RGB", (2560, 1024), DARK_RGBA[:3])
    for i, im in enumerate(p1):
        s = im.resize((512, 512), Image.Resampling.LANCZOS)
        d = Image.new("RGBA", (512, 512), DARK_RGBA)
        d.alpha_composite(s)
        b1.paste(d.convert("RGB"), (i * 512, 0))
        l = Image.new("RGBA", (512, 512), PAPER_RGBA)
        l.alpha_composite(s)
        b1.paste(l.convert("RGB"), (i * 512, 512))
    b1.save(work_dir / "inspect_pass1_solo.png")

    b2 = Image.new("RGB", (2048, 1024), DARK_RGBA[:3])
    for i, im in enumerate(p2):
        s = im.crop(face_crop).resize((512, 512), Image.Resampling.LANCZOS)
        d = Image.new("RGBA", (512, 512), DARK_RGBA)
        d.alpha_composite(s)
        b2.paste(d.convert("RGB"), (i * 512, 0))
        l = Image.new("RGBA", (512, 512), PAPER_RGBA)
        l.alpha_composite(s)
        b2.paste(l.convert("RGB"), (i * 512, 512))
    b2.save(work_dir / "inspect_pass2_solo.png")

    def stack(layers: list[Image.Image]) -> Image.Image:
        canvas = Image.new("RGBA", (1024, 1024), PAPER_RGBA)
        for layer in layers:
            canvas.alpha_composite(layer)
        return canvas.convert("RGB")

    cmp3 = Image.new("RGB", (3072, 1024), PAPER_RGBA[:3])
    cmp3.paste(orig.convert("RGB"), (0, 0))
    cmp3.paste(stack([p1[0], p1[1], p1[2], p1[3], p1[4], p2[0], p2[2]]), (1024, 0))
    cmp3.paste(stack([p1[0], p1[1], p1[2], p1[3], p1[4], p2[1], p2[3]]), (2048, 0))
    cmp3.save(work_dir / "inspect_composite.png")
    print(f"QA boards saved in {work_dir}")


def export_rig(work_dir: Path, card_id: str, split_x: int, alpha_thresh: int) -> None:
    p1 = [clean_alpha(Image.open(work_dir / f"pass1_structure/layer_{i:02d}.png"), alpha_thresh) for i in range(5)]
    p2 = [clean_alpha(Image.open(work_dir / f"pass2_expressions/layer_{i:02d}.png"), alpha_thresh) for i in range(4)]

    ear_l, ear_r = split_lr(p1[3], split_x)
    eye_l_open, eye_r_open = split_lr(p2[0], split_x)
    eye_l_closed, eye_r_closed = split_lr(p2[1], split_x)

    named = {
        "tail": p1[0],
        "body": p1[1],
        "mane": p1[2],
        "ear_l": ear_l,
        "ear_r": ear_r,
        "head_clean": p1[4],
        "eye_l_open": eye_l_open,
        "eye_r_open": eye_r_open,
        "eye_l_closed": eye_l_closed,
        "eye_r_closed": eye_r_closed,
        "mouth_closed": p2[2],
        "mouth_open": p2[3],
    }

    pub_dir = ROOT / "public/art/live2d" / card_id
    des_dir = ROOT / "design/art/live2d" / card_id
    pub_dir.mkdir(parents=True, exist_ok=True)
    des_dir.mkdir(parents=True, exist_ok=True)

    meta: dict[str, dict[str, object]] = {}
    for name, im in named.items():
        bbox = im.getbbox()
        if bbox is None:
            raise ValueError(f"Empty layer after alpha cleaning/splitting: {name}")
        x0, y0, x1, y1 = bbox
        cx, cy = round((x0 + x1) / 2, 1), round((y0 + y1) / 2, 1)
        out_webp = pub_dir / f"{name}.webp"
        im.save(out_webp, "WEBP", lossless=True, method=6)
        meta[name] = {
            "file": f"layers/{name}.webp",
            "bbox": [x0, y0, x1, y1],
            "center": [cx, cy],
            "size": [x1 - x0, y1 - y0],
            "bytes": out_webp.stat().st_size,
        }

    for sub in ("pass1_structure", "pass2_expressions"):
        dst = des_dir / sub
        if dst.exists():
            shutil.rmtree(dst)
        shutil.copytree(work_dir / sub, dst)
    (des_dir / "rig_blueprint.json").write_text(json.dumps(meta, indent=2) + "\n")

    def box(k: str) -> list[int]:
        return meta[k]["bbox"]  # type: ignore[return-value]

    def ctr(k: str) -> list[float]:
        return meta[k]["center"]  # type: ignore[return-value]

    suggested_pivots = {
        "body": {"x": ctr("body")[0], "y": box("body")[3] - 11},
        "tail": {"x": box("tail")[2] - 18, "y": box("tail")[3] - 19},
        "neck": {"x": ctr("head_clean")[0], "y": box("head_clean")[3] - 32},
        "mane": {"x": ctr("mane")[0], "y": ctr("mane")[1]},
        "earL": {"x": box("ear_l")[2] - 27, "y": box("ear_l")[3] - 22},
        "earR": {"x": box("ear_r")[0] + 15, "y": box("ear_r")[3] - 24},
        "eyeL": {"x": ctr("eye_l_open")[0], "y": ctr("eye_l_open")[1]},
        "eyeR": {"x": ctr("eye_r_open")[0], "y": ctr("eye_r_open")[1]},
        "mouth": {"x": ctr("mouth_closed")[0], "y": box("mouth_closed")[1] + 8},
    }
    print(f"Exported 12 WebP layers -> {pub_dir}")
    print(f"Saved provenance -> {des_dir}")
    print("Suggested pivots for src/live2d.ts:")
    print(json.dumps(suggested_pivots, indent=2))


def main() -> None:
    parser = argparse.ArgumentParser(description="Inspect and export Zoo Live2D layers")
    parser.add_argument("--work-dir", required=True, type=Path)
    parser.add_argument("--face-crop", default="256,200,820,764", help="x0,y0,x1,y1 crop for Pass 2 zoom board")
    parser.add_argument("--export", action="store_true", help="Export cleaned/split lossless WebPs into repo")
    parser.add_argument("--id", help="Zoo card ID (required with --export)")
    parser.add_argument("--split-x", type=int, default=512, help="Vertical split X between left/right ears & eyes")
    parser.add_argument("--alpha-thresh", type=int, default=8, help="Alpha floor below which pixels become 0")
    args = parser.parse_args()

    crop_parts = tuple(int(v) for v in args.face_crop.split(","))
    if len(crop_parts) != 4:
        raise SystemExit("--face-crop must be x0,y0,x1,y1")
    build_qa_boards(args.work_dir, crop_parts)

    if args.export:
        if not args.id:
            raise SystemExit("--export requires --id")
        export_rig(args.work_dir, args.id, args.split_x, args.alpha_thresh)


if __name__ == "__main__":
    main()
