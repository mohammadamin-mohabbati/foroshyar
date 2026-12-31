#!/bin/bash
# خط تولید کامل فروش‌یار ویندوز ۱.۳.۲ — یکجا (نصب، ساخت، بسته‌بندی، نصب‌کننده، قابل‌حمل)
set -e
cd /home/z/my-project

echo "=== 1) پاکسازی فایل‌های حجیم بی‌مصرف ==="
rm -rf /tmp/fy131 /tmp/7z.tar.xz
rm -f public/download/.ForoshYar.exe.* public/download/ForoshYar-Windows-x64-v1.0.0.zip public/download/ForoshYar.exe
rm -f dist-desktop/app-new.asar dist-desktop/ForoshYar-Setup-1.3.2.exe
rm -f dist-desktop/win-unpacked/resources/app.asar dist-desktop/staging/app/resources/app.asar
rm -f dist-desktop/ForoshYar-1.2.4-portable.zip dist-desktop/ForoshYar-1.3.0-win.zip dist-desktop/ForoshYar-Setup-1.2.4.exe dist-desktop/ForoshYar-Setup-1.3.0.exe
rm -rf dist-desktop/asar-src dist-desktop/portable
df -h / | tail -1

echo "=== 2) نصب وابستگی‌ها ==="
[ -d node_modules/.bin ] || bun install --frozen-lockfile 2>&1 | tail -1

echo "=== 3) ساخت خروجی استاتیک ویندوز ==="
bun run build:win > /tmp/build-win.log 2>&1
grep -E "Compiled successfully|Route" /tmp/build-win.log | head -2
du -sh out

echo "=== 4) بستن asar ==="
node_modules/.bin/asar list out | wc -l
python3 scripts/build-desktop-1.3.2.py 2>&1 | tail -18

echo "=== 5) نتایج ==="
ls -la dist-desktop/ForoshYar-Setup-1.3.2.exe dist-desktop/ForoshYar-1.3.2-portable-win64.zip
df -h / | tail -1
