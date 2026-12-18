# -*- coding: utf-8 -*-
"""تولید صفحه‌ی انیمیشن تبلیغ فروش‌یار — ۹:۱۶ و ۱۶:۹ — تایم‌لاین سینک با صدا"""
import os

TOTAL = 28.0
# سگمنت‌های صدا (بر اساس مدت واقعی TTS با فاصله‌گذاری)
T1 = (0.8, 0.8 + 3.504)      # با فروش‌یار... — صفحه خانه
T2 = (4.704, 10.08)          # مشتری/کالا — صفحه صدور
T3 = (10.48, 17.584)         # جمع کل/خروجی/مهر — پیش‌نمایش
T4 = (17.984, 22.88)         # آفلاین
T5 = (23.38, 26.236)         # نصب کن
CTA_IN = 23.5
CARDS_OUT = 17.7
OFF_OUT = 23.2

def pct(t):
    return round(t / TOTAL * 100, 3)

def kf_in_out(name, tin, tout, props_in, props_out=None, dur=0.55, exdur=0.45, props_mid="transform:none"):
    """کلیدفریم ورود و خروج — props_mid = حالت میانی (نمایش کامل)"""
    i0, i1 = pct(tin), pct(min(tin + dur, TOTAL))
    o0, o1 = pct(max(tout - exdur, 0)), pct(tout)
    props_out = props_out or props_in
    lines = [f"  {i0}% {{ opacity:0; {props_in} }}",
             f"  {i1}% {{ opacity:1; {props_mid} }}",
             f"  {o0}% {{ opacity:1; {props_mid} }}",
             f"  {o1}% {{ opacity:0; {props_out} }}",
             f"  100% {{ opacity:0; {props_out} }}"]
    return f"@keyframes {name} {{\n" + "\n".join(lines) + "\n}"

def anim(name, extra=""):
    return f"animation: {name} {TOTAL}s linear both; {extra}"

def screen_sw(name, t_in, t_out=None):
    """تعویض صفحه‌ی داخل گوشی با fade"""
    p_in2 = pct(t_in + 0.5)
    if t_out is None:
        return f"@keyframes {name} {{ 0% {{ opacity:0 }} {p_in2}% {{ opacity:1 }} 100% {{ opacity:1 }} }}"
    p_out = pct(t_out)
    p_out2 = pct(t_out + 0.5)
    return (f"@keyframes {name} {{ 0% {{ opacity:0 }} {p_in2}% {{ opacity:1 }} "
            f"{p_out}% {{ opacity:1 }} {p_out2}% {{ opacity:0 }} 100% {{ opacity:0 }} }}")

ICONS = {
  "user":  '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  "box":   '<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
  "chars": '<path d="M4 7V5h16v2"/><path d="M12 5v14"/><path d="M9 19h6"/>',
  "print": '<path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8" rx="1"/><path d="M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6"/>',
  "stamp": '<path d="M5 22h14"/><path d="M19.27 13.73A2.5 2.5 0 0 0 17.5 13h-11A2.5 2.5 0 0 0 4 15.5V17a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-1.5c0-.66-.26-1.3-.73-1.77Z"/><path d="M14 13V8.5C14 7 15 7 15 5a3 3 0 0 0-6 0c0 2 1 2 1 3.5V13"/>',
  "wifi":  '<path d="M12 20h.01"/><path d="M8.5 16.4a5 5 0 0 1 7 0"/><path d="M5 12.9a10 10 0 0 1 5.2-2.8"/><path d="M19 12.9a10 10 0 0 0-3-2.1"/><path d="m2 8 20 8"/><path d="m2 16 20-8"/>',
  "dl":    '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
}

def icon(name, color="#0B5D50", size=34):
    return (f'<svg viewBox="0 0 24 24" width="{size}" height="{size}" fill="none" '
            f'stroke="{color}" stroke-width="2" stroke-linecap="round" '
            f'stroke-linejoin="round" aria-hidden="true">{ICONS[name]}</svg>')

def card_html(cid, side, top, icon_name, text, tin, w=380):
    style = f"{side}:{'40px' if w==380 else '30px'}; top:{top}px; width:{w}px;"
    return (f'<div class="card {side}" id="{cid}" style="{style}">'
            f'<div class="ic">{icon(icon_name)}</div><p>{text}</p></div>')

# ---------- تایم‌لاین کلیدفریم‌ها ----------
KFS = []
KFS.append(f"""@keyframes logoIn {{
  0% {{ opacity:0; transform:scale(.5) translateY(-30px) }}
  {pct(1.0)}% {{ opacity:1; transform:scale(1) translateY(0) }}
  100% {{ opacity:1; transform:scale(1) }}
}}""")
KFS.append(f"""@keyframes titleIn {{
  0% {{ opacity:0; transform:translateY(24px) }}
  {pct(0.4)}% {{ opacity:0 }}
  {pct(1.2)}% {{ opacity:1; transform:none }}
  100% {{ opacity:1 }}
}}""")
KFS.append(f"""@keyframes phoneIn {{
  0% {{ opacity:0; transform:translate(-50%,60px) scale(.94) }}
  {pct(0.3)}% {{ opacity:0 }}
  {pct(1.5)}% {{ opacity:1; transform:translate(-50%,0) scale(1) }}
  100% {{ opacity:1; transform:translate(-50%,0) }}
}}""")
# صفحات گوشی
KFS.append(screen_sw("scrHome", 0, T2[0] + 0.1))
KFS.append(screen_sw("scrEdit", T2[0], T3[0]))
KFS.append(screen_sw("scrPrev", T3[0], None))
# کارت‌ها
CARDS = [
    ("c1", "right", 560, "user",  "انتخاب سریع مشتری", 5.3),
    ("c2", "left",  660, "box",   "افزودن کالا و خدمات", 6.5),
    ("c3", "right", 700, "chars", "جمع کل به عدد و حروف فارسی", 11.0),
    ("c4", "left",  800, "print", "خروجی PNG / JPG / PDF", 12.6),
    ("c5", "right", 840, "stamp", "مهر و امضای اختصاصی", 14.2),
]
for cid, side, top, ic, txt, tin in CARDS:
    props = f"transform:translateX({'70px' if side=='right' else '-70px'}) scale(.92)"
    KFS.append(kf_in_out(f"card{cid}", tin, CARDS_OUT, f"opacity:0; {props}"))
# کارت بزرگ آفلاین — وسط‌چین با ترنسفورم ثابت
KFS.append(kf_in_out("cardOffline", 18.4, OFF_OUT,
          "opacity:0; transform:translate(-50%,-50%) scale(.7)",
          props_out="opacity:0; transform:translate(-50%,-50%) scale(.8)",
          props_mid="transform:translate(-50%,-50%) scale(1)"))
# CTA
KFS.append(f"""@keyframes ctaPop {{
  0% {{ opacity:0; transform:translateX(-50%) scale(.6) }}
  {pct(CTA_IN)}% {{ opacity:0; transform:translateX(-50%) scale(.6) }}
  {pct(CTA_IN + 0.5)}% {{ opacity:1; transform:translateX(-50%) scale(1.06) }}
  {pct(CTA_IN + 0.7)}% {{ transform:translateX(-50%) scale(1) }}
  {pct(25.2)}% {{ transform:translateX(-50%) scale(1) }}
  {pct(25.5)}% {{ transform:translateX(-50%) scale(1.045) }}
  {pct(25.9)}% {{ transform:translateX(-50%) scale(1) }}
  {pct(26.4)}% {{ transform:translateX(-50%) scale(1.045) }}
  {pct(26.8)}% {{ transform:translateX(-50%) scale(1) }}
  {pct(27.3)}% {{ transform:translateX(-50%) scale(1.045) }}
  100% {{ opacity:1; transform:translateX(-50%) scale(1) }}
}}""")
# شناور آرام گوشی
KFS.append("""@keyframes floatY { 0%,100% { margin-top:0 } 50% { margin-top:-10px } }""")

def cards_html():
    return "\n".join(card_html(cid, side, top, ic, txt, tin) for cid, side, top, ic, txt, tin in CARDS)

def page(w, h, layout):
    if layout == "916":
        phone_css = ".phone{width:400px;height:820px;position:absolute;left:50%;top:385px}"
        title_css = ".head{position:absolute;top:66px;right:0;left:0;text-align:center} .head img{width:104px;height:104px} h1{font-size:76px} .sub{font-size:31px}"
        cta_css = ".cta{bottom:120px} .cta a{font-size:40px;padding:22px 64px} .dev{bottom:44px;font-size:26px}"
        big_css = ".big{width:640px;padding:38px 34px} .big p{font-size:42px} .big .ic{width:66px;height:66px}"
        cards_html_block = cards_html()
        big_card = ('<div class="card big" id="coff" style="left:50%;top:58%">'
                    f'<div class="ic">{icon("wifi", "#DC2626", 44)}</div>'
                    '<p style="text-align:center">۱۰۰٪ آفلاین<br><span style="font-size:30px;color:#64748B">بدون نیاز به اینترنت</span></p></div>')
        cards_css = ".card{position:absolute;display:flex;align-items:center;gap:16px;background:#fff;border-radius:26px;padding:20px 24px;box-shadow:0 18px 44px rgba(2,30,24,.35);z-index:10} .card p{font-size:30px;font-weight:800;color:#0B3D36;line-height:1.5} .card .ic{width:58px;height:58px;border-radius:18px;background:#E8F5EF;display:flex;align-items:center;justify-content:center;flex-shrink:0} .card.big{flex-direction:column;gap:12px}"
    else:
        phone_css = ".phone{width:315px;height:646px;position:absolute;left:50%;top:252px}"
        title_css = ".head{position:absolute;top:36px;right:0;left:0;text-align:center} .head img{width:84px;height:84px} h1{font-size:60px} .sub{font-size:26px}"
        cta_css = ".cta{bottom:70px} .cta a{font-size:34px;padding:18px 56px} .dev{bottom:22px;font-size:23px}"
        big_css = ".big{width:560px;padding:32px 30px} .big p{font-size:38px} .big .ic{width:62px;height:62px}"
        col = {"c1": ("right", 300), "c2": ("left", 340), "c3": ("right", 460),
               "c4": ("left", 500), "c5": ("right", 620)}
        ch = []
        for cid, side, top, ic, txt, tin in CARDS:
            s, t = col[cid]
            ch.append(card_html(cid, s, t, ic, txt, tin, w=430))
        cards_html_block = "\n".join(ch)
        big_card = ('<div class="card big" id="coff" style="left:50%;top:58%">'
                    f'<div class="ic">{icon("wifi", "#DC2626", 42)}</div>'
                    '<p style="text-align:center">۱۰۰٪ آفلاین<br><span style="font-size:27px;color:#64748B">بدون نیاز به اینترنت</span></p></div>')
        cards_css = ".card{position:absolute;display:flex;align-items:center;gap:14px;background:#fff;border-radius:24px;padding:18px 22px;box-shadow:0 18px 44px rgba(2,30,24,.35);z-index:10} .card p{font-size:27px;font-weight:800;color:#0B3D36;line-height:1.5} .card .ic{width:54px;height:54px;border-radius:16px;background:#E8F5EF;display:flex;align-items:center;justify-content:center;flex-shrink:0} .card.big{flex-direction:column;gap:10px}"

    cards_anim_css = "\n".join(
        f".card#{cid} {{ {anim('card'+cid)} }}" for cid, side, top, ic, txt, tin in CARDS)
    big_anim = f"#coff {{ {anim('cardOffline')} }}"
    cta_anim = f".cta {{ {anim('ctaPop')} }}"
    screens_anim = (".scr{position:absolute;inset:0;} "
                    f"#scrHome{{ {anim('scrHome')} }} "
                    f"#scrEdit{{ {anim('scrEdit')} }} "
                    f"#scrPrev{{ {anim('scrPrev')} }}")
    logo_anim = f".head img {{ {anim('logoIn')} }}"
    title_anim = f".head h1, .head .sub {{ {anim('titleIn')} }}"
    phone_anim = f".phone {{ {anim('phoneIn')} }} .float {{ {anim('floatY','animation-iteration-count:infinite')} }}"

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
body:not(.playing) * {{ animation-play-state: paused !important }}
.deco {{ position:absolute; border-radius:50%; border:2px solid rgba(255,255,255,.07) }}
.d1 {{ width:560px; height:560px; top:-160px; left:-180px }}
.d2 {{ width:420px; height:420px; bottom:-120px; right:-140px }}
{title_css}
.head {{ z-index:5 }}
.head img {{ border-radius:24px; box-shadow:0 14px 34px rgba(0,0,0,.35); display:inline-block }}
.head h1 {{ color:#fff; font-weight:800; margin-top:10px }}
.head .sub {{ color:rgba(255,255,255,.75); font-weight:500; margin-top:2px }}
{phone_css}
.phone {{ z-index:4 }}
.float {{ width:100%; height:100% }}
.phone-frame {{ position:relative; width:100%; height:100%; background:#0E1412;
  border-radius:52px; padding:12px; box-shadow:0 30px 80px rgba(0,0,0,.5), inset 0 0 0 2px rgba(255,255,255,.14) }}
.screen {{ position:absolute; inset:12px; border-radius:42px; overflow:hidden; background:#F3F7F5 }}
.screen img {{ position:absolute; inset:0; width:100%; height:100%; object-fit:cover; object-position:top }}
.notch {{ position:absolute; top:22px; left:50%; transform:translateX(-50%); width:118px; height:26px;
  background:#0E1412; border-radius:14px; z-index:5 }}
{cards_css}
{big_css}
{cards_anim_css}
{big_anim}
{cta_anim}
{screens_anim}
{logo_anim}
{title_anim}
{phone_anim}
.cta {{ position:absolute; left:50%; transform:translateX(-50%); z-index:20 }}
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
    <img id="scrHome" class="scr" src="img/01-home.png" alt="">
    <img id="scrEdit" class="scr" src="img/03-editor.png" alt="">
    <img id="scrPrev" class="scr" src="img/02-preview.png" alt="">
  </div>
  <div class="notch"></div>
</div></div></div>
{cards_html_block}
{big_card}
<div class="cta"><a href="#" onclick="return false">{icon("dl", "#0B5D50", 40)} همین حالا نصب کن</a></div>
<p class="dev">توسعه‌دهنده: محمدامین محبتی</p>
<script>
document.addEventListener('click', () => document.body.classList.add('playing'));
document.addEventListener('keydown', () => document.body.classList.add('playing'));
</script>
</body>
</html>"""
    return html

os.makedirs("/tmp/promo", exist_ok=True)
open("/tmp/promo/promo916.html", "w", encoding="utf-8").write(page(1080, 1920, "916"))
open("/tmp/promo/promo169.html", "w", encoding="utf-8").write(page(1920, 1080, "169"))
print("promo916.html + promo169.html generated, TOTAL =", TOTAL)
