#!/usr/bin/env python3
"""Cut the OFL fonts into a small first file and the rest (needs fonttools and brotli).

Run by hand when the design changes: make_fonts.py assets.
Letters outside the first file load by themselves through unicode-range.
"""
import pathlib
import re
import subprocess
import sys
import tempfile

from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = pathlib.Path(__file__).resolve().parent.parent
FACES = [("Hahmlet", 600, "Hahmlet.ttf", "hahmlet"),
         ("Plex", 500, "IBMPlexSansKR-Medium.ttf", "plex-500"),
         ("Plex", 700, "IBMPlexSansKR-Bold.ttf", "plex-700")]


def ranges(codes):
    out, codes = [], sorted(codes)
    start = prev = codes[0]
    for c in codes[1:] + [None]:
        if c != prev + 1 if c else True:
            out.append(f"U+{start:X}" + (f"-{prev:X}" if prev != start else ""))
            start = c
        prev = c
    return ",".join(out)


def main(folder):
    used = set(map(chr, range(32, 127)))
    for page in (ROOT / "dist").rglob("*.html"):
        used |= set(re.sub(r"<script.*?</script>", "", page.read_text(encoding="utf-8"), flags=re.S))
    for script in (ROOT / "site").glob("*.js"):
        used |= set(script.read_text(encoding="utf-8"))
    css = []
    for family, weight, source, name in FACES:
        path = pathlib.Path(folder) / source
        font = TTFont(path)
        have = set(font.getBestCmap())
        if "fvar" in font:
            path = pathlib.Path(tempfile.mkdtemp()) / source
            instantiateVariableFont(font, {"wght": weight}).save(path)
        korean = {c for c in have if c < 0x2E80 or 0xAC00 <= c <= 0xD7A3}
        first = {ord(c) for c in used} & korean
        for part, codes in ((name, first), (name + "-rest", korean - first)):
            listed = ranges(codes)
            out = ROOT / f"site/fonts/{part}.woff2"
            subprocess.run([sys.executable, "-m", "fontTools.subset", str(path), f"--unicodes={listed}", "--flavor=woff2",
                            "--layout-features=kern,liga", f"--output-file={out}"], check=True)
            css.append(f'@font-face{{font-family:{family};font-weight:{weight};font-display:swap;'
                       f'src:url({part}.woff2) format("woff2");unicode-range:{listed}}}')
            print(part, len(codes), out.stat().st_size)
    (ROOT / "site/fonts/fonts.css").write_text("\n".join(css) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main(sys.argv[1])
