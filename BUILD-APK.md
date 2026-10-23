# راهنمای ساخت APK فروش‌یار برای انتشار در کافه‌بازار و مایکت

> **خبر خوب:** دیگر نیازی به ساخت دستی نیست! با هر push به شاخه `main`،
> گیت‌هاب به‌صورت خودکار APK و AAB **امضاشده** می‌سازد و در بخش
> **Releases** ریپو منتشر می‌کند.
> مسیر دانلود: صفحه ریپو ← بخش **Releases** ← فایل `Froshyar-x.x.x.apk`

## ساخت خودکار (روش پیشنهادی)

1. هر تغییری می‌دهید و به `main` push می‌کنید.
2. اکشن **«ساخت APK فروش‌یار»** اجرا می‌شود (تب Actions).
3. بعد از چند دقیقه، نسخه جدید در **Releases** با این فایل‌ها ثبت می‌شود:
   - `Froshyar-{نسخه}.apk` — نصب مستقیم روی گوشی
   - `Froshyar-{نسخه}.aab` — برای آپلود در کافه‌بازار / مایکت
4. `versionCode` به‌طور خودکار با هر بیلد افزایش می‌یابد (شماره اجرای اکشن).
5. نسخه از `package.json` خوانده می‌شود؛ برای نسخه جدید فقط همان را تغییر دهید (مثلاً `1.1.0`).

## امضای برنامه

- کلید امضا: `android/keystore/froshyar-release.jks`
- مشخصات: `android/key.properties`
- ⚠️ **مهم:** ریپو را **Private** نگه دارید و این کلید را از دست ندهید —
  برای هر به‌روزرسانیِ منتشرشده در بازارها باید با همین کلید امضا شود.
  (پشتیبان‌گیری از این فایل فراموش نشود)

## ساخت دستی (روی سیستم خودتان)

پیش‌نیازها: Node.js 20+، JDK 21، Android SDK

```bash
npm install
npm run apk     # خروجی: android/app/build/outputs/apk/release/app-release.apk
npm run aab     # خروجی: android/app/build/outputs/bundle/release/app-release.aab
```

## نکات فنی

- وب اپ با `output: "export"` به‌صورت **استاتیک کامل** بیلد می‌شود (پوشه `out/`)
- Capacitor همان پوشه را داخل WebView بارگذاری می‌کند (`androidScheme: https`)
- کل داده‌ها در localStorage گوشی ذخیره می‌شود؛ **هیچ اینترنت و سروری لازم نیست**
- `appId`: `ir.mohabbati.froshyar` — نام نمایشی: «فروش‌یار»
- آیکون‌ها و اسپلش از `assets/` با `npx capacitor-assets generate --android` ساخته می‌شوند
  (اسکریپت تولید: `npm run icons`)
