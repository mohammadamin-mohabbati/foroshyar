#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
بازسازی کامل آیکون لانچر اندروید فروش‌یار از تصویر منبع (تقویم سبز با تیک)

- حذف گوشه‌های مشکی تصویر منبع (ماسک اسکورکل با لبه تمیز)
- legacy ic_launcher.png  : اسکورکل کامل با گوشه‌های شفاف
- ic_launcher_round.png   : نسخه دایره‌ای
- adaptive foreground     : تصویر در ۷۸٪ کانواس ۱۰۸dp (پرکردن واقعی کاشی، بدون «تقویم شناور»)
- adaptive background     : رنگ تخت همرنگ لبه تصویر (ادغام بی‌درز با ماسک لانچر)
- assets/ (منبع @capacitor/assets) هم همگام می‌شود
"""
from PIL import Image, ImageDraw, ImageFilter
import numpy as np
import os

SRC = "/home/z/my-project/upload/pasted_image_1796031140819.png"
RES = "/home/z/my-project/android/app/src/main/res"
ASSETS = "/home/z/my-project/assets"

# --- 1) بارگذاری و برش اسکورکل از زمینه مشکی ---
src = Image.open(SRC).convert("RGBA")
a = np.array(src)
nonblack = a[..., :3].sum(axis=2) > 45
ys, xs = np.where(nonblack)
x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
side = max(x1 - x0 + 1, y1 - y0 + 1)
cx, cy = (x0 + x1) // 2, (y0 + y1) // 2
half = side // 2
img = src.crop((cx - half, cy - half, cx - half + 2 * half, cy - half + 2 * half))
print(f"squircle bounds: {x0},{y0}..{x1},{y1}  side={2*half}px")

# --- 2) رنگ لبه (برای پس‌زمینه adaptive) ---
w = img.size[0]
band = 14
m = w // 2
edges = np.concatenate([
    np.array(img)[band:2 * band, m - w // 5:m + w // 5, :3].reshape(-1, 3),
    np.array(img)[-2 * band:-band, m - w // 5:m + w // 5, :3].reshape(-1, 3),
    np.array(img)[m - w // 5:m + w // 5, band:2 * band, :3].reshape(-1, 3),
    np.array(img)[m - w // 5:m + w // 5, -2 * band:-band, :3].reshape(-1, 3),
])
edge_rgb = tuple(int(v) for v in edges.mean(axis=0))
print("edge color:", edge_rgb, "#%02X%02X%02X" % edge_rgb)


def squircle_alpha(size: int, radius_ratio: float = 0.225, inset_px: float = 0.0) -> Image.Image:
    """ماسک اسکورکل با لبه محو نرم"""
    s = size * 4  # supersample
    m = Image.new("L", (s, s), 0)
    d = ImageDraw.Draw(m)
    inset = inset_px * 4
    d.rounded_rectangle([inset, inset, s - inset, s - inset], radius=int(s * radius_ratio), fill=255)
    m = m.resize((size, size), Image.LANCZOS)
    return m.filter(ImageFilter.GaussianBlur(size * 0.002))


def circle_alpha(size: int) -> Image.Image:
    s = size * 4
    m = Image.new("L", (s, s), 0)
    d = ImageDraw.Draw(m)
    d.ellipse([0, 0, s, s], fill=255)
    return m.resize((size, size), Image.LANCZOS)


def rounded_image(size: int, radius_ratio: float, shape: str = "squircle") -> Image.Image:
    im = img.resize((size, size), Image.LANCZOS)
    mask = squircle_alpha(size, radius_ratio, inset_px=size * 0.004) if shape == "squircle" else circle_alpha(size)
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    out.paste(im, (0, 0), mask)
    return out


def adaptive_fg(size: int, scale: float = 0.78) -> Image.Image:
    """لایه foreground با تصویر در scale کانواس — بدون inset XML"""
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    inner = int(round(size * scale))
    icon = rounded_image(inner, 0.225)
    off = (size - inner) // 2
    canvas.paste(icon, (off, off), icon)
    return canvas


def solid(size: int, rgb) -> Image.Image:
    return Image.new("RGBA", (size, size), rgb + (255,))


# --- 3) تولید همه خروجی‌ها ---
LEGACY = {"ldpi": 36, "mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
ADAPT = {"ldpi": 81, "mdpi": 108, "hdpi": 162, "xhdpi": 216, "xxhdpi": 324, "xxxhdpi": 432}

for dpi, s in LEGACY.items():
    d = os.path.join(RES, f"mipmap-{dpi}")
    rounded_image(s, 0.225, "squircle").save(os.path.join(d, "ic_launcher.png"))
    rounded_image(s, 0.5, "circle").save(os.path.join(d, "ic_launcher_round.png"))
    print(f"mipmap-{dpi}: legacy {s}px done")

for dpi, s in ADAPT.items():
    d = os.path.join(RES, f"mipmap-{dpi}")
    adaptive_fg(s).save(os.path.join(d, "ic_launcher_foreground.png"))
    solid(s, edge_rgb).save(os.path.join(d, "ic_launcher_background.png"))
    print(f"mipmap-{dpi}: adaptive {s}px done")

# --- 4) منابع @capacitor/assets ---
os.makedirs(ASSETS, exist_ok=True)
rounded_image(1024, 0.225, "squircle").save(os.path.join(ASSETS, "icon.png"))
adaptive_fg(1024, scale=0.66).save(os.path.join(ASSETS, "icon-foreground.png"))
solid(1024, edge_rgb).save(os.path.join(ASSETS, "icon-background.png"))
print("assets/ sources done")

# --- 5) XML های adaptive بدون inset ---
ADAPTIVE_XML = (
    '<?xml version="1.0" encoding="utf-8"?>\n'
    '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n'
    '    <background android:drawable="@mipmap/ic_launcher_background"/>\n'
    '    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>\n'
    '</adaptive-icon>\n'
)
for name in ("ic_launcher.xml", "ic_launcher_round.xml"):
    with open(os.path.join(RES, "mipmap-anydpi-v26", name), "w") as f:
        f.write(ADAPTIVE_XML)
print("adaptive XMLs rewritten (no inset)")

# --- 6) پیش‌نمایش راستی‌آزمایی ---
bg = Image.open(os.path.join(RES, "mipmap-xxxhdpi/ic_launcher_background.png")).convert("RGBA")
fg = Image.open(os.path.join(RES, "mipmap-xxxhdpi/ic_launcher_foreground.png")).convert("RGBA")
comp = Image.alpha_composite(bg, fg)
# شبیه‌سازی ماسک دایره‌ای لانچر (ناحیه ۷۲dp از ۱۰۸dp)
vis = int(comp.size[0] * 72 / 108)
box = ((comp.size[0] - vis) // 2, (comp.size[1] - vis) // 2,
       (comp.size[0] + vis) // 2, (comp.size[1] + vis) // 2)
circ = circle_alpha(vis)
tile = comp.crop(box)
masked = Image.new("RGBA", (vis, vis), (255, 255, 255, 255))
masked.paste(tile, (0, 0), circ)
masked.save("/tmp/adaptive_new_masked.png")
comp.save("/tmp/adaptive_new_full.png")
leg = Image.open(os.path.join(RES, "mipmap-xxxhdpi/ic_launcher.png")).convert("RGBA")
g = Image.new("RGBA", leg.size, (245, 245, 245, 255))
g.alpha_composite(leg)
g.save("/tmp/legacy_new.png")
print("previews saved")
