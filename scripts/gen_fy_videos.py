# -*- coding: utf-8 -*-
"""سازنده صفحات انیمیشن ویدیوی فروش‌یار — معرفی (۶۰ ثانیه) و آموزش (کامل)
خروجی: intro.html و tutorial.html با موتور seek(t) کاملاً deterministic"""
import json, os

OUT = "/tmp/fyvideo"
SHOTS = "/home/z/win-delivery/shots"
FONTS = "/home/z/my-project/public/fonts"
ICON = "/home/z/my-project/public/icon.png"

os.makedirs(OUT, exist_ok=True)

# ---------------- آیکون‌های SVG ----------------
ICONS = {
    "chart": '<path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
    "file": '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M16 13H8"/><path d="M16 17H8"/>',
    "print": '<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
    "box": '<path d="M21 8v13H3V8"/><path d="M1 3h22v5H1z"/><path d="M10 12h4"/>',
    "users": '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    "moon": '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
    "user": '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    "plus": '<path d="M12 5v14"/><path d="M5 12h14"/>',
    "wallet": '<rect x="2" y="6" width="20" height="14" rx="3"/><path d="M2 10h20"/><circle cx="16" cy="15" r="1.4"/>',
    "home": '<path d="M3 21V9l9-6 9 6v12"/><path d="M9 21v-8h6v8"/>',
    "sun": '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="M4.9 4.9l1.4 1.4"/><path d="M17.7 17.7l1.4 1.4"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="M4.9 19.1l1.4-1.4"/><path d="M17.7 6.3l1.4-1.4"/>',
    "dots": '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
    "percent": '<path d="M19 5L5 19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>',
}

# ---------------- معرفی — ۵۹.۵ ثانیه ----------------
INTRO_TOTAL = 59.5
INTRO_SCENES = [
    {"img": "01-dashboard", "t0": 4.6, "t1": 13.2, "cap": "داشبورد مدیریتی — همه اعداد فروشگاه در یک نگاه"},
    {"img": "02-invoices", "t0": 13.2, "t1": 20.8, "cap": "فهرست فاکتورها با وضعیت تسویه و فیلتر تاریخ"},
    {"img": "04-invoice-preview", "t0": 20.8, "t1": 28.6, "cap": "برگه فاکتور رسمی با لوگو، مهر و امضای شما"},
    {"img": "05-print-totals", "t0": 28.6, "t1": 36.2, "cap": "چاپ دقیقاً مثل پیش‌نمایش — جمع‌ها سمت چپ برگه"},
    {"img": "06-editor-filled", "t0": 36.2, "t1": 43.6, "cap": "صدور سند با اقلام، تخفیف و مالیات — محاسبه خودکار"},
    {"img": "09-warehouse", "t0": 43.6, "t1": 50.4, "cap": "انبارداری — کسر و افزودن خودکار موجودی"},
    {"img": "19-accounts-menu", "t0": 50.4, "t1": 56.0, "cap": "تا ۱۰ حساب کاری مستقل برای چند فروشگاه"},
]
INTRO_CARDS = [
    {"t0": 6.2, "t1": 12.6, "side": "right", "slot": 0, "icon": "chart", "text": "فروش این ماه، سود و مطالبات"},
    {"t0": 8.0, "t1": 12.9, "side": "left", "slot": 1, "icon": "sun", "text": "روشن و تاریک، در هر تم"},
    {"t0": 14.6, "t1": 20.2, "side": "right", "slot": 0, "icon": "file", "text": "پرداخت و تسویه از همان‌جا"},
    {"t0": 22.2, "t1": 28.0, "side": "right", "slot": 0, "icon": "print", "text": "لوگو، مهر و امضای اختصاصی"},
    {"t0": 30.0, "t1": 35.6, "side": "left", "slot": 1, "icon": "user", "text": "امتیاز کسب‌شده مشتری روی برگه"},
    {"t0": 37.6, "t1": 43.0, "side": "right", "slot": 0, "icon": "percent", "text": "تخفیف و مالیات خودکار"},
    {"t0": 39.4, "t1": 43.3, "side": "left", "slot": 1, "icon": "plus", "text": "تسویه کامل با یک کلیک"},
    {"t0": 45.0, "t1": 49.8, "side": "right", "slot": 0, "icon": "box", "text": "رسید و حواله انبار"},
    {"t0": 46.8, "t1": 50.1, "side": "left", "slot": 1, "icon": "home", "text": "انتقال و انبارگردانی"},
    {"t0": 51.8, "t1": 55.6, "side": "right", "slot": 0, "icon": "dots", "text": "منوی سه‌نقطه بالای همه صفحات"},
]
INTRO_SPLASH = {"t0": 0.0, "t1": 4.3, "title": "فروش‌یار", "sub": "مدیریت فروش، فاکتور و انبارداری"}
INTRO_OUTRO = {"t0": 56.0, "t1": INTRO_TOTAL, "title": "فروش‌یار — نسخه ویندوز", "sub": "مدیریت فروش، فاکتور و انبارداری"}

# ---------------- آموزش — کامل ----------------
TUT_TOTAL = 444.0
def S(img, t0, t1, chip, cap):
    return {"img": img, "t0": t0, "t1": t1, "chip": chip, "cap": cap}

TUT_SCENES = [
    S("00-onboarding", 9, 24, "گام ۱", "شروع کار: نام و نام کسب‌وکار را وارد کنید — یا با داده نمونه"),
    S("01-dashboard", 24, 42, "گام ۲", "داشبورد: فروش، سود، مطالبات و موجودی صندوق در یک نگاه"),
    S("01-dashboard", 42, 47, "گام ۲", "نمودار روند فروش و پرفروش‌ترین کالاها همین‌جا دیده می‌شود"),
    S("02-invoices", 47, 60, "گام ۳", "فاکتورهای فروش: با فیلتر وضعیت و تاریخ، سند مورد نظر را پیدا کنید"),
    S("03-invoice-actions", 60, 72, "گام ۳", "از منوی عملیات هر فاکتور، «مشاهده و چاپ» را انتخاب کنید"),
    S("04-invoice-preview", 72, 88, "گام ۳", "برگه فاکتور رسمی — با سربرگ فروشگاه و مشخصات طرف حساب"),
    S("05-print-totals", 88, 104, "گام ۳", "دکمه چاپ دقیقاً همان پیش‌نمایش را روی کاغذ A4 چاپ می‌کند"),
    S("06-editor-filled", 104, 128, "گام ۴", "صدور فاکتور: مشتری را انتخاب و اقلام را با جست‌وجو اضافه کنید"),
    S("06-editor-filled", 128, 146, "گام ۴", "تخفیف قلم، تخفیف فاکتور، مالیات و هزینه ارسال — محاسبه خودکار"),
    S("07-editor-payment", 146, 164, "گام ۴", "ثبت پرداخت‌ها؛ صندوق و گردش انبار خودکار به‌روز می‌شود"),
    S("08-products", 164, 186, "گام ۵", "کالاها و خدمات: بهای خرید را ثبت کنید تا سود دقیق محاسبه شود"),
    S("09-warehouse", 186, 208, "گام ۶", "انبار: رسید، حواله، انتقال بین انبارها و انبارگردانی دوره‌ای"),
    S("10-customers", 208, 228, "گام ۷", "مشتریان: آدرس، کدپستی، شبا و سقف اعتبار هر مشتری"),
    S("11-club", 228, 248, "گام ۷", "باشگاه مشتریان: امتیاز بر پایه مبلغ خرید، خودکار محاسبه می‌شود"),
    S("12-purchases", 248, 270, "گام ۸", "فاکتور خرید: رسید انبار و پرداخت‌های صندوق خودکار ثبت می‌شود"),
    S("13-returns", 270, 290, "گام ۹", "مرجوعی: با درصد خسارت؛ کالا به انبار برمی‌گردد و وجه عودت می‌شود"),
    S("14-accounting", 290, 310, "گام ۱۰", "حسابداری صندوق: حساب‌های بانکی و تراکنش‌های همه اسناد"),
    S("15-reports", 310, 332, "گام ۱۱", "گزارش‌ها: روند فروش و سود واقعی بر پایه بهای خریدِ لحظه فروش"),
    S("16-settings", 332, 352, "گام ۱۲", "تنظیمات: پروفایل فروشگاه، لوگو، مهر، امضا و تم رنگی"),
    S("17-about", 352, 370, "گام ۱۲", "پشتیبان‌گیری دوره‌ای و خروجی اکسل را از همین بخش انجام دهید"),
    S("19-accounts-menu", 370, 392, "گام ۱۳", "حساب‌های کاری: منوی سه‌نقطه بالای صفحات → افزودن حساب"),
    S("20-add-account", 392, 412, "گام ۱۳", "حساب تازه خالی ساخته می‌شود؛ تا ۱۰ حساب با داده‌های جداگانه"),
    S("18-dark-dashboard", 412, 430, "گام ۱۳", "حالت شب هر تم، برای کار در محیط کم‌نور"),
]
TUT_SPLASH = {"t0": 0.0, "t1": 8.6, "title": "آموزش کامل فروش‌یار", "sub": "نسخه ویندوز — همه بخش‌ها قدم به قدم"}
TUT_OUTRO = {"t0": 430.0, "t1": TUT_TOTAL, "title": "فروش‌یار", "sub": "مدیریت فروش، فاکتور و انبارداری"}

# ---------------- قالب HTML ----------------
TEMPLATE = """<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
<meta charset="UTF-8">
<style>
  @font-face { font-family: 'Vazirmatn'; src: url('file://__FONTS__/Vazirmatn-Regular.woff2') format('woff2'); font-weight: 400; }
  @font-face { font-family: 'Vazirmatn'; src: url('file://__FONTS__/Vazirmatn-Medium.woff2') format('woff2'); font-weight: 500; }
  @font-face { font-family: 'Vazirmatn'; src: url('file://__FONTS__/Vazirmatn-SemiBold.woff2') format('woff2'); font-weight: 600; }
  @font-face { font-family: 'Vazirmatn'; src: url('file://__FONTS__/Vazirmatn-Bold.woff2') format('woff2'); font-weight: 700; }
  @font-face { font-family: 'Vazirmatn'; src: url('file://__FONTS__/Vazirmatn-ExtraBold.woff2') format('woff2'); font-weight: 800; }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body { width: __W__px; height: __H__px; overflow: hidden; }
  body {
    font-family: 'Vazirmatn', sans-serif;
    background:
      radial-gradient(1200px 700px at 70% -10%, rgba(15,138,107,0.16), transparent 60%),
      radial-gradient(900px 600px at 15% 110%, rgba(15,138,107,0.10), transparent 60%),
      linear-gradient(160deg, #0c1210 0%, #0a0f0e 55%, #0b1310 100%);
    color: #eef4f1;
    position: relative;
  }
  .grid-bg {
    position: absolute; inset: 0;
    background-image:
      linear-gradient(rgba(255,255,255,0.028) 1px, transparent 1px),
      linear-gradient(90deg, rgba(255,255,255,0.028) 1px, transparent 1px);
    background-size: 64px 64px;
    mask-image: radial-gradient(1200px 800px at 50% 40%, rgba(0,0,0,0.9), transparent 75%);
  }

  /* ---------------- مانیتور ---------------- */
  .monitor {
    position: absolute;
    top: __MTOP__px;
    left: 50%;
    transform: translateX(-50%);
    opacity: 0;
  }
  .bezel {
    width: __MW__px; height: __MH__px;
    background: linear-gradient(180deg, #23282a 0%, #16191b 55%, #101315 100%);
    border-radius: 22px;
    padding: 13px;
    border: 1px solid rgba(255,255,255,0.09);
    box-shadow:
      0 40px 90px rgba(0,0,0,0.55),
      0 12px 28px rgba(0,0,0,0.45),
      inset 0 1px 0 rgba(255,255,255,0.10);
    position: relative;
  }
  .cam { position: absolute; top: 5px; left: 50%; transform: translateX(-50%); width: 5px; height: 5px; border-radius: 50%; background: #2c3336; }
  .screen {
    width: 100%; height: 100%;
    border-radius: 11px;
    overflow: hidden;
    background: #101312;
    position: relative;
    border: 1px solid rgba(0,0,0,0.6);
  }
  .scene { position: absolute; inset: 0; opacity: 0; }
  .scene img { position: absolute; top: 50%; left: 50%; width: __IMGW__px; height: auto; transform: translate(-50%, -50%) scale(1.0); }
  .chin {
    height: 26px; display: flex; align-items: center; justify-content: center;
  }
  .chin span { font-size: 10.5px; font-weight: 700; color: #5a6467; letter-spacing: 1px; }
  .neck {
    width: 96px; height: 40px; margin: 0 auto;
    background: linear-gradient(180deg, #1d2224, #141819);
    border-radius: 0 0 14px 14px;
    box-shadow: inset 0 2px 3px rgba(255,255,255,0.05);
  }
  .base {
    width: 320px; height: 15px; margin: 0 auto;
    background: linear-gradient(180deg, #262c2e, #171b1d);
    border-radius: 50%/ 40% 40% 60% 60%;
    box-shadow: 0 6px 14px rgba(0,0,0,0.5);
  }
  .floor {
    position: absolute; top: __MTOP__px;
    left: 50%; transform: translateX(-50%);
    width: 1400px; height: 90px; margin-top: __FLOOR__px;
    background: radial-gradient(ellipse at center, rgba(0,0,0,0.55) 0%, transparent 65%);
    opacity: 0;
  }

  /* ---------------- کارت‌های شناور ---------------- */
  .card {
    position: absolute;
    width: 292px;
    display: flex; align-items: center; gap: 12px;
    padding: 13px 16px;
    background: rgba(16, 24, 21, 0.86);
    border: 1px solid rgba(255,255,255,0.10);
    border-radius: 16px;
    backdrop-filter: blur(6px);
    opacity: 0;
    box-shadow: 0 14px 34px rgba(0,0,0,0.4);
  }
  .card .ic {
    width: 40px; height: 40px; flex-shrink: 0;
    display: flex; align-items: center; justify-content: center;
    background: linear-gradient(160deg, rgba(15,138,107,0.30), rgba(15,138,107,0.12));
    border: 1px solid rgba(15,138,107,0.4);
    border-radius: 12px;
  }
  .card .ic svg { width: 20px; height: 20px; stroke: #4cc9a5; fill: none; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
  .card p { font-size: 16.5px; font-weight: 700; color: #dfeae4; line-height: 1.6; }

  /* ---------------- نوار زیرنویس ---------------- */
  .strip {
    position: absolute; bottom: 26px; left: 50%;
    transform: translateX(-50%);
    max-width: 1560px;
    display: flex; align-items: center; gap: 14px;
    padding: 15px 26px;
    background: rgba(9, 14, 12, 0.78);
    border: 1px solid rgba(255,255,255,0.09);
    border-radius: 18px;
    backdrop-filter: blur(8px);
    opacity: 0;
  }
  .chip {
    flex-shrink: 0;
    display: none; align-items: center;
    padding: 7px 16px;
    background: linear-gradient(160deg, #12876b, #0b5d50);
    border-radius: 12px;
    font-size: 15px; font-weight: 800; color: #f0fbf7;
    white-space: nowrap;
    box-shadow: 0 6px 16px rgba(11,93,80,0.45);
  }
  .cap { font-size: 24px; font-weight: 700; color: #f2f7f4; white-space: nowrap; direction: rtl; opacity: 0; }

  /* ---------------- اسپلش و پایان ---------------- */
  .overlay {
    position: absolute; inset: 0;
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    gap: 22px; opacity: 0;
  }
  .overlay .mark { width: 108px; height: 108px; border-radius: 26px; box-shadow: 0 26px 60px rgba(0,0,0,0.55), 0 0 0 1px rgba(255,255,255,0.08); }
  .overlay h1 { font-size: 78px; font-weight: 800; color: #f4faf7; }
  .overlay h1 small { font-size: 34px; font-weight: 700; color: #9fd9c6; margin-right: 14px; }
  .overlay p { font-size: 25px; font-weight: 600; color: #a8b8b0; }
  .splash { background: transparent; }
  .outro { background: rgba(6, 10, 9, 0.86); }

  .progress {
    position: absolute; bottom: 0; right: 0;
    height: 4px; width: 0%;
    background: linear-gradient(270deg, #17a082, #0b5d50);
    border-radius: 4px 0 0 4px;
  }
  .brandtag {
    position: absolute; top: 26px; left: 34px;
    display: flex; align-items: center; gap: 10px;
    opacity: 0;
  }
  .brandtag img { width: 34px; height: 34px; border-radius: 9px; }
  .brandtag span { font-size: 16px; font-weight: 800; color: #cfe0d8; }
</style>
</head>
<body>
  <div class="grid-bg"></div>

  <div class="brandtag" id="brandtag">
    <img src="file://__ICON__" alt="">
    <span>فروش‌یار</span>
  </div>

  <div class="floor" id="floor"></div>

  <div class="monitor" id="monitor">
    <div class="bezel">
      <div class="cam"></div>
      <div class="screen" id="screen">__SCENES_HTML__</div>
      <div class="chin"><span>FOROSH-YAR</span></div>
    </div>
    <div class="neck"></div>
    <div class="base"></div>
  </div>

  <div class="card" id="c0"><span class="ic"></span><p></p></div>
  <div class="card" id="c1"><span class="ic"></span><p></p></div>
  <div class="card" id="c2"><span class="ic"></span><p></p></div>

  <div class="strip">
    <span class="chip" id="chip"></span>
    <span class="cap" id="cap"></span>
  </div>

  <div class="overlay splash" id="splash">
    <img class="mark" src="file://__ICON__" alt="">
    <h1>__SPT__</h1>
    <p>__SPS__</p>
  </div>

  <div class="overlay outro" id="outro">
    <img class="mark" src="file://__ICON__" alt="">
    <h1>__OUT__</h1>
    <p>__OUS__</p>
  </div>

  <div class="progress" id="progress"></div>

<script>
  const ICONS = __ICONS__;
  const SCENES = __SCENES_JSON__;
  const CARDS = __CARDS__;
  const SPLASH = __SPLASH__;
  const OUTRO = __OUTRO__;
  const TOTAL = __TOTAL__;
  const HAS_CARDS = __HAS_CARDS__;
  const IMG_BASE = "file://__SHOTS__/";

  const el = (id) => document.getElementById(id);
  const monitorEl = el("monitor"), floorEl = el("floor");
  const capEl = el("cap"), chipEl = el("chip");
  const stripEl = document.querySelector(".strip");
  const progressEl = el("progress");
  const splashEl = el("splash"), outroEl = el("outro");
  const brandEl = el("brandtag");
  const cardEls = [el("c0"), el("c1"), el("c2")];

  const sceneEls = SCENES.map((s, i) => {
    const d = document.createElement("div");
    d.className = "scene";
    const img = document.createElement("img");
    img.src = IMG_BASE + s.img + ".png";
    d.appendChild(img);
    el("screen").appendChild(d);
    return d;
  });

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const ease = (x) => 1 - Math.pow(1 - x, 3);
  const win = (t, t0, t1, fin, fout) => {
    const a = clamp((t - t0) / fin, 0, 1);
    const b = t >= t1 - fout ? clamp((t1 - t) / fout, 0, 1) : 1;
    return ease(Math.min(a, b));
  };

  const currentCap = { idx: -1 };

  function seek(t) {
    /* مانیتور: ورود در ابتدای صحنه اول */
    const firstT0 = SCENES.length ? SCENES[0].t0 : 0;
    const mon = clamp((t - (firstT0 - 0.8)) / 1.1, 0, 1);
    const monE = ease(mon);
    monitorEl.style.opacity = monE;
    monitorEl.style.transform = `translateX(-50%) translateY(${(1 - monE) * 26}px) scale(${0.985 + monE * 0.015})`;
    floorEl.style.opacity = monE * 0.9;
    brandEl.style.opacity = t < SPLASH.t1 ? 0 : 1;

    /* صحنه‌ها — کراس‌فید + کن‌برنز */
    SCENES.forEach((s, i) => {
      const o = win(t, s.t0, s.t1, 0.55, 0.55);
      const elx = sceneEls[i];
      elx.style.opacity = o;
      elx.style.zIndex = String(i + 1);
      const dur = Math.max(0.001, s.t1 - s.t0);
      const p = clamp((t - s.t0) / dur, 0, 1);
      const dir = i % 2 === 0 ? 1 : -1;
      const scale = dir > 0 ? 1.015 + p * 0.05 : 1.065 - p * 0.05;
      const panX = dir * (p - 0.5) * 14;
      const panY = (p - 0.5) * 8 * -dir;
      const img = elx.firstElementChild;
      img.style.transform = `translate(-50%, -50%) scale(${scale.toFixed(4)}) translate(${panX.toFixed(2)}px, ${panY.toFixed(2)}px)`;
    });

    /* زیرنویس */
    let active = -1;
    for (let i = 0; i < SCENES.length; i++) {
      if (t >= SCENES[i].t0 && t < SCENES[i].t1) { active = i; break; }
    }
    if (active >= 0) {
      if (currentCap.idx !== active) {
        capEl.textContent = SCENES[active].cap;
        if (SCENES[active].chip) {
          chipEl.textContent = SCENES[active].chip;
          chipEl.style.display = "flex";
        } else {
          chipEl.style.display = "none";
        }
        currentCap.idx = active;
      }
      const fade = win(t, SCENES[active].t0, SCENES[active].t1, 0.45, 0.4);
      capEl.style.opacity = fade;
      chipEl.style.opacity = fade;
      stripEl.style.opacity = 1;
    } else {
      capEl.style.opacity = 0;
      chipEl.style.opacity = 0;
      stripEl.style.opacity = 0;
      currentCap.idx = -1;
    }

    /* کارت‌ها — تخصیص پویای جایگاه به کارت‌های هم‌زمان */
    if (HAS_CARDS) {
      const visible = CARDS
        .map((c) => ({ c, o: win(t, c.t0, c.t1, 0.5, 0.45) }))
        .filter((x) => x.o > 0)
        .slice(0, 3);
      cardEls.forEach((cel) => { cel.style.opacity = 0; });
      visible.forEach((x, slot) => {
        const c = x.c;
        const cel = cardEls[slot];
        cel.style.opacity = x.o;
        const sIn = (t - c.t0) < 0.5 ? (1 - ease(clamp((t - c.t0) / 0.5, 0, 1))) : 0;
        const sOut = t >= c.t1 - 0.45 ? -ease(clamp((t - (c.t1 - 0.45)) / 0.45, 0, 1)) : 0;
        const dy = (sIn * 22) + (sOut * 22);
        if (c.side === "right") {
          cel.style.right = "26px";
          cel.style.left = "auto";
        } else {
          cel.style.left = "26px";
          cel.style.right = "auto";
        }
        cel.style.top = (170 + slot * 118) + "px";
        cel.style.transform = `translateY(${dy.toFixed(1)}px)`;
        const icWrap = cel.querySelector(".ic");
        if (!icWrap.querySelector("svg")) {
          icWrap.innerHTML = `<svg viewBox="0 0 24 24">${ICONS[c.icon]}</svg>`;
        } else {
          icWrap.innerHTML = `<svg viewBox="0 0 24 24">${ICONS[c.icon]}</svg>`;
        }
        const p = cel.querySelector("p");
        if (p.textContent !== c.text) p.textContent = c.text;
      });
    }

    /* اسپلش و پایان */
    splashEl.style.opacity = win(t, SPLASH.t0, SPLASH.t1, 0.6, 0.55);
    if (splashEl.style.opacity > 0) {
      const p = clamp((t - SPLASH.t0) / 1.2, 0, 1);
      const dy = (1 - ease(p)) * 20;
      splashEl.style.transform = `translateY(${dy}px)`;
    }
    outroEl.style.opacity = win(t, OUTRO.t0, OUTRO.t1, 0.7, 0.4);
    const pp = clamp(t / TOTAL, 0, 1);
    progressEl.style.width = (pp * 100).toFixed(3) + "%";
  }

  window.seek = seek;
  seek(0);
</script>
</body>
</html>"""

def build(name, total, scenes, cards, splash, outro, has_cards, w=1920, h=1080):
    scenes_js = json.dumps(
        [{"img": s["img"], "t0": s["t0"], "t1": s["t1"],
          "cap": s["cap"], "chip": s.get("chip")} for s in scenes],
        ensure_ascii=False)
    cards_js = json.dumps(cards, ensure_ascii=False)
    scenes_html = ""
    html = (
        TEMPLATE
        .replace("__FONTS__", FONTS)
        .replace("__ICON__", ICON)
        .replace("__SHOTS__", SHOTS)
        .replace("__W__", str(w))
        .replace("__H__", str(h))
        .replace("__MTOP__", "78")
        .replace("__FLOOR__", "795")
        .replace("__MW__", "1272")
        .replace("__MH__", "766")
        .replace("__IMGW__", "1246")
        .replace("__SCENES_HTML__", scenes_html)
        .replace("__SCENES_JSON__", scenes_js)
        .replace("__CARDS__", cards_js)
        .replace("__ICONS__", json.dumps(ICONS))
        .replace("__SPLASH__", json.dumps(splash, ensure_ascii=False))
        .replace("__OUTRO__", json.dumps(outro, ensure_ascii=False))
        .replace("__SPT__", splash["title"])
        .replace("__SPS__", splash["sub"])
        .replace("__OUT__", outro["title"])
        .replace("__OUS__", outro["sub"])
        .replace("__TOTAL__", str(total))
        .replace("__HAS_CARDS__", "true" if has_cards else "false")
    )
    path = os.path.join(OUT, name)
    with open(path, "w", encoding="utf-8") as f:
        f.write(html)
    print("built:", path, flush=True)

if __name__ == "__main__":
    build("intro.html", INTRO_TOTAL, INTRO_SCENES, INTRO_CARDS, INTRO_SPLASH, INTRO_OUTRO, True)
    build("tutorial.html", TUT_TOTAL, TUT_SCENES, [], TUT_SPLASH, TUT_OUTRO, False)
