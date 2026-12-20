#!/usr/bin/env python3
"""Prepare a padded 2048x2048 source image and run 2-pass Nano Banana 3 RGBA decomposition via Magpie."""

from __future__ import annotations

import argparse
import base64
from concurrent.futures import ThreadPoolExecutor, as_completed
import json
from pathlib import Path
import struct
import sys
import urllib.error
import urllib.request
import uuid

PAPER_RGB = (250, 246, 232)
DEFAULT_BASE_URL = "http://127.0.0.1:3425/v1"


def pad_to_square(source_path: Path, out_png: Path) -> None:
    from PIL import Image

    out_png.parent.mkdir(parents=True, exist_ok=True)
    with Image.open(source_path) as im:
        rgb = im.convert("RGB")
        side = max(rgb.size)
        square = Image.new("RGB", (side, side), PAPER_RGB)
        square.paste(rgb, ((side - rgb.width) // 2, (side - rgb.height) // 2))
        square.save(out_png, "PNG")


def call_nb3(
    pass_name: str,
    src_png: Path,
    prompt: str,
    out_dir: Path,
    size: str,
    base_url: str,
) -> list[dict[str, object]]:
    out_dir.mkdir(parents=True, exist_ok=True)
    boundary = f"zoo-live2d-{uuid.uuid4().hex}"
    fields = {
        "model": "group/gemini-image",
        "prompt": prompt,
        "size": size,
        "background": "transparent",
        "output_format": "png",
        "n": "1",
    }
    parts: list[bytes] = []
    for k, v in fields.items():
        parts.append(
            f'--{boundary}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode("utf-8")
        )
    parts.append(
        f'--{boundary}\r\nContent-Disposition: form-data; name="image[]"; filename="source.png"\r\n'
        f"Content-Type: image/png\r\n\r\n".encode("utf-8")
        + src_png.read_bytes()
        + b"\r\n"
    )
    parts.append(f"--{boundary}--\r\n".encode("utf-8"))

    req = urllib.request.Request(
        f"{base_url.rstrip('/')}/images/edits",
        data=b"".join(parts),
        headers={
            "Authorization": "Bearer magpie",
            "Content-Type": f"multipart/form-data; boundary={boundary}",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=300) as resp:
            body = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        err = exc.read().decode("utf-8", errors="replace")[:800]
        raise RuntimeError(f"{pass_name} HTTP {exc.code}: {err}") from exc
    except urllib.error.URLError as exc:
        raise RuntimeError(f"Local Magpie endpoint unreachable at {base_url}: {exc.reason}") from exc

    data = body.get("data") or []
    if not data:
        raise RuntimeError(f"{pass_name}: empty image data returned")

    meta: list[dict[str, object]] = []
    for idx, item in enumerate(data):
        raw = base64.b64decode(item["b64_json"])
        if raw[:8] != b"\x89PNG\r\n\x1a\n":
            raise RuntimeError(f"{pass_name}[{idx}] did not return PNG bytes")
        w, h = struct.unpack(">II", raw[16:24])
        ctype = raw[25]
        if ctype != 6:
            raise RuntimeError(f"{pass_name}[{idx}] expected 4-channel RGBA (color_type=6), got {ctype}")
        target = out_dir / f"layer_{idx:02d}.png"
        target.write_bytes(raw)
        meta.append({"file": target.name, "width": w, "height": h, "color_type": ctype, "bytes": len(raw)})

    (out_dir / "receipt.json").write_text(json.dumps({"pass": pass_name, "layers": meta}, indent=2) + "\n")
    print(f"[{pass_name}] saved {len(meta)} RGBA layers to {out_dir}", flush=True)
    return meta


def main() -> None:
    parser = argparse.ArgumentParser(description="Prepare padded square source and run Nano Banana 3 layer passes")
    parser.add_argument("--id", required=True, help="Zoo card ID (e.g. animals-02)")
    parser.add_argument("--source", required=True, type=Path, help="Path to full WebP/PNG card illustration")
    parser.add_argument("--pass1-prompt", type=Path, help="Prompt text file for Pass 1 (structural layers)")
    parser.add_argument("--pass2-prompt", type=Path, help="Prompt text file for Pass 2 (expression layers)")
    parser.add_argument("--work-dir", required=True, type=Path, help="Working directory for raw outputs")
    parser.add_argument("--size", default="1024x1024", help="Output layer size (default: 1024x1024)")
    parser.add_argument("--base-url", default=DEFAULT_BASE_URL, help="Magpie OpenAI-compatible base URL")
    args = parser.parse_args()

    src_sq = args.work_dir / "source_sq.png"
    pad_to_square(args.source, src_sq)
    print(f"Prepared square reference: {src_sq}", flush=True)

    tasks: list[tuple[str, str, Path]] = []
    if args.pass1_prompt:
        tasks.append(("pass1_structure", args.pass1_prompt.read_text(encoding="utf-8"), args.work_dir / "pass1_structure"))
    if args.pass2_prompt:
        tasks.append(("pass2_expressions", args.pass2_prompt.read_text(encoding="utf-8"), args.work_dir / "pass2_expressions"))
    if not tasks:
        print("No prompt files specified; exiting after source prep.", file=sys.stderr)
        return

    with ThreadPoolExecutor(max_workers=len(tasks)) as pool:
        futs = {
            pool.submit(call_nb3, name, src_sq, prompt, out_dir, args.size, args.base_url): name
            for name, prompt, out_dir in tasks
        }
        for fut in as_completed(futs):
            fut.result()


if __name__ == "__main__":
    main()
