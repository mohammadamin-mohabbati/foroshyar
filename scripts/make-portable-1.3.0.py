#!/usr/bin/env python3
"""بستن بسته قابل‌حمل فروش‌یار ۱.۳.۰ — راهنمای فارسی + فشرده‌سازی ZIP
خروجی: dist-desktop/ForoshYar-1.3.0-portable-win64.zip (بدون نیاز به نصب)"""

import os
import shutil
import zipfile

PORTABLE_DIR = "/home/z/my-project/dist-desktop/portable/ForoshYar"
OUT_ZIP = "/home/z/my-project/dist-desktop/ForoshYar-1.3.0-portable-win64.zip"
SOURCE_DIR = "/home/z/my-project/dist-desktop/win-unpacked"


def prepare_tree():
    """مونتاژ پوشه قابل‌حمل از win-unpacked آیکون‌دار"""
    if os.path.isdir(PORTABLE_DIR):
        shutil.rmtree(PORTABLE_DIR)
    os.makedirs(PORTABLE_DIR)
    shutil.copytree(SOURCE_DIR, PORTABLE_DIR, dirs_exist_ok=True)
    os.makedirs(os.path.join(PORTABLE_DIR, "Data"), exist_ok=True)
    for junk in ("resources/elevate.exe", "resources/app-update.yml"):
        p = os.path.join(PORTABLE_DIR, junk)
        if os.path.exists(p):
            os.remove(p)
    open(os.path.join(PORTABLE_DIR, "PORTABLE"), "w").close()
    print("portable tree assembled from", SOURCE_DIR)

README = """فروش‌یار ۱.۳.۰ — نسخه قابل‌حمل (بدون نیاز به نصب)
====================================================

راه اندازی
----------
۱) این پوشه را هر جا می‌خواهید کپی کنید — سیستم خودتان، فلش USB یا شبکه.
۲) روی ForoshYar.exe دوبار کلیک کنید. همین! نصب‌کننده، دسترسی مدیر و رجیستری در کار نیست.
۳) اگر ویندوز هنگام اجرا پیام SmartScreen نشان داد: «More info» را بزنید و
   سپس «Run anyway» را انتخاب کنید.

داده‌های شما کجا ذخیره می‌شود؟
------------------------------
همه داده‌ها (فروش‌ها، کالاها، مشتری‌ها، صندوق، پشتیبان‌ها) داخل پوشه «Data»
کنار همین برنامه ذخیره می‌شود — نه در %APPDATA% و نه در رجیستری.
یعنی:
• کل پوشه را به فلش USB منتقل کنید و روی هر کامپیوتری اجرا کنید؛ داده‌ها با شما می‌آیند.
• برای حذف کامل برنامه کافی است همین پوشه را پاک کنید.

انتقال داده از نسخه نصبی یا اندروید
-----------------------------------
داخل برنامه: تنظیمات → پشتیبان‌گیری → «خروجی پشتیبان» را در نسخه قبلی بگیرید و
در همین نسخه با «بازیابی پشتیبان» برگردانید. داده‌های نسخه ۱.۲.۴ و اندروید حفظ می‌شود.

نکته مهم: فایل «PORTABLE» کنار برنامه را حذف نکنید؛ اگر حذف شود برنامه در
حالت نصب‌شده عمل می‌کند و داده‌ها به %APPDATA% می‌رود.

امنیت نسخه
----------
• کاملاً آفلاین — هیچ داده‌ای از دستگاه شما خارج نمی‌شود.
• ابطال سند مالی به‌جای حذف: هیچ فاکتور فروش/خریدی پاک نمی‌شود.
• گزارش فعالیت کاربران غیرقابل حذف است.

مشخصات
------
نسخه: ۱.۳.۰ (ساخت ۱۰۳۰۰) — ویندوز ۱۰/۱۱ ۶۴ بیتی
طراح و توسعه‌دهنده: محمدامین محبتی — mohammadaminmohabbatii@gmail.com
"""


def write_readme():
    """راهنما با BOM تا Notepad ویندوز همیشه درست بخواند"""
    p = os.path.join(PORTABLE_DIR, "README.txt")
    with open(p, "w", encoding="utf-8-sig", newline="\r\n") as f:
        f.write(README)
    print("README.txt written:", os.path.getsize(p), "bytes")


def zip_portable():
    root_name = "ForoshYar"
    base = os.path.dirname(PORTABLE_DIR)
    total = 0
    with zipfile.ZipFile(OUT_ZIP, "w", zipfile.ZIP_DEFLATED, compresslevel=6) as z:
        for dirpath, dirnames, filenames in os.walk(PORTABLE_DIR):
            dirnames.sort()
            for fn in sorted(filenames):
                full = os.path.join(dirpath, fn)
                rel = os.path.relpath(full, base)
                z.write(full, rel)
                total += os.path.getsize(full)
            if not filenames and not dirnames:
                pass  # پوشه خالی Data از طریق walk ثبت نمی‌شود؛ زیرش اضافه می‌کنیم
        # پوشه خالی Data هم داخل زیپ باشد
        data_dir = os.path.join(PORTABLE_DIR, "Data")
        if os.path.isdir(data_dir) and not os.listdir(data_dir):
            z.writestr(f"{root_name}/Data/.keep", "")
    size = os.path.getsize(OUT_ZIP)
    print(f"ZIP written: {OUT_ZIP}")
    print(f"  source : {total/1e6:.1f} MB")
    print(f"  zip    : {size/1e6:.1f} MB")


def verify_zip():
    with zipfile.ZipFile(OUT_ZIP) as z:
        names = z.namelist()
        bad = z.testzip()
        assert bad is None, f"corrupt member: {bad}"
        needed = ["ForoshYar/ForoshYar.exe", "ForoshYar/PORTABLE",
                  "ForoshYar/resources/app.asar", "ForoshYar/README.txt",
                  "ForoshYar/Data/.keep"]
        missing = [n for n in needed if n not in names]
        assert not missing, f"missing: {missing}"
        # درستی asar داخل زیپ
        with z.open("ForoshYar/resources/app.asar") as f:
            head = f.read(16)
        print(f"ZIP OK — {len(names)} files, asar head: {head[:8].hex()}")


if __name__ == "__main__":
    prepare_tree()
    write_readme()
    zip_portable()
    verify_zip()
