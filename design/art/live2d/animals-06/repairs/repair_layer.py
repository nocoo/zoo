#!/usr/bin/env python3
"""Run a targeted single-layer repair via local Magpie Nano Banana 3."""

from __future__ import annotations

import argparse
import base64
import json
from pathlib import Path
import struct
import urllib.error
import urllib.request
import uuid

DEFAULT_BASE_URL = "http://127.0.0.1:3425/v1"


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--source", required=True, type=Path)
    parser.add_argument("--prompt", required=True, type=Path)
    parser.add_argument("--out", required=True, type=Path)
    parser.add_argument("--size", default="1024x1024")
    parser.add_argument("--base-url", default=DEFAULT_BASE_URL)
    args = parser.parse_args()

    boundary = f"zoo-live2d-repair-{uuid.uuid4().hex}"
    fields = {
        "model": "group/gemini-image",
        "prompt": args.prompt.read_text(encoding="utf-8"),
        "size": args.size,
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
        + args.source.read_bytes()
        + b"\r\n"
    )
    parts.append(f"--{boundary}--\r\n".encode("utf-8"))

    req = urllib.request.Request(
        f"{args.base_url.rstrip('/')}/images/edits",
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
        raise RuntimeError(f"repair HTTP {exc.code}: {err}") from exc
    except urllib.error.URLError as exc:
        raise RuntimeError(f"Local Magpie unreachable at {args.base_url}: {exc.reason}") from exc

    data = body.get("data") or []
    if not data:
        raise RuntimeError("repair: empty image data returned")

    raw = base64.b64decode(data[0]["b64_json"])
    if raw[:8] != b"\x89PNG\r\n\x1a\n":
        raise RuntimeError("repair did not return PNG bytes")
    w, h = struct.unpack(">II", raw[16:24])
    ctype = raw[25]
    if ctype != 6:
        raise RuntimeError(f"repair expected color_type=6 RGBA, got {ctype}")
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_bytes(raw)
    receipt = args.out.with_suffix(".receipt.json")
    receipt.write_text(
        json.dumps(
            {
                "file": args.out.name,
                "width": w,
                "height": h,
                "color_type": ctype,
                "bytes": len(raw),
            },
            indent=2,
        )
        + "\n"
    )
    print(f"Saved repair RGBA {w}x{h} ({len(raw)} bytes) -> {args.out}")


if __name__ == "__main__":
    main()
