#!/usr/bin/env python3
"""
Build static WOFF2 subsets of LXGW WenKai (Regular + Medium) for Quiet Garden.

Scans all live site HTML, data, scripts, CSS, and SVG files for non-ASCII glyphs
(Chinese characters, CJK punctuation, fullwidth symbols, typographic marks),
downloads official LXGW WenKai release TTFs into .cache/ if not already present,
generates compact WOFF2 subsets under assets/fonts/, and refreshes the exact
unicode-range @font-face declarations in styles/tokens.css.

Usage:
    python3 tools/build-wenkai-subset.py

Requires:
    pip install fonttools brotli
"""

from __future__ import annotations

import glob
import os
import re
import sys
import urllib.request
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

VERSION = "v1.530"
RELEASE_BASE = f"https://github.com/lxgw/LxgwWenKai/releases/download/{VERSION}"
LICENSE_URL = f"https://raw.githubusercontent.com/lxgw/LxgwWenKai/{VERSION}/OFL.txt"

WEIGHTS = [
    ("LXGWWenKai-Regular.ttf", "LXGWWenKai-Regular-subset.woff2", "400"),
    ("LXGWWenKai-Medium.ttf", "LXGWWenKai-Medium-subset.woff2", "500 700"),
]

# Baseline CJK punctuation, quotes, dashes, and common UI glyphs kept even if edited.
EXTRA_CHARS = (
    "，。、；：？！“”‘’（）《》【】「」『』—…·～　"
    "〈〉〔〕〖〗—–―•‧°℃‰×÷±≈≠≤≥←→↑↓↗↘·"
    "〇一二三四五六七八九十百千万亿零壹贰叁肆伍陆柒捌玖拾"
    "春夏秋冬晨午暮夜风雨松竹梅茶墨纸砚印静谧花园"
)

SCAN_PATTERNS = [
    "index.html",
    "pavilion.html",
    "data/site-config.js",
    "scripts/*.js",
    "styles/*.css",
    "assets/*.svg",
]

MARKER_START = "/* BEGIN:LXGW-WENKAI-FONTFACE */"
MARKER_END = "/* END:LXGW-WENKAI-FONTFACE */"


def repo_root() -> Path:
    return Path(__file__).resolve().parent.parent


def download_if_missing(url: str, dest: Path) -> None:
    if dest.exists() and dest.stat().st_size > 0:
        return
    dest.parent.mkdir(parents=True, exist_ok=True)
    print(f"Downloading {url} -> {dest} ...")
    req = urllib.request.Request(url, headers={"User-Agent": "quiet-garden-font-builder/1.0"})
    with urllib.request.urlopen(req, timeout=120) as resp, open(dest, "wb") as out:
        while True:
            chunk = resp.read(1024 * 256)
            if not chunk:
                break
            out.write(chunk)
    print(f"  Saved {dest.stat().st_size / (1024 * 1024):.2f} MB")


def collect_site_codepoints(root: Path) -> set[int]:
    chars: set[str] = set(EXTRA_CHARS)
    files_scanned = 0
    for pattern in SCAN_PATTERNS:
        for path_str in sorted(glob.glob(str(root / pattern))):
            path = Path(path_str)
            if "vendor" in path.parts:
                continue
            files_scanned += 1
            text = path.read_text(encoding="utf-8", errors="ignore")
            chars.update(text)

    # Keep only non-ASCII characters (U+0080+) so Basic Latin / ASCII digits
    # always stay on Newsreader / Inter / JetBrains Mono.
    codepoints = {ord(ch) for ch in chars if ord(ch) >= 0x80}
    print(f"Scanned {files_scanned} files; collected {len(codepoints)} unique non-ASCII codepoints.")
    return codepoints


def format_unicode_range(codepoints: set[int]) -> str:
    if not codepoints:
        return ""
    sorted_cps = sorted(codepoints)
    ranges: list[str] = []
    start = prev = sorted_cps[0]
    for cp in sorted_cps[1:]:
        if cp == prev + 1:
            prev = cp
        else:
            ranges.append(f"U+{start:X}" if start == prev else f"U+{start:X}-{prev:X}")
            start = prev = cp
    ranges.append(f"U+{start:X}" if start == prev else f"U+{start:X}-{prev:X}")
    return ", ".join(ranges)


def subset_font(src_ttf: Path, out_woff2: Path, target_codepoints: set[int]) -> set[int]:
    options = subset.Options()
    options.flavor = "woff2"
    options.layout_features = ["kern", "ccmp", "locl", "liga", "calt", "palt", "halt", "vpal"]
    options.hinting = True
    options.desubroutinize = False
    options.symbol_cmap = False
    options.name_IDs = [0, 1, 2, 4, 5, 6, 13, 14]  # Preserve copyright & OFL license metadata

    font = TTFont(str(src_ttf))
    available = set(font.getBestCmap().keys())
    matched = target_codepoints & available
    missing = sorted(target_codepoints - available)

    subsetter = subset.Subsetter(options=options)
    subsetter.populate(unicodes=matched)
    subsetter.subset(font)

    out_woff2.parent.mkdir(parents=True, exist_ok=True)
    font.save(str(out_woff2))
    actual_cps = set(font.getBestCmap().keys())
    font.close()

    size_kb = out_woff2.stat().st_size / 1024
    print(
        f"Built {out_woff2.name}: {len(actual_cps)} glyphs, {size_kb:.1f} KB "
        f"(excluded {len(missing)} non-font symbols/emoji)"
    )
    return actual_cps


def update_tokens_css(tokens_path: Path, unicode_range: str) -> None:
    css = tokens_path.read_text(encoding="utf-8")
    if MARKER_START not in css or MARKER_END not in css:
        print(f"Markers not found in {tokens_path}; skipping CSS injection.")
        return

    block = f"""{MARKER_START}
@font-face {{
  font-family: 'LXGW WenKai Local';
  src: url('../assets/fonts/LXGWWenKai-Regular-subset.woff2') format('woff2');
  font-style: normal;
  font-weight: 400;
  font-display: swap;
  unicode-range: {unicode_range};
}}

@font-face {{
  font-family: 'LXGW WenKai Local';
  src: url('../assets/fonts/LXGWWenKai-Medium-subset.woff2') format('woff2');
  font-style: normal;
  font-weight: 500 700;
  font-display: swap;
  unicode-range: {unicode_range};
}}
{MARKER_END}"""

    pattern = re.compile(
        re.escape(MARKER_START) + r".*?" + re.escape(MARKER_END),
        flags=re.DOTALL,
    )
    updated = pattern.sub(block, css, count=1)
    tokens_path.write_text(updated, encoding="utf-8")
    print(f"Updated @font-face unicode-range in {tokens_path.relative_to(tokens_path.parent.parent)}")


def main() -> int:
    root = repo_root()
    cache_dir = root / ".cache" / "lxgw-wenkai" / VERSION
    fonts_dir = root / "assets" / "fonts"
    fonts_dir.mkdir(parents=True, exist_ok=True)

    # 1. Fetch OFL license
    license_dest = fonts_dir / "OFL-LXGW-WenKai.txt"
    download_if_missing(LICENSE_URL, license_dest)

    # 2. Collect site glyphs
    codepoints = collect_site_codepoints(root)

    # 3. Download official TTFs & build WOFF2 subsets
    shared_cps: set[int] | None = None
    for ttf_name, woff2_name, _weight in WEIGHTS:
        src_ttf = cache_dir / ttf_name
        download_if_missing(f"{RELEASE_BASE}/{ttf_name}", src_ttf)
        actual_cps = subset_font(src_ttf, fonts_dir / woff2_name, codepoints)
        shared_cps = actual_cps if shared_cps is None else (shared_cps & actual_cps)

    assert shared_cps is not None
    unicode_range = format_unicode_range(shared_cps)
    update_tokens_css(root / "styles" / "tokens.css", unicode_range)

    total_kb = sum((fonts_dir / w[1]).stat().st_size for w in WEIGHTS) / 1024
    print(f"Done! Total WOFF2 subset footprint: {total_kb:.1f} KB ({len(shared_cps)} codepoints).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
