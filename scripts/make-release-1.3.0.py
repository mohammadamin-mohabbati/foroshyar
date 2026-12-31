#!/usr/bin/env python3
"""ساخت GitHub Release برای نسخه ویندوز ۱.۳.۰ روی مخزن خصوصی و عمومی + آپلود فایل نصب.
توکن فقط از آدرس ریموت خوانده و در حافظه استفاده می‌شود — هرگز چاپ یا ذخیره نمی‌شود."""

import json
import re
import subprocess
import sys
import urllib.request

EXE = "/home/z/my-project/dist-desktop/ForoshYar-Setup-1.3.0.exe"
TAG = "windows-v1.3.0"
NAME = "فروش‌یار ویندوز ۱.۳.۰ — نصب‌کننده ویندوز"

BODY = """## فروش‌یار نسخه ویندوز ۱.۳.۰ (ساخت ۱۰۳۰۰)

بزرگ‌ترین ارتقای نسخه ویندوز تا امروز — **۶ صفحه جدید و سیستم ابطال سند مالی**:

### تازه‌ها
- **فروش و صندوق (POS)** — فروش سریع حضوری با ورود کد بارکد (بارکدخوان USB/HID)، پرداخت ترکیبی و چاپ رسید
- **چک‌ها و اقساط** — چک دریافتی/پرداختی با وصول/برگشت خودکار در صندوق + برنامه اقساط فروش با پرداخت جزئی
- **کاربران و دسترسی‌ها** — ۶ نقش، ۱۳ مجوز، رمز عددی و گزارش فعالیت غیرقابل حذف
- **مدیریت ماژول‌ها** — ۱۴ ماژول با وابستگی؛ غیرفعال‌سازی اطلاعات را حذف نمی‌کند
- **ابطال سند و سند اصلاحی** — فاکتور فروش/خرید حذف نمی‌شوند؛ ابطال با برگشت انبار و سند معکوس صندوق + ساخت نسخه اصلاحی جانشین
- **تعویض کالا** — در مرجوعی، کالای جایگزین از انبار خارج و فقط مابه‌التفاوت تسویه می‌شود
- **مصرف امتیاز باشگاه** — تبدیل امتیاز مشتری به تخفیف پیش از مالیات، با ارزش قابل تنظیم هر امتیاز
- **برچسب بارکد** — برگه چاپی CODE128 با انتخاب ستون/ردیف و قیمت
- **ورود از فایل** — کالا و مشتری از Excel/CSV با تشخیص ستون، اعتبارسنجی و تشخیص تکراری
- **فارسی/انگلیسی + شمسی/میلادی** — تغییر زبان و تقویم از تنظیمات
- **یادآورها** — سررسید چک، قسط معوق، بدهی گذشته، کمبود موجودی + یادآور پشتیبان‌گیری دوره‌ای

### جزئیات کامل
- گزارش تغییرات: `docs/GOZARESH-TAGHIRAT-1.3.0.md`
- گزارش تست‌ها: `docs/GOZARESH-TEST-1.3.0.md`
- راهنمای کاربر: `docs/RAHNAMA-KARBAR-1.3.0.md`
- راهنمای ارتقا از نسخه‌های قبلی: `docs/RAHNAMA-ERTAGHA-1.3.0.md`

### نصب
فایل `ForoshYar-Setup-1.3.0.exe` را دانلود و اجرا کنید (ویندوز ۱۰/۱۱ — ۶۴ بیتی). نصب در سطح کاربر، بدون نیاز به دسترسی مدیر؛ داده‌های نسخه ۱.۲.۴ و اندروید حفظ می‌شوند.

### نکات
- کاملاً آفلاین — همه داده‌ها فقط روی دستگاه شما
- طراح و توسعه‌دهنده: محمدامین محبتی — mohammadaminmohabbatii@gmail.com
"""


def get_token():
    url = subprocess.check_output(
        ["git", "config", "--get", "remote.origin.url"], cwd="/home/z/my-project", text=True
    ).strip()
    m = re.match(r"https://([^:]+):([^@]+)@github\.com/", url)
    if not m:
        print("no token in remote url", file=sys.stderr)
        sys.exit(1)
    return m.group(1), m.group(2)


def api(method, path, token, payload=None):
    req = urllib.request.Request(
        f"https://api.github.com{path}",
        method=method,
        data=json.dumps(payload).encode() if payload else None,
        headers={
            "Authorization": f"Bearer {token}",
            "Accept": "application/vnd.github+json",
            "Content-Type": "application/json",
            "User-Agent": "foroshyar-release",
        },
    )
    try:
        with urllib.request.urlopen(req) as r:
            return r.status, json.loads(r.read().decode() or "{}")
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read().decode() or "{}")


def upload(url, filename, token, filepath):
    boundary = "FYRELEASEBOUNDARY"
    data = open(filepath, "rb").read()
    body = (
        f"--{boundary}\r\n"
        f'Content-Disposition: form-data; name="file"; filename="{filename}"\r\n'
        f"Content-Type: application/octet-stream\r\n\r\n"
    ).encode() + data + f"\r\n--{boundary}--\r\n".encode()
    req = urllib.request.Request(url, method="POST", data=body, headers={
        "Authorization": f"Bearer {token}",
        "Content-Type": f"multipart/form-data; boundary={boundary}",
        "Content-Length": str(len(body)),
        "User-Agent": "foroshyar-release",
    })
    try:
        with urllib.request.urlopen(req) as r:
            return r.status, json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read().decode() or "{}")


def release_for(owner_repo, token):
    """ساخت یا یافتن Release برای تگ — اگر قبلا ساخته شده از همان استفاده می‌شود"""
    code, rel = api("GET", f"/repos/{owner_repo}/releases/tags/{TAG}", token)
    if code == 200:
        print(f"[{owner_repo}] release exists (id={rel['id']}) — reusing")
        return rel
    code, rel = api(
        "POST",
        f"/repos/{owner_repo}/releases",
        token,
        {"tag_name": TAG, "name": NAME, "body": BODY, "draft": False, "prerelease": False},
    )
    if code not in (200, 201):
        print(f"[{owner_repo}] create failed {code}: {rel}", file=sys.stderr)
        sys.exit(1)
    print(f"[{owner_repo}] release created (id={rel['id']})")
    return rel


def main():
    user, token = get_token()
    repos = ["mohammadamin-mohabbati/foroshyar", "mohammadamin-mohabbati/forosh-yar"]
    for repo in repos:
        rel = release_for(repo, token)
        # آپلود فایل نصب اگر هنوز نیست
        assets = rel.get("assets", [])
        have = next((a for a in assets if a["name"] == "ForoshYar-Setup-1.3.0.exe"), None)
        if have:
            print(f"[{repo}] asset already present ({have['size']} bytes)")
        else:
            up = rel.get("upload_url", "").split("{")[0]
            code, asset = upload(
                f"{up}?name=ForoshYar-Setup-1.3.0.exe",
                "ForoshYar-Setup-1.3.0.exe",
                token,
                EXE,
            )
            if code in (200, 201):
                print(f"[{repo}] asset uploaded → {asset['browser_download_url']} ({asset['size']} bytes)")
            else:
                print(f"[{repo}] upload failed {code}: {asset}", file=sys.stderr)
                sys.exit(1)


if __name__ == "__main__":
    main()
