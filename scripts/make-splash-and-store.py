#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
اسپلش جدید + آیکون استور فروش‌یار

- اسپلش: تقویم در ~۶۰٪ ضلع کوچک، وسط، روی زمینه #0B5D50 (هم‌رنگ تم برنامه)
- آیکون استور ۵۱۲×۵۱۲ (کافه‌بازار/مایکت) + نسخه دایره‌ای، خروجی در store-assets/
"""
from PIL import Image, ImageDraw, ImageFilter
import numpy as np
import os

SRC = "/home/z/my-project/upload/pasted_image_1796031140819.png"
RES = "/home/z/my-project/android/app/src/main/res"
STORE = "/home/z/my-project/store-assets"
BG = (11, 93, 80)  # #0B5D50

# --- برش اسکورکل از تصویر منبع (مثل make-launcher-icons.py) ---
src = Image.open(SRC).convert("RGBA")
a = np.array(src)
nonblack = a[..., :3].sum(axis=2) > 45
ys, xs = np.where(nonblack)
x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
side = max(x1 - x0 + 1, y1 - y0 + 1)
cx, cy = (x0 + x1) // 2, (y0 + y1) // 2
half = side // 2
img = src.crop((cx - half, cy - half, cx - half + 2 * half, cy - half + 2 * half))


def squircle_alpha(size, radius_ratio=0.225, inset_px=0.0):
    s = size * 4
    m = Image.new("L", (s, s), 0)
    d = ImageDraw.Draw(m)
    inset = inset_px * 4
    d.rounded_rectangle([inset, inset, s - inset, s - inset], radius=int(s * radius_ratio), fill=255)
    m = m.resize((size, size), Image.LANCZOS)
    return m.filter(ImageFilter.GaussianBlur(size * 0.002))


def rounded_image(size, shape="squircle"):
    im = img.resize((size, size), Image.LANCZOS)
    mask = squircle_alpha(size, 0.225, size * 0.004) if shape == "squircle" else None
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    if mask is None:
        s2 = size * 4
        cm = Image.new("L", (s2, s2), 0)
        ImageDraw.Draw(cm).ellipse([0, 0, s2, s2], fill=255)
        mask = cm.resize((size, size), Image.LANCZOS)
    out.paste(im, (0, 0), mask)
    return out


# --- 1) بازسازی همه اسپلش‌ها ---
count = 0
for root, dirs, files in os.walk(RES):
    for f in files:
        if f != "splash.png":
            continue
        p = os.path.join(root, f)
        w, h = Image.open(p).size
        canvas = Image.new("RGB", (w, h), BG)
        icon_size = int(round(min(w, h) * 0.60))
        icon = rounded_image(icon_size)
        off = ((w - icon_size) // 2, (h - icon_size) // 2)
        canvas.paste(icon, off, icon)
        canvas.save(p, optimize=True)
        count += 1
print(f"splash rebuilt: {count} files")

# --- 2) آیکون استور ---
os.makedirs(STORE, exist_ok=True)
sq = rounded_image(512)
flat = Image.new("RGB", (512, 512), BG)
flat.paste(sq, (0, 0), sq)
flat.save(os.path.join(STORE, "FroshYar-store-icon-512.png"), optimize=True)
rnd = rounded_image(512, "circle")
flatr = Image.new("RGB", (512, 512), BG)
flatr.paste(rnd, (0, 0), rnd)
flatr.save(os.path.join(STORE, "FroshYar-store-icon-round-512.png"), optimize=True)
print("store icons saved in store-assets/")

# پیش‌نمایش
prev = Image.open(os.path.join(RES, "drawable-port-xxhdpi/splash.png"))
prev.thumbnail((360, 640))
prev.save("/tmp/splash_preview.png")
prev2 = Image.open(os.path.join(STORE, "FroshYar-store-icon-512.png"))
prev2.save("/tmp/store_preview.png")
print("previews saved")
