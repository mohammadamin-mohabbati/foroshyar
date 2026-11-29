/* تولید همه آیکون‌ها و اسپلش‌ها از لوگوی اصلی فروش‌یار — با sharp
   نسخه ۲: آیکون جدید (ماشین‌حساب + فاکتور + سکه) با حذف خودکار
   حاشیه مشکی/شفاف دور تصویر تا در قاب‌های مربعی و گرد اندروید تمیز دیده شود */
import sharp from "sharp";
import { mkdirSync } from "fs";

const SRC = "/home/z/my-project/upload/pasted_image_1795969706371.png";
const CLEAN = "/tmp/froshyar-icon-src.png"; // نسخه برش‌خورده بدون حاشیه
const PUB = "/home/z/my-project/public";
const ASSETS = "/home/z/my-project/assets";
const APP = "/home/z/my-project/src/app";

mkdirSync(ASSETS, { recursive: true });

/* ---------- مرحله ۱: حذف گوشه‌های مشکی دور آیکون اسکوِرکل ----------
   آیکون یک مربع گردگوشه است که لبه‌هایش تا وسط هر ضلع می‌رسند و فقط
   بیرونِ کمانِ چهار گوشه مشکی است. شعاع گوشه از سطر/ستون لبه تشخیص
   داده می‌شود و یک مربع مرکزی به اندازه‌ی کافی برش می‌خورد تا هیچ
   پیکسل مشکی باقی نماند (خروجی: تمام‌سبز، بدون حاشیه). */
{
  const { data, info } = await sharp(SRC)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width: W, height: H, channels: CH } = info;
  const maxCh = (x, y) => {
    const i = (y * W + x) * CH;
    return Math.max(data[i], data[i + 1], data[i + 2]);
  };
  // شعاع گوشه = فاصله‌ی گوشه تا محل رسیدن کمان به لبه (روی سطر/ستون ۰)
  let radius = 0;
  for (let x = 0; x < Math.floor(W / 2); x++) {
    if (maxCh(x, 0) > 26) { radius = Math.max(radius, x); break; }
  }
  for (let y = 0; y < Math.floor(H / 2); y++) {
    if (maxCh(0, y) > 26) { radius = Math.max(radius, y); break; }
  }
  // کوچک‌ترین برش مرکزی که گوشه‌اش داخل کمان باشد: d ≥ r×(1−1/√2)
  let d = Math.max(2, Math.ceil(radius * (1 - 1 / Math.SQRT2)) + 4);

  // برش با اعتبارسنجی: گوشه‌های خروجی باید واقعاً سبز باشند
  const cornerOk = (left, top, w, h) =>
    maxCh(left + 2, top + 2) > 26 &&
    maxCh(left + w - 3, top + 2) > 26 &&
    maxCh(left + 2, top + h - 3) > 26 &&
    maxCh(left + w - 3, top + h - 3) > 26;

  let left = d, top = d, w = W - 2 * d, h = H - 2 * d;
  for (let tries = 0; tries < 12 && !cornerOk(left, top, w, h); tries++) {
    d += 8;
    left = d; top = d; w = W - 2 * d; h = H - 2 * d;
  }
  await sharp(SRC).extract({ left, top, width: w, height: h }).png().toFile(CLEAN);
  console.log(`شعاع گوشه: ${radius}px — برش حاشیه: ${W}x${H} → ${w}x${h} (حاشیه ${d}px)`);
}

const logo = sharp(CLEAN);

// رنگ پس‌زمینه لوگو (پیکسل گوشه تصویر برش‌خورده) برای آیکون ماسک‌شونده
const { data, info } = await logo
  .clone()
  .extract({ left: 6, top: 6, width: 1, height: 1 })
  .raw()
  .toBuffer({ resolveWithObject: true });
const bg = `rgb(${data[0]},${data[1]},${data[2]})`;
console.log("logo background:", bg, "size:", info.width + "x" + info.height);

// ---------- آیکون‌های PWA و وب ----------
async function square(size, out) {
  await sharp(CLEAN).resize(size, size, { fit: "cover" }).png().toFile(out);
}
await square(1024, `${ASSETS}/icon.png`); // منبع @capacitor/assets
await square(512, `${PUB}/icon-512.png`);
await square(512, `${PUB}/icon.png`);
await square(192, `${PUB}/icon-192.png`);
await square(180, `${PUB}/apple-touch-icon.png`);

// favicon در اپ روتر
await square(64, `${APP}/favicon.png`);

// ---------- ماسک‌شونده (سیستم‌عامل دایره برش می‌زند) ----------
const m = 512;
const inner = 384; // لوگو با حاشیه امن
const pad = Math.round((m - inner) / 2);
await sharp({
  create: { width: m, height: m, channels: 4, background: bg },
})
  .composite([
    {
      input: await sharp(CLEAN).resize(inner, inner).png().toBuffer(),
      left: pad,
      top: pad,
    },
  ])
  .png()
  .toFile(`${PUB}/icon-maskable-512.png`);

// ---------- پیش‌زمینه/پس‌زمینه آیکون اندروید ----------
await sharp({
  create: { width: 1024, height: 1024, channels: 4, background: bg },
})
  .png()
  .toFile(`${ASSETS}/icon-background.png`);
const fg = 640; // محدوده امن آیکون اندروید
const fgPad = Math.round((1024 - fg) / 2);
await sharp({
  create: { width: 1024, height: 1024, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
})
  .composite([
    {
      input: await sharp(CLEAN).resize(fg, fg).png().toBuffer(),
      left: fgPad,
      top: fgPad,
    },
  ])
  .png()
  .toFile(`${ASSETS}/icon-foreground.png`);

// ---------- اسپلش اندروید (سبز عمیق + لوگو وسط) ----------
const SP = 2732;
const sl = 760;
const slPad = Math.round((SP - sl) / 2);
for (const name of ["splash.png", "splash-dark.png"]) {
  await sharp({
    create: { width: SP, height: SP, channels: 4, background: "#0B5D50" },
  })
    .composite([
      {
        input: await sharp(CLEAN).resize(sl, sl).png().toBuffer(),
        left: slPad,
        top: slPad,
      },
    ])
    .png()
    .toFile(`${ASSETS}/${name}`);
}

console.log("✓ همه آیکون‌ها ساخته شدند");
