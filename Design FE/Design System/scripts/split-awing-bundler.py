#!/usr/bin/env python3
"""Tách bundler gốc thành 26 trang trong templates/ + inject Design System CSS."""

from __future__ import annotations

import base64
import gzip
import html
import json
import re
import sys
from pathlib import Path

DS_ROOT = Path(__file__).resolve().parent.parent

BUNDLER_SCRIPT_RE = re.compile(
    r'<script type="(__bundler/[^"]+)">\s*(.*?)\s*</script>',
    re.DOTALL,
)
LABEL_RE = re.compile(
    r"<h2>([^<]+)</h2>.*?about:blank#([a-f0-9-]{36})",
    re.DOTALL,
)

DS_LINK = '<link rel="stylesheet" href="../tokens/awing.css">'
DS_VARS_STYLE_RE = re.compile(
    r'<style data-dc-design-system-vars="">@layer\{:root\{.*?\}\}</style>',
    re.DOTALL,
)


def slugify(text: str) -> str:
    text = html.unescape(text)
    text = text.replace("·", "-").replace("&", "and")
    text = re.sub(r"[^\w\s-]", "", text, flags=re.UNICODE)
    text = re.sub(r"[\s_]+", "-", text.strip().lower())
    text = re.sub(r"-+", "-", text)
    return text[:80].strip("-") or "page"


def decode_page(manifest: dict, page_id: str) -> str:
    entry = manifest[page_id]
    raw = base64.b64decode(entry["data"])
    if entry.get("compressed"):
        raw = gzip.decompress(raw)
    return raw.decode("utf-8", errors="replace")


def inject_design_system(bundle_html: str) -> str:
    """Thay inline design-system :root bằng link tới awing.css trong template JSON."""
    match = re.search(
        r"(<script type=\"__bundler/template\">\s*)(.*?)(\s*</script>)",
        bundle_html,
        re.DOTALL,
    )
    if not match:
        return bundle_html
    prefix, json_blob, suffix = match.group(1), match.group(2), match.group(3)
    template = json.loads(json_blob)
    if not isinstance(template, str):
        return bundle_html
    patched, count = DS_VARS_STYLE_RE.subn(DS_LINK, template, count=1)
    if count == 0:
        return bundle_html
    return prefix + json.dumps(patched, ensure_ascii=False) + suffix


def split_bundler(src: Path, out_dir: Path) -> list[dict]:
    data = src.read_text(encoding="utf-8", errors="replace")
    blocks = {m.group(1): m.group(2).strip() for m in BUNDLER_SCRIPT_RE.finditer(data)}
    manifest = json.loads(blocks["__bundler/manifest"])
    page_order = json.loads(blocks["__bundler/page_order"])
    template = json.loads(blocks["__bundler/template"])
    labels = {pid: html.unescape(label) for label, pid in LABEL_RE.findall(template)}

    out_dir.mkdir(parents=True, exist_ok=True)
    rows: list[dict] = []

    for index, page_id in enumerate(page_order, start=1):
        bundle_html = decode_page(manifest, page_id)
        bundle_html = inject_design_system(bundle_html)
        label = labels.get(page_id, page_id)
        title_match = re.search(r"<title>([^<]+)</title>", bundle_html)
        title = html.unescape(title_match.group(1)) if title_match else label
        filename = f"{index:02d}-{slugify(label)}.html"
        path = out_dir / filename
        path.write_text(bundle_html, encoding="utf-8")
        size_kb = round(path.stat().st_size / 1024, 1)
        rows.append(
            {
                "index": index,
                "file": filename,
                "board_label": label,
                "title": title,
                "uuid": page_id,
                "size_kb": size_kb,
            }
        )

    (out_dir / "pages.json").write_text(
        json.dumps(rows, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    list_items = "\n".join(
        f'    <li><a href="{r["file"]}"><strong>{html.escape(r["board_label"])}</strong>'
        f' <span class="meta">{html.escape(r["title"])} · {r["size_kb"]} KB</span></a></li>'
        for r in rows
    )
    hub = f"""<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>AWING Website 2.0 — Templates</title>
  <link rel="stylesheet" href="../tokens/awing.css">
  <style>
    body {{ margin: 0; font: 14px/1.5 var(--font-sans, system-ui), sans-serif; background: #f5f4ef; color: #1f1e1d; padding: 32px; }}
    h1 {{ margin: 0 0 8px; font-size: 22px; }}
    p {{ margin: 0 0 24px; color: #6b6a68; }}
    ul {{ list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; max-width: 960px; }}
    a {{ display: block; padding: 12px 16px; background: #fff; border-radius: 8px; text-decoration: none; color: inherit; box-shadow: 0 1px 2px rgba(0,0,0,.08); }}
    a:hover {{ box-shadow: 0 2px 8px rgba(0,0,0,.12); }}
    .meta {{ display: block; font-size: 12px; color: #6b6a68; margin-top: 4px; font-weight: 400; }}
    code {{ font-size: 12px; }}
  </style>
</head>
<body>
  <h1>AWING Website 2.0</h1>
  <p>{len(rows)} template · Design System: <code>../tokens/awing.css</code> (Figma tokens + semantic DC vars)</p>
  <ul>
{list_items}
  </ul>
</body>
</html>
"""
    (out_dir / "index.html").write_text(hub, encoding="utf-8")
    return rows


def main() -> int:
    src = Path(sys.argv[1]) if len(sys.argv) > 1 else DS_ROOT.parent / "AWING Website 2.0.html"
    out = Path(sys.argv[2]) if len(sys.argv) > 2 else DS_ROOT / "templates"
    if not src.is_file():
        print(f"Không tìm thấy: {src}", file=sys.stderr)
        return 1
    rows = split_bundler(src, out)
    print(f"Đã tách {len(rows)} trang (DS CSS linked) → {out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())