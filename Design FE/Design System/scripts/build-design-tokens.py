#!/usr/bin/env python3
"""Sinh CSS từ Figma W3C tokens + lớp semantic cho 26 trang DC."""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from typing import Any, Iterator

DS_ROOT = Path(__file__).resolve().parent.parent
TOKENS_DIR = DS_ROOT / "tokens"
GENERATED_DIR = TOKENS_DIR / "generated"
SEMANTIC_DIR = TOKENS_DIR / "semantic"

LAYERS = ("colors", "seed", "map", "static", "alias", "components")


def to_kebab(name: str) -> str:
    name = name.replace("/", "-").replace("&", "and")
    s1 = re.sub(r"(.)([A-Z][a-z]+)", r"\1-\2", name)
    s2 = re.sub(r"([a-z0-9])([A-Z])", r"\1-\2", s1)
    return re.sub(r"[\s_]+", "-", s2).strip("-").lower()


def figma_key_to_css_var(layer: str, key_path: str) -> str:
    return f"--{layer}-{to_kebab(key_path)}"


def iter_tokens(node: Any, path: str = "") -> Iterator[tuple[str, dict]]:
    if not isinstance(node, dict):
        return
    if "$type" in node and "$value" in node:
        yield path, node
        return
    for key, child in node.items():
        if key.startswith("$"):
            continue
        child_path = f"{path}/{key}" if path else key
        yield from iter_tokens(child, child_path)


def value_to_css(token: dict) -> str | None:
    val = token.get("$value")
    if val is None:
        return None
    t = token.get("$type")
    if t == "color" and isinstance(val, dict):
        if "hex" in val:
            return val["hex"]
        comps = val.get("components")
        if comps and len(comps) >= 3:
            r, g, b = (round(c * 255) for c in comps[:3])
            a = val.get("alpha", 1)
            if a < 1:
                return f"rgba({r},{g},{b},{a})"
            return f"#{r:02x}{g:02x}{b:02x}"
    if t in ("number", "dimension") and isinstance(val, (int, float)):
        return f"{val}px" if t == "number" else str(val)
    if t == "string" and isinstance(val, str):
        return val
    if isinstance(val, (int, float)):
        return str(val)
    return None


def layer_json_to_css(layer: str) -> dict[str, str]:
    json_path = DS_ROOT / layer / "Light.tokens.json"
    if not json_path.is_file():
        raise FileNotFoundError(json_path)
    data = json.loads(json_path.read_text(encoding="utf-8"))
    out: dict[str, str] = {}
    for path, token in iter_tokens(data):
        css_val = value_to_css(token)
        if css_val is None:
            continue
        var_name = figma_key_to_css_var(layer, path)
        out[var_name] = css_val
    return out


def write_layer_css(layer: str, variables: dict[str, str]) -> Path:
    GENERATED_DIR.mkdir(parents=True, exist_ok=True)
    out_path = GENERATED_DIR / f"{layer}.css"
    lines = [
        f"/* Auto-generated from {layer}/Light.tokens.json — do not edit by hand */",
        "@layer figma-tokens {",
        "  :root {",
    ]
    for name in sorted(variables):
        lines.append(f"    {name}: {variables[name]};")
    lines.append("  }")
    lines.append("}")
    out_path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return out_path


def load_figma_map_vars() -> dict[str, str]:
    return layer_json_to_css("map")


def token_path_to_css_var(layer: str, figma_name: str) -> str:
    return figma_key_to_css_var(layer, figma_name)


def build_semantic_css(
    mapping: dict[str, dict],
    layer_vars: dict[str, dict[str, str]],
) -> tuple[str, dict[str, Any]]:
    sources: dict[str, Any] = {}
    lines = [
        "/* Semantic tokens for DC HTML templates — from figma-to-css.json */",
        "@layer awing-semantic {",
        "  :root {",
    ]
    for css_name in sorted(mapping):
        entry = mapping[css_name]
        fallback = entry.get("fallback", "")
        resolved = fallback
        source_meta: dict[str, Any] = {"fallback": fallback}

        from_ref = entry.get("from")
        if isinstance(from_ref, list) and len(from_ref) == 2:
            layer, figma_key = from_ref[0], from_ref[1]
            var_ref = token_path_to_css_var(layer, figma_key)
            layer_map = layer_vars.get(layer, {})
            if var_ref in layer_map:
                resolved = f"var({var_ref})"
                source_meta = {
                    "from": from_ref,
                    "cssVar": var_ref,
                    "figmaValue": layer_map[var_ref],
                    "fallback": fallback,
                }
            else:
                source_meta["warning"] = f"missing {var_ref}"
        else:
            source_meta["source"] = entry.get("source", "dc-export")

        lines.append(f"    {css_name}: {resolved};")
        sources[css_name] = source_meta

    lines.append("  }")
    lines.append("}")
    return "\n".join(lines) + "\n", sources


def write_awing_entry() -> Path:
    imports = "\n".join(f'@import "./generated/{layer}.css";' for layer in LAYERS)
    content = f"""/* AWING Design System — entry for HTML templates */
{imports}
@import "./semantic/awing-website.css";
"""
    path = TOKENS_DIR / "awing.css"
    path.write_text(content, encoding="utf-8")
    return path


def validate_key_colors(mapping: dict, map_vars: dict[str, str]) -> list[str]:
    errors: list[str] = []
    checks = {
        "--accent": "colorPrimaryAwing",
        "--product-network": "AWING Network",
        "--product-location": "AWING Location-Based Advertising",
    }
    for semantic, figma_key in checks.items():
        entry = mapping.get(semantic, {})
        var_ref = token_path_to_css_var("map", figma_key)
        if var_ref not in map_vars:
            errors.append(f"Missing map token {var_ref}")
            continue
        fb = (entry.get("fallback") or "").lower()
        fig = map_vars[var_ref].lower()
        if fb and fb != fig:
            errors.append(f"{semantic}: fallback {fb} != map {fig}")
    return errors


def main() -> int:
    TOKENS_DIR.mkdir(parents=True, exist_ok=True)
    SEMANTIC_DIR.mkdir(parents=True, exist_ok=True)

    mapping_path = TOKENS_DIR / "figma-to-css.json"
    if not mapping_path.is_file():
        print(f"Thiếu {mapping_path} — chạy extract hoặc copy từ repo.", file=sys.stderr)
        return 1
    mapping: dict[str, dict] = json.loads(mapping_path.read_text(encoding="utf-8"))

    layer_vars: dict[str, dict[str, str]] = {}
    for layer in LAYERS:
        variables = layer_json_to_css(layer)
        layer_vars[layer] = variables
        write_layer_css(layer, variables)
        print(f"  {layer}.css — {len(variables)} variables")

    semantic_css, sources = build_semantic_css(mapping, layer_vars)
    (SEMANTIC_DIR / "awing-website.css").write_text(semantic_css, encoding="utf-8")
    (TOKENS_DIR / "css-var-sources.json").write_text(
        json.dumps(sources, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    write_awing_entry()

    errors = validate_key_colors(mapping, layer_vars.get("map", {}))
    if errors:
        for err in errors:
            print(f"WARN validate: {err}", file=sys.stderr)
    print(f"OK → {TOKENS_DIR / 'awing.css'}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())