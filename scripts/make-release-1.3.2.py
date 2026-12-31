#!/usr/bin/env python3
"""انتشار نسخه ۱.۳.۲ روی هر دو مخزن گیت‌هاب:
- تگ windows-v1.3.2: نصب‌کننده + بسته قابل‌حمل
- تگ v1.3.2: APK + AAB اندروید
توکن فقط از ریموت خوانده و در حافظه استفاده می‌شود — هرگز چاپ نمی‌شود."""

import hashlib
import json
import os
import re
import subprocess
import sys
import urllib.request

DIST = "/home/z/my-project/dist-desktop"
DIST_ANDROID = "/home/z/my-project/dist-android"

RELEASES = [
    {
        "TAG": "windows-v1.3.2",
        "NAME": "فروش‌یار ویندوز ۱.۳.۲ — نصب‌کننده + نسخه قابل‌حمل",
        "ASSETS": [
            (f"{DIST}/ForoshYar-Setup-1.3.2.exe", "ForoshYar-Setup-1.3.2.exe"),
            (f"{DIST}/ForoshYar-1.3.2-portable-win64.zip", "ForoshYar-1.3.2-portable-win64.zip"),
        ],
        "BODY": """## فروش‌یار ویندوز ۱.۳.۲ (ساخت ۱۰۳۰۲)

### اصلاح کلیدی — راست‌چینِ کامل همه‌جا
- علت اصلی چپ‌چین‌ماندن بخش‌هایی از برنامه پیدا و ریشه‌ای حل شد: کامپوننت‌های رابط کاربری (تب‌ها، منوها، دیالوگ‌ها، فهرست‌های بازشو) از این نسخه جهت راست‌به‌چپ را از ریشه برنامه به ارث می‌برند
- محتوای همه صفحاتِ تبی اکنون از سمت راست چیده می‌شود: چک‌ها و اقساط، حسابداری، انبارداری، گزارش‌ها و فاکتورها
- جدول «چک‌ها و اقساط»: ستون «شماره» در سمت راست و «عملیات» در سمت چپ — مطابق خوانش فارسی
- فهرست‌های بازشو (انتخاب واحد پول، تقویم، بازه پشتیبان‌گیری و…) از سمت راست باز و مرتب می‌شوند
- خروجی اکسل همچنان کاملاً متنی با ستون «تغییر (٪)» سبز ‎+۷ / قرمز ‎−۷

### ماندگار از ۱.۳.۱
- «کاربران و دسترسی‌ها» با ۶ نقش و ۱۳ مجوز و گزارش فعالیت
- پشتیبان‌گیری خودکار با بازه دلخواه (دقیقه/ساعت/روز/هفته/ماه) و انتخاب پوشه مقصد روی هارد
- ورود از اکسل/CSV با سه انتخاب برای ردیف تکراری: «رد شو» / «جایگزین فعلی کن» / «تغییر نام بده و ثبت کن (کپی)»
- آیکون اختصاصی فروش‌یار روی exe، نصب‌کننده و شورت‌کات‌ها

### نصب
- `ForoshYar-Setup-1.3.2.exe` را دانلود و اجرا کنید (ویندوز ۱۰/۱۱ — ۶۴ بیتی)؛ نصب سطح کاربر بدون دسترسی مدیر
- یا نسخه قابل‌حمل: زیپ را باز کنید و `ForoshYar.exe` را اجرا کنید — داده‌ها در پوشه «Data» کنار برنامه ذخیره می‌شود (مناسب فلش USB)
- اگر ویندوز پیام SmartScreen نشان داد: «More info» ← «Run anyway»

### نکات
- هر دو فایل پس از آپلود از گیت‌هاب دانلود و هش SHA-256شان تطبیق داده شده است
- داده‌های نسخه‌های قبلی حفظ می‌شود
- طراح و توسعه‌دهنده: محمدامین محبتی — mohammadaminmohabbatii@gmail.com
""",
    },
    {
        "TAG": "v1.3.2",
        "NAME": "فروش‌یار v1.3.2",
        "ASSETS": [
            (f"{DIST_ANDROID}/Froshyar-1.3.2.apk", "Froshyar-1.3.2.apk"),
            (f"{DIST_ANDROID}/Froshyar-1.3.2.aab", "Froshyar-1.3.2.aab"),
        ],
        "BODY": """## فروش‌یار اندروید ۱.۳.۲ (کد نسخه ۱۰۳۰۲)

### اصلاح کلیدی — راست‌چینِ کامل
- جهت راست‌به‌چپ از ریشه به همه کامپوننت‌های رابط کاربری (دیالوگ‌ها، منوها، فهرست‌های بازشو) اعمال شد
- همه صفحات از سمت راست چیده می‌شوند؛ بدون هیچ برچسب متنی جهت

### ماندگار از نسخه‌های قبلی
- فاکتور، کالا و مشتری، انبار، برگشت کالا، آمار قیمت‌ها، تم‌ها و فونت فارسی
- همه داده‌ها فقط روی خود دستگاه — کاملاً آفلاین
""",
    },
]

REPOS = ["mohammadamin-mohabbati/forosh-yar", "mohammadamin-mohabbati/foroshyar"]


def get_token():
    url = subprocess.check_output(
        ["git", "config", "--get", "remote.origin.url"], cwd="/home/z/my-project", text=True
    ).strip()
    m = re.match(r"https://([^:]+):([^@]+)@github\.com/", url)
    if not m:
        print("no token in remote url", file=sys.stderr)
        sys.exit(1)
    return m.group(2)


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


def upload_raw(url, filepath, token):
    with open(filepath, "rb") as f:
        data = f.read()
    digest = hashlib.sha256(data).hexdigest()
    req = urllib.request.Request(
        url,
        method="POST",
        data=data,
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/octet-stream",
            "Content-Length": str(len(data)),
            "User-Agent": "foroshyar-release",
        },
    )
    try:
        with urllib.request.urlopen(req) as r:
            return r.status, json.loads(r.read().decode()), digest
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read().decode() or "{}"), digest


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def download_hash(repo, asset_id, token):
    req = urllib.request.Request(
        f"https://api.github.com/repos/{repo}/releases/assets/{asset_id}",
        headers={
            "Authorization": f"Bearer {token}",
            "Accept": "application/octet-stream",
            "User-Agent": "foroshyar-release",
        },
    )
    opener = urllib.request.build_opener(_NoRedirect)
    try:
        with opener.open(req) as r:
            final_url = r.geturl()
            if final_url.startswith("https://api.github.com"):
                h = hashlib.sha256()
                while True:
                    chunk = r.read(1 << 20)
                    if not chunk:
                        break
                    h.update(chunk)
                return h.hexdigest()
            loc = final_url
    except urllib.error.HTTPError as e:
        if e.code not in (301, 302, 303, 307):
            raise
        loc = e.headers["Location"]
    plain = urllib.request.Request(loc, headers={"User-Agent": "foroshyar-release"})
    h = hashlib.sha256()
    with urllib.request.urlopen(plain) as r:
        while True:
            chunk = r.read(1 << 20)
            if not chunk:
                break
            h.update(chunk)
    return h.hexdigest()


def ensure_release(repo, token, spec):
    code, rel = api("GET", f"/repos/{repo}/releases/tags/{spec['TAG']}", token)
    if code == 200:
        print(f"[{repo}] {spec['TAG']} exists (id={rel['id']}) — reusing")
        return rel
    code, rel = api("POST", f"/repos/{repo}/releases", token,
                    {"tag_name": spec["TAG"], "name": spec["NAME"], "body": spec["BODY"],
                     "draft": False, "prerelease": False})
    if code not in (200, 201):
        print(f"[{repo}] create failed {code}: {rel}", file=sys.stderr)
        sys.exit(1)
    print(f"[{repo}] {spec['TAG']} created (id={rel['id']})")
    return rel


def upload_asset(repo, rel, name, filepath, token):
    assets = rel.get("assets", [])
    have = next((a for a in assets if a["name"] == name), None)
    local_size = os.path.getsize(filepath)
    local = hashlib.sha256(open(filepath, "rb").read()).hexdigest()
    if have and have["size"] == local_size:
        gh = download_hash(repo, have["id"], token)
        if gh == local:
            print(f"[{repo}] {name} already present + sha256 MATCH — skip")
            return
        print(f"[{repo}] {name} present but hash MISMATCH — re-upload")
    if have:
        api("DELETE", f"/repos/{repo}/releases/assets/{have['id']}", token)
    up = rel["upload_url"].split("{")[0]
    code, asset, digest = upload_raw(f"{up}?name={name}", filepath, token)
    if code not in (200, 201):
        print(f"[{repo}] upload failed {code}: {asset}", file=sys.stderr)
        sys.exit(1)
    print(f"[{repo}] uploaded {name} → {asset['size']} bytes")
    gh = download_hash(repo, asset["id"], token)
    print(f"[{repo}] sha256 verified: {'MATCH' if gh == digest else 'MISMATCH!'}")
    if gh != digest:
        sys.exit(1)


def main():
    token = get_token()
    for spec in RELEASES:
        for repo in REPOS:
            rel = ensure_release(repo, token, spec)
            for filepath, name in spec["ASSETS"]:
                upload_asset(repo, rel, name, filepath, token)
            api("PATCH", f"/repos/{repo}/releases/{rel['id']}", token,
                {"body": spec["BODY"], "name": spec["NAME"]})
    print("\nهر دو تگ روی هر دو مخزن منتشر و هش‌ها تأیید شد")


if __name__ == "__main__":
    main()
