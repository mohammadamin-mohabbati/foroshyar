# -*- coding: utf-8 -*-
"""تولید صفحه‌ی انیمیشن تبلیغ فروش‌یار — ۹:۱۶ و ۱۶:۹ — ۶۰ ثانیه، ۶ صحنه، سیک deterministic با JS"""
import os, json

TOTAL = 60.0
OFF_IN, OFF_OUT = 50.8, 56.2
CTA_IN = 56.5

# ---------- صحنه‌ها (هرکدام ~۱۰ ثانیه مثل ویدیوی مرجع) ----------
# صفحه‌ی گوشی در هر بازه‌ی زمانی
SCREENS = {
    "scrHome": [(0, 0), (0.5, 1), (9.7, 1), (10.2, 0), (49.7, 0), (50.2, 1), (TOTAL, 1)],
    "scrCust": [(9.7, 0), (10.2, 1), (14.7, 1), (15.2, 0), (TOTAL, 0)],
    "scrProd": [(14.7, 0), (15.2, 1), (19.7, 1), (20.2, 0), (TOTAL, 0)],
    "scrEdit": [(19.7, 0), (20.2, 1), (29.7, 1), (30.2, 0), (TOTAL, 0)],
    "scrPrev": [(29.7, 0), (30.2, 1), (39.7, 1), (40.2, 0), (TOTAL, 0)],
    "scrInv":  [(39.7, 0), (40.2, 1), (49.7, 1), (50.2, 0), (TOTAL, 0)],
}
SCREEN_SRC = {
    "scrHome": "img/01-home.png",
    "scrCust": "img/04-customers.png",
    "scrProd": "img/05-products.png",
    "scrEdit": "img/03-editor.png",
    "scrPrev": "img/02-preview.png",
    "scrInv":  "img/06-invoices.png",
}

# کارت‌های هر صحنه: (آیکون، متن، ورود، خروج)
SCENE_CARDS = [
    ("chart",   "فروش امروز، یک نگاه",                3.0,  9.0),
    ("moon",    "۶ تم رنگی، حالت شب و روز",            4.5,  9.5),
    ("users",   "مشتری‌ها و کالاها، همیشه در دسترس",   11.0, 19.0),
    ("box",     "یک‌بار ثبت، همیشه آماده",              12.5, 19.5),
    ("user",    "انتخاب سریع مشتری",                   21.0, 29.0),
    ("box",     "افزودن کالا و خدمات",                 22.5, 29.5),
    ("percent", "تخفیف و مالیات خودکار",               24.0, 30.0),
    ("chars",   "جمع کل به عدد و حروف فارسی",          31.0, 39.0),
    ("stamp",   "مهر و امضای اختصاصی",                 32.5, 39.5),
    ("print",   "خروجی PNG / JPG / PDF",              41.0, 49.0),
    ("share",   "ارسال مستقیم در پیام‌رسان‌ها",         42.5, 49.5),
]
# جایگاه کارت بر اساس شماره‌ی داخل صحنه
SLOT_916 = [("right", 560), ("left", 660), ("right", 760)]
SLOT_169 = [("right", 300), ("left", 340), ("right", 450)]

def kf_in_out(tin, tout, props_in, props_out=None, dur=0.55, exdur=0.45):
    """(زمان، شفافیت، ترنسفورم) ورود و خروج — props=(tx, ty, scale) با 'P' = -50% عرض/ارتفاع عنصر"""
    props_out = props_out or props_in
    return [
        {"t": tin,          "o": 0, "tx": props_in[0],  "ty": props_in[1],  "s": props_in[2]},
        {"t": tin + dur,    "o": 1, "tx": 0,            "ty": 0,            "s": 1},
        {"t": tout - exdur, "o": 1, "tx": 0,            "ty": 0,            "s": 1},
        {"t": tout,         "o": 0, "tx": props_out[0], "ty": props_out[1], "s": props_out[2]},
    ]

TIMELINE = {}
TIMELINE[".head img"] = [
    {"t": 0, "o": 0, "tx": 0, "ty": -30, "s": 0.5},
    {"t": 1.0, "o": 1, "tx": 0, "ty": 0, "s": 1.0},
    {"t": TOTAL, "o": 1, "tx": 0, "ty": 0, "s": 1.0},
]
H1_TL = [
    {"t": 0, "o": 0, "tx": 0, "ty": 24, "s": 1},
    {"t": 0.4, "o": 0, "tx": 0, "ty": 24, "s": 1},
    {"t": 1.2, "o": 1, "tx": 0, "ty": 0, "s": 1},
    {"t": TOTAL, "o": 1, "tx": 0, "ty": 0, "s": 1},
]
TIMELINE[".head h1"], TIMELINE[".head .sub"] = H1_TL, None

TIMELINE[".phone"] = [
    {"t": 0, "o": 0, "tx": "PCT", "ty": 60, "s": 0.94},
    {"t": 0.3, "o": 0, "tx": "PCT", "ty": 60, "s": 0.94},
    {"t": 1.5, "o": 1, "tx": "PCT", "ty": 0, "s": 1.0},
    {"t": TOTAL, "o": 1, "tx": "PCT", "ty": 0, "s": 1.0},
]
TIMELINE[".float"] = [{"t": 0, "mt": 0}, {"t": 10, "mt": -10}, {"t": 20, "mt": 0},
                      {"t": 30, "mt": -10}, {"t": 40, "mt": 0}, {"t": 50, "mt": -10}, {"t": TOTAL, "mt": 0}]

for name, kfs in SCREENS.items():
    TIMELINE[f"#{name}"] = [{"t": t, "o": o} for t, o in kfs]

# کارت‌ها — شماره‌ی داخل صحنه از مرزهای ۱۰ ثانیه‌ای
counters = {}
CARDS = []
for ic, txt, tin, tout in SCENE_CARDS:
    seg = int(tin // 10)
    idx = counters.get(seg, 0)
    counters[seg] = idx + 1
    CARDS.append((f"c{len(CARDS)+1}", seg, idx, ic, txt, tin, tout))

for cid, seg, idx, ic, txt, tin, tout in CARDS:
    x = 70 if idx % 2 == 0 else -70
    TIMELINE[f".card#{cid}"] = kf_in_out(tin, tout, (x, 0, 0.92))

TIMELINE["#coff"] = kf_in_out(OFF_IN, OFF_OUT, ("PCT", "PCT", 0.7), ("PCT", "PCT", 0.8))

TIMELINE[".cta"] = [
    {"t": 0, "o": 0, "tx": "PCT", "ty": 0, "s": 0.6},
    {"t": CTA_IN, "o": 0, "tx": "PCT", "ty": 0, "s": 0.6},
    {"t": CTA_IN + 0.5, "o": 1, "tx": "PCT", "ty": 0, "s": 1.06},
    {"t": CTA_IN + 0.7, "o": 1, "tx": "PCT", "ty": 0, "s": 1.0},
    {"t": 58.2, "o": 1, "tx": "PCT", "ty": 0, "s": 1.0},
    {"t": 58.5, "o": 1, "tx": "PCT", "ty": 0, "s": 1.045},
    {"t": 58.9, "o": 1, "tx": "PCT", "ty": 0, "s": 1.0},
    {"t": 59.4, "o": 1, "tx": "PCT", "ty": 0, "s": 1.045},
    {"t": 59.8, "o": 1, "tx": "PCT", "ty": 0, "s": 1.0},
    {"t": TOTAL, "o": 1, "tx": "PCT", "ty": 0, "s": 1.0},
]

TL_JSON = json.dumps(TIMELINE, ensure_ascii=False)

SEEK_JS = """
const TL = __TL__;
const SUB_TL = TL['.head h1'];

function stateAt(kfs, t) {
  if (t <= kfs[0].t) return kfs[0];
  if (t >= kfs[kfs.length-1].t) return kfs[kfs.length-1];
  for (let i = 0; i < kfs.length - 1; i++) {
    const a = kfs[i], b = kfs[i+1];
    if (t >= a.t && t <= b.t) {
      const f = (b.t === a.t) ? 0 : (t - a.t) / (b.t - a.t);
      const r = {};
      for (const k of ['o','tx','ty','s','mt']) {
        if (a[k] === undefined || b[k] === undefined) continue;
        if (typeof a[k] === 'number' && typeof b[k] === 'number') r[k] = a[k] + (b[k]-a[k])*f;
        else r[k] = (f < 1 ? a[k] : b[k]);
      }
      return r;
    }
  }
  return kfs[kfs.length-1];
}

function apply(sel, kfs, t) {
  const r = stateAt(kfs, t);
  document.querySelectorAll(sel).forEach(el => {
    if (r.o !== undefined) el.style.opacity = r.o.toFixed(4);
    if (r.mt !== undefined) el.style.marginTop = r.mt.toFixed(2) + 'px';
    if (r.tx !== undefined) {
      const w = el.offsetWidth, h = el.offsetHeight;
      const tx = (r.tx === 'PCT') ? -w/2 : r.tx;
      const ty = (r.ty === 'PCT') ? -h/2 : r.ty;
      el.style.transform = 'translate(' + tx.toFixed(2) + 'px,' + ty.toFixed(2) + 'px) scale(' + r.s.toFixed(4) + ')';
    }
  });
}

function seek(t) {
  for (const [sel, kfs] of Object.entries(TL)) {
    if (sel === '.head .sub') continue;
    apply(sel, kfs, t);
  }
  apply('.head .sub', SUB_TL, t);
}
"""

ICONS = {
  "user":    '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  "users":   '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  "box":     '<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
  "chars":   '<path d="M4 7V5h16v2"/><path d="M12 5v14"/><path d="M9 19h6"/>',
  "print":   '<path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8" rx="1"/><path d="M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6"/>',
  "stamp":   '<path d="M5 22h14"/><path d="M19.27 13.73A2.5 2.5 0 0 0 17.5 13h-11A2.5 2.5 0 0 0 4 15.5V17a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-1.5c0-.66-.26-1.3-.73-1.77Z"/><path d="M14 13V8.5C14 7 15 7 15 5a3 3 0 0 0-6 0c0 2 1 2 1 3.5V13"/>',
  "wifi":    '<path d="M12 20h.01"/><path d="M8.5 16.4a5 5 0 0 1 7 0"/><path d="M5 12.9a10 10 0 0 1 5.2-2.8"/><path d="M19 12.9a10 10 0 0 0-3-2.1"/><path d="m2 8 20 8"/><path d="m2 16 20-8"/>',
  "dl":      '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
  "chart":   '<path d="M22 7 13.5 15.5 8.5 10.5 2 17"/><path d="M16 7h6v6"/>',
  "moon":    '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  "percent": '<line x1="19" y1="5" x2="5" y2="19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>',
  "share":   '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>',
}

def icon(name, color="#0B5D50", size=34):
    return (f'<svg viewBox="0 0 24 24" width="{size}" height="{size}" fill="none" '
            f'stroke="{color}" stroke-width="2" stroke-linecap="round" '
            f'stroke-linejoin="round" aria-hidden="true">{ICONS[name]}</svg>')

def card_html(cid, side, top, icon_name, text, w=380):
    style = f"{side}:{'40px' if w==380 else '30px'}; top:{top}px; width:{w}px;"
    return (f'<div class="card {side}" id="{cid}" style="{style}">'
            f'<div class="ic">{icon(icon_name)}</div><p>{text}</p></div>')

def page(w, h, layout):
    slots = SLOT_916 if layout == "916" else SLOT_169
    cards_html_block, cards_used = [], []
    for cid, seg, idx, ic, txt, tin, tout in CARDS:
        side, top = slots[idx % len(slots)]
        width = 380 if layout == "916" else 430
        cards_html_block.append(card_html(cid, side, top, ic, txt, w=width))
        cards_used.append((cid, tin))
    cards_html_block = "\n".join(cards_html_block)

    if layout == "916":
        phone_css = ".phone{width:400px;height:820px;position:absolute;left:50%;top:385px}"
        title_css = ".head{position:absolute;top:66px;right:0;left:0;text-align:center} .head img{width:104px;height:104px} h1{font-size:76px} .sub{font-size:31px}"
        cta_css = ".cta{bottom:120px} .cta a{font-size:40px;padding:22px 64px} .dev{bottom:44px;font-size:26px}"
        big_css = ".big{width:640px;padding:38px 34px} .big p{font-size:42px} .big .ic{width:66px;height:66px}"
        big_card = ('<div class="card big" id="coff" style="left:50%;top:58%">'
                    f'<div class="ic">{icon("wifi", "#DC2626", 44)}</div>'
                    '<p style="text-align:center">۱۰۰٪ آفلاین<br><span style="font-size:30px;color:#64748B">بدون نیاز به اینترنت</span></p></div>')
        cards_css = ".card{position:absolute;display:flex;align-items:center;gap:16px;background:#fff;border-radius:26px;padding:20px 24px;box-shadow:0 18px 44px rgba(2,30,24,.35);z-index:10;opacity:0} .card p{font-size:30px;font-weight:800;color:#0B3D36;line-height:1.5} .card .ic{width:58px;height:58px;border-radius:18px;background:#E8F5EF;display:flex;align-items:center;justify-content:center;flex-shrink:0} .card.big{flex-direction:column;gap:12px}"
    else:
        phone_css = ".phone{width:315px;height:646px;position:absolute;left:50%;top:270px}"
        title_css = ".head{position:absolute;top:20px;right:0;left:0;text-align:center} .head img{width:84px;height:84px} h1{font-size:60px} .sub{font-size:26px}"
        cta_css = ".cta{bottom:70px} .cta a{font-size:34px;padding:18px 56px} .dev{bottom:22px;font-size:23px}"
        big_css = ".big{width:560px;padding:32px 30px} .big p{font-size:38px} .big .ic{width:62px;height:62px}"
        big_card = ('<div class="card big" id="coff" style="left:50%;top:58%">'
                    f'<div class="ic">{icon("wifi", "#DC2626", 42)}</div>'
                    '<p style="text-align:center">۱۰۰٪ آفلاین<br><span style="font-size:27px;color:#64748B">بدون نیاز به اینترنت</span></p></div>')
        cards_css = ".card{position:absolute;display:flex;align-items:center;gap:14px;background:#fff;border-radius:24px;padding:18px 22px;box-shadow:0 18px 44px rgba(2,30,24,.35);z-index:10;opacity:0} .card p{font-size:27px;font-weight:800;color:#0B3D36;line-height:1.5} .card .ic{width:54px;height:54px;border-radius:16px;background:#E8F5EF;display:flex;align-items:center;justify-content:center;flex-shrink:0} .card.big{flex-direction:column;gap:10px}"

    screens_html = "\n".join(
        f'    <img id="{name}" class="scr" src="{src}" alt="">'
        for name, src in SCREEN_SRC.items())
    screens_css = ".scr{position:absolute;inset:0;opacity:0}"

    html = f"""<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
<style>
@font-face {{ font-family:'Vazirmatn'; src:url('fonts/Vazirmatn-Regular.woff2') format('woff2'); font-weight:400 }}
@font-face {{ font-family:'Vazirmatn'; src:url('fonts/Vazirmatn-Medium.woff2') format('woff2'); font-weight:500 }}
@font-face {{ font-family:'Vazirmatn'; src:url('fonts/Vazirmatn-Bold.woff2') format('woff2'); font-weight:700 }}
@font-face {{ font-family:'Vazirmatn'; src:url('fonts/Vazirmatn-ExtraBold.woff2') format('woff2'); font-weight:800 }}
* {{ margin:0; padding:0; box-sizing:border-box }}
html,body {{ width:{w}px; height:{h}px; overflow:hidden }}
body {{ background:linear-gradient(160deg,#0B3D36 0%,#0B5D50 45%,#07473C 100%);
  font-family:'Vazirmatn',sans-serif; position:relative }}
body::before {{ content:''; position:absolute; inset:0;
  background:radial-gradient(700px 500px at 85% 8%, rgba(3,131,45,.28), transparent 60%),
             radial-gradient(600px 480px at 10% 92%, rgba(16,185,129,.18), transparent 60%) }}
.deco {{ position:absolute; border-radius:50%; border:2px solid rgba(255,255,255,.07) }}
.d1 {{ width:560px; height:560px; top:-160px; left:-180px }}
.d2 {{ width:420px; height:420px; bottom:-120px; right:-140px }}
{title_css}
.head {{ z-index:5 }}
.head img {{ border-radius:24px; box-shadow:0 14px 34px rgba(0,0,0,.35); display:inline-block; opacity:0 }}
.head h1 {{ color:#fff; font-weight:800; margin-top:10px; opacity:0 }}
.head .sub {{ color:rgba(255,255,255,.75); font-weight:500; margin-top:2px; opacity:0 }}
{phone_css}
.phone {{ z-index:4; opacity:0 }}
.float {{ width:100%; height:100% }}
.phone-frame {{ position:relative; width:100%; height:100%; background:#0E1412;
  border-radius:52px; padding:12px; box-shadow:0 30px 80px rgba(0,0,0,.5), inset 0 0 0 2px rgba(255,255,255,.14) }}
.screen {{ position:absolute; inset:12px; border-radius:42px; overflow:hidden; background:#F3F7F5 }}
.screen img {{ position:absolute; inset:0; width:100%; height:100%; object-fit:cover; object-position:top }}
.notch {{ position:absolute; top:22px; left:50%; transform:translateX(-50%); width:118px; height:26px;
  background:#0E1412; border-radius:14px; z-index:5 }}
{cards_css}
{big_css}
{screens_css}
{cta_css}
.cta {{ position:absolute; left:50%; transform:translateX(-50%); z-index:20; opacity:0 }}
.cta a {{ display:flex; align-items:center; gap:14px; background:#fff; color:#0B5D50;
  font-weight:800; border-radius:60px; text-decoration:none;
  box-shadow:0 20px 50px rgba(0,0,0,.4) }}
.dev {{ position:absolute; right:0; left:0; text-align:center; color:rgba(255,255,255,.78);
  font-weight:500; z-index:20 }}
</style>
</head>
<body>
<div class="deco d1"></div><div class="deco d2"></div>
<div class="head">
  <img src="img/icon.png" alt="لوگوی فروش‌یار">
  <h1>فروش‌یار</h1>
  <p class="sub">صدور فاکتور فروش، کاملاً آفلاین</p>
</div>
<div class="phone"><div class="float"><div class="phone-frame">
  <div class="screen">
{screens_html}
  </div>
  <div class="notch"></div>
</div></div></div>
{cards_html_block}
{big_card}
<div class="cta"><a href="#" onclick="return false">{icon("dl", "#0B5D50", 40)} همین حالا نصب کن</a></div>
<p class="dev">توسعه‌دهنده: محمدامین محبتی</p>
<script>
{SEEK_JS.replace('__TL__', TL_JSON)}
</script>
</body>
</html>"""
    return html

os.makedirs("/tmp/promo", exist_ok=True)
open("/tmp/promo/promo916.html", "w", encoding="utf-8").write(page(1080, 1920, "916"))
open("/tmp/promo/promo169.html", "w", encoding="utf-8").write(page(1920, 1080, "169"))
print("promo916.html + promo169.html generated (60s, 6 scenes), TOTAL =", TOTAL)
