#!/usr/bin/env python3
"""One-off asset generator: portrait sizes + social cards.

Run once when the photos or the tag list change; the output is committed, so the
site build never needs Python or a font binary.

    python3 scripts/make-images.py
"""
import os
import tempfile
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "og")
os.makedirs(OUT, exist_ok=True)

ROOT_FONTS = os.path.join(ROOT, "assets", "fonts")
INTER = os.path.join(tempfile.gettempdir(), "inter.ttf")
LORA = os.path.join(tempfile.gettempdir(), "lora.ttf")


def ensure_ttf(woff2_name, ttf_path):
    """Pillow cannot read woff2, so decompress the self-hosted file once.
    Needs `pip install fonttools brotli`."""
    if os.path.exists(ttf_path):
        return
    from fontTools.ttLib import TTFont
    f = TTFont(os.path.join(ROOT_FONTS, woff2_name))
    f.flavor = None
    f.save(ttf_path)

PEACH = "#FCE5CD"
INK = "#111827"
MUTED = "#4B5563"
SITE = "sharathkumargunti.web.app"

TAGS = [
    ("default", "Notes on geopolitics, defence, economics and AI.", "Long-form writing, updated as I read"),
    ("upsc-cse", "UPSC CSE", "Notes for the Civil Services exam"),
    ("geopolitics", "Geopolitics", "Borders, power and how states actually behave"),
    ("defense", "Indian Defence", "Procurement, doctrine and the defence industry"),
    ("economy", "The Economy", "Policy, budgets and where the money goes"),
    ("ai-tech", "AI & Tech", "What AI and chips change, in India and outside"),
]


def font(path, size, weight=None):
    f = ImageFont.truetype(path, size)
    if weight is not None:
        try:
            f.set_variation_by_axes([weight])
        except Exception:
            pass
    return f


def wrap(draw, text, f, maxw):
    words, lines, cur = text.split(), [], ""
    for w in words:
        trial = (cur + " " + w).strip()
        if draw.textlength(trial, font=f) <= maxw or not cur:
            cur = trial
        else:
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def card(title, sub):
    W, H = 1200, 630
    img = Image.new("RGB", (W, H), PEACH)
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([48, 48, W - 48, H - 48], radius=40, fill="#FFFFFF", outline="#EAD6C0", width=2)
    d.text((104, 104), "SHARATH KUMAR GUNTI", font=font(INTER, 26, 700), fill=MUTED)

    maxw = W - 208
    size = 84 if len(title) > 18 else 104
    f = font(LORA, size, 600)
    lines = wrap(d, title, f, maxw)
    while len(lines) > 2 and size > 56:
        size -= 6
        f = font(LORA, size, 600)
        lines = wrap(d, title, f, maxw)
    y = 196
    for line in lines:
        d.text((104, y), line, font=f, fill=INK)
        y += int(size * 1.16)

    d.text((104, y + 18), sub, font=font(INTER, 30, 500), fill=MUTED)
    d.line([(104, H - 150), (W - 104, H - 150)], fill="#EAD6C0", width=2)
    d.text((104, H - 122), SITE, font=font(INTER, 26, 500), fill=MUTED)
    return img


ensure_ttf("inter.woff2", INTER)
ensure_ttf("lora.woff2", LORA)

for slug, title, sub in TAGS:
    img = card(title, sub)
    path = os.path.join(OUT, f"og-{slug}.png")
    img.convert("P", palette=Image.ADAPTIVE, colors=64).save(path, optimize=True)
    print(path, os.path.getsize(path))

# ---- portrait: 132 CSS px on the home page, so 2x and 3x ----
src = Image.open(os.path.join(ROOT, "profile_photo.jpg")).convert("RGB")
for w in (132, 264, 396):
    im = src.resize((w, w), Image.LANCZOS)
    p = os.path.join(ROOT, f"profile-{w}.webp")
    im.save(p, "WEBP", quality=82, method=6)
    print(p, os.path.getsize(p))
src.resize((264, 264), Image.LANCZOS).save(
    os.path.join(ROOT, "profile-264.jpg"), "JPEG", quality=82, optimize=True, progressive=True
)
print("profile-264.jpg", os.path.getsize(os.path.join(ROOT, "profile-264.jpg")))
