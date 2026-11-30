#!/usr/bin/env python3
"""
Builds the annotated screenshots used by the user guide.

Reads   docs/user-guide/images/raw/<name>.jpg      (untouched browser screenshots)
        docs/user-guide/images/annotations.json    (what to crop, hide and number)
Writes  docs/user-guide/dist/images/<name>.jpg     (used by the web guide, PDF and EPUB)

Each entry in annotations.json can have:
  "crop":    [left, top, right, bottom]        optional, in raw-image pixels
  "masks":   [[left, top, right, bottom, "replacement text"], ...]
             covers personal details (e.g. the signed-in email) before publishing
  "markers": [[x, y, number], ...]             gold numbered circles, raw-image pixels

Requires Python 3 with Pillow (pip install pillow). Run from the repository root:
  python3 scripts/user-guide/annotate.py
"""
import json
import pathlib
import sys

from PIL import Image, ImageDraw, ImageFont

ROOT = pathlib.Path(__file__).resolve().parents[2]
RAW = ROOT / "docs/user-guide/images/raw"
OUT = ROOT / "docs/user-guide/dist/images"
SPEC = ROOT / "docs/user-guide/images/annotations.json"

NAVY = (35, 36, 80)
GOLD = (254, 220, 105)
WHITE = (255, 255, 255)
MUTED = (110, 112, 140)


def font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    names = ["Poppins-Bold.ttf" if bold else "Poppins-Regular.ttf", "DejaVuSans-Bold.ttf" if bold else "DejaVuSans.ttf"]
    for name in names:
        for folder in ["/usr/share/fonts/truetype/google-fonts", "/usr/share/fonts/truetype/dejavu", "/Library/Fonts", "C:/Windows/Fonts"]:
            p = pathlib.Path(folder) / name
            if p.exists():
                return ImageFont.truetype(str(p), size)
    return ImageFont.load_default()


def main() -> int:
    spec = json.loads(SPEC.read_text())
    OUT.mkdir(parents=True, exist_ok=True)
    for name, cfg in spec.items():
        src = RAW / f"{name}.jpg"
        if not src.exists():
            print(f"missing {src}", file=sys.stderr)
            return 1
        im = Image.open(src).convert("RGB")
        d = ImageDraw.Draw(im)
        for left, top, right, bottom, text in cfg.get("masks", []):
            bg = im.getpixel((max(left - 4, 0), top))
            d.rectangle([left, top, right, bottom], fill=bg)
            d.text((left, (top + bottom) / 2), text, fill=MUTED, font=font(14), anchor="lm")
        for x, y, n in cfg.get("markers", []):
            r = 15
            d.ellipse([x - r - 2, y - r - 2, x + r + 2, y + r + 2], fill=WHITE)
            d.ellipse([x - r, y - r, x + r, y + r], fill=GOLD, outline=NAVY, width=3)
            d.text((x, y + 1), str(n), fill=NAVY, font=font(16, bold=True), anchor="mm")
        if "crop" in cfg:
            im = im.crop(tuple(cfg["crop"]))
        im.save(OUT / f"{name}.jpg", quality=86, optimize=True)
        print(f"wrote {name}.jpg {im.size[0]}x{im.size[1]}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
