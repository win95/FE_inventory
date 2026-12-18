#!/usr/bin/env python3
"""Extract :root semantic vars từ Home bundle → figma-to-css.json."""

from __future__ import annotations

import base64
import gzip
import json
import re
import sys
from pathlib import Path

DS_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_HOME = DS_ROOT / "templates" / "01-home-t-home.html"
FALLBACK_HOME = DS_ROOT.parent / "AWING Website 2.0.html"

BUNDLER_SCRIPT_RE = re.compile(
    r'<script type="(__bundler/[^"]+)">\s*(.*?)\s*</script>',
    re.DOTALL,
)

KNOWN_FROM: dict[str, list[str]] = {
    "--red": ["map", "colorPrimaryAwing"],
    "--red-500": ["map", "colorPrimaryAwing"],
    "--accent": ["map", "colorPrimaryAwing"],
    "--link": ["map", "colorPrimaryAwing"],
    "--accent-hover": ["map", "colorPrimaryAwing Active"],
    "--button-primary-bg": ["map", "colorPrimaryAwing"],
    "--button-primary-bg-hover": ["map", "colorPrimaryAwing Active"],
    "--red-dark": ["map", "colorPrimaryAwing Active"],
    "--red-700": ["map", "colorPrimaryAwing Active"],
    "--red-light": ["map", "colorPrimaryAwing Hover"],
    "--red-300": ["map", "colorPrimaryAwing Hover"],
    "--blue": ["map", "colorPrimaryBase"],
    "--blue-500": ["map", "colorPrimaryBase"],
    "--blue-dark": ["map", "colorPrimaryActive"],
    "--blue-800": ["map", "colorPrimaryActive"],
    "--focus-ring": ["map", "colorPrimaryBase"],
    "--product-location": ["map", "AWING Location-Based Advertising"],
    "--product-retail": ["map", "AWING Retail Media"],
    "--product-measurement": ["map", "AWING Measurement"],
    "--product-insight": ["map", "AWING Insight"],
    "--product-network": ["map", "AWING Network"],
    "--product-adsmanager": ["map", "AWING Ads Manager"],
}


def extract_vars_from_template(template: str) -> dict[str, str]:
    root = re.search(r":root\{([^}]+)\}", template)
    if not root:
        raise ValueError("No :root block in bundler template")
    return {k: v.strip() for k, v in re.findall(r"(--[\w-]+):([^;]+);", root.group(1))}


def home_template_from_master(master: Path) -> str:
    data = master.read_text(encoding="utf-8", errors="replace")
    blocks = {m.group(1): m.group(2).strip() for m in BUNDLER_SCRIPT_RE.finditer(data)}
    manifest = json.loads(blocks["__bundler/manifest"])
    page_order = json.loads(blocks["__bundler/page_order"])
    home_id = page_order[0]
    entry = manifest[home_id]
    raw = base64.b64decode(entry["data"])
    if entry.get("compressed"):
        raw = gzip.decompress(raw)
    child = raw.decode("utf-8", errors="replace")
    child_blocks = {m.group(1): m.group(2).strip() for m in BUNDLER_SCRIPT_RE.finditer(child)}
    return json.loads(child_blocks["__bundler/template"])


def extract_vars_from_bundle(bundle_path: Path) -> dict[str, str]:
    data = bundle_path.read_text(encoding="utf-8", errors="replace")
    blocks = {m.group(1): m.group(2).strip() for m in BUNDLER_SCRIPT_RE.finditer(data)}
    template = json.loads(blocks["__bundler/template"])
    return extract_vars_from_template(template)


def build_mapping(vars_dict: dict[str, str]) -> dict[str, dict]:
    mapping: dict[str, dict] = {}
    for name, val in sorted(vars_dict.items()):
        entry: dict = {"fallback": val}
        if name in KNOWN_FROM:
            entry["from"] = KNOWN_FROM[name]
            entry["source"] = "figma-map"
        else:
            entry["source"] = "dc-export"
        mapping[name] = entry
    return mapping


def main() -> int:
    if len(sys.argv) > 1:
        src = Path(sys.argv[1])
    elif DEFAULT_HOME.is_file():
        src = DEFAULT_HOME
    else:
        src = FALLBACK_HOME
    out = TOKENS_DIR if (TOKENS_DIR := DS_ROOT / "tokens") else DS_ROOT / "tokens"
    out.mkdir(parents=True, exist_ok=True)
    out_path = out / "figma-to-css.json"

    if not src.is_file():
        print(f"Không tìm thấy: {src}", file=sys.stderr)
        return 1

    try:
        vars_dict = extract_vars_from_bundle(src)
    except ValueError:
        master = FALLBACK_HOME
        if not master.is_file():
            raise
        print(f"Dùng bundler gốc (template đã strip DS): {master}")
        vars_dict = extract_vars_from_template(home_template_from_master(master))
    mapping = build_mapping(vars_dict)
    out_path.write_text(json.dumps(mapping, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Wrote {len(mapping)} vars → {out_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())