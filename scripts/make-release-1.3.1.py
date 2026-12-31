#!/usr/bin/env python3
"""انتشار نسخه ۱.۳.۱ روی هر دو مخزن گیت‌هاب — ساخت Release تگ windows-v1.3.1
و آپلود نصب‌کننده + بسته قابل‌حمل با آپلود خام استاندارد، سپس دانلود و تطبیق هش.
توکن فقط از آدرس ریموت خوانده و در حافظه استفاده می‌شود — هرگز چاپ یا ذخیره نمی‌شود."""

import hashlib
import json
import os
import re
import subprocess
import sys
import urllib.request

DIST = "/home/z/my-project/dist-desktop"
SETUP = f"{DIST}/ForoshYar-Setup-1.3.1.exe"
PORTABLE = f"{DIST}/ForoshYar-1.3.1-portable-win64.zip"
TAG = "windows-v1.3.1"
REPOS = ["mohammadamin-mohabbati/forosh-yar", "mohammadamin-mohabbati/foroshyar"]

NAME = "فروش‌یار ویندوز ۱.۳.۱ — نصب‌کننده + نسخه قابل‌حمل"

BODY = """## فروش‌یار ویندوز ۱.۳.۱ (ساخت ۱۰۳۰۱)

تکمیل‌کننده نسخه ۱.۳.۰ — همه ایرادهای گزارش‌شده پس از اجرای واقعی اصلاح شد:

### برگشت «کاربران و دسترسی‌ها»
- صفحه کاربران و دسترسی‌ها با تمام امکانات در منوی «سیستم» برگشت — ۶ نقش، ۱۳ مجوز، رمز عددی و گزارش فعالیت غیرقابل حذف

### نصب‌کننده و آیکون
- نصب‌کننده بازسازی شد؛ آپلود استاندارد گیت‌هاب + تطبیق هش SHA-256 پس از انتشار
- آیکون اختصاصی فروش‌یار روی exe برنامه، نصب‌کننده و شورت‌کات‌ها (۶ تصویر ۱۶ تا ۲۵۶ پیکسل)

### خروجی اکسل
- فرمت همه سلول‌ها در همه شیت‌ها **Text**؛ اعداد به‌صورت متن فارسی با جداکننده هزارگان
- ستون «تغییر (٪)»: افزایش با ‎+۷ **سبز** و کاهش با ‎−۷ **قرمز**؛ عدد سمت راست، علامت سمت چپ

### پشتیبان‌گیری خودکار
- بازه دلخواه: خاموش، هر ۱۵/۳۰ دقیقه، ساعتی، هر ۲/۶ ساعت، روزی، هفتگی، ماهی
- انتخاب پوشه مقصد روی هارد؛ نمایش زمان آخرین پشتیبان خودکار

### ورود از فایل (اکسل/CSV)
- مدیریت ردیف‌های تکراری با سه انتخاب: «رد شو» / «جایگزین فعلی کن» / «تغییر نام بده و ثبت کن» (پسوند «(کپی)»)
- نمایش دلیل تکراری‌بودن هر ردیف

### ظاهر
- کل برنامه کامل راست‌چین؛ تداخل دکمه با آیکون جستجو برطرف شد
- کارت مجوزهای متن‌باز از درباره‌ما حذف شد؛ درباره‌ما غیرقابل غیرفعال‌سازی است

### نصب
- `ForoshYar-Setup-1.3.1.exe` را دانلود و اجرا کنید (ویندوز ۱۰/۱۱ — ۶۴ بیتی)؛ نصب سطح کاربر بدون دسترسی مدیر
- یا نسخه قابل‌حمل: زیپ را باز کنید و `ForoshYar.exe` را اجرا کنید — داده‌ها در پوشه «Data» کنار برنامه ذخیره می‌شود (مناسب فلش USB)
- اگر ویندوز پیام SmartScreen نشان داد: «More info» ← «Run anyway»

### نکات
- هر دو فایل پس از آپلود از گیت‌هاب دانلود و هششان با نسخه اصلی تطبیق داده شده است
- داده‌های نسخه‌های قبلی و اندروید حفظ می‌شود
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
    """آپلود خام — بدنه دقیقا محتوای فایل است؛ هیچ پاکتی دور فایل نمی‌گذاریم"""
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


def download_hash(repo, asset_id, token):
    """دانلود asset با API گیت‌هاب (Accept: octet-stream) — برای مخزن خصوصی هم کار می‌کند"""
    req = urllib.request.Request(
        f"https://api.github.com/repos/{repo}/releases/assets/{asset_id}",
        headers={
            "Authorization": f"Bearer {token}",
            "Accept": "application/octet-stream",
            "User-Agent": "foroshyar-release",
        },
    )
    opener = urllib.request.build_opener(_NoRedirect)

    class _Ctx:
        pass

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
    # ریدایرکت به S3 — بدون هدر Authorization
    plain = urllib.request.Request(loc, headers={"User-Agent": "foroshyar-release"})
    h = hashlib.sha256()
    with urllib.request.urlopen(plain) as r:
        while True:
            chunk = r.read(1 << 20)
            if not chunk:
                break
            h.update(chunk)
    return h.hexdigest()


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def ensure_release(repo, token):
    code, rel = api("GET", f"/repos/{repo}/releases/tags/{TAG}", token)
    if code == 200:
        print(f"[{repo}] release exists (id={rel['id']}) — reusing")
        return rel
    code, rel = api("POST", f"/repos/{repo}/releases", token,
                    {"tag_name": TAG, "name": NAME, "body": BODY, "draft": False, "prerelease": False})
    if code not in (200, 201):
        print(f"[{repo}] create failed {code}: {rel}", file=sys.stderr)
        sys.exit(1)
    print(f"[{repo}] release created (id={rel['id']})")
    return rel


def upload_asset(repo, rel, name, filepath, token):
    assets = rel.get("assets", [])
    have = next((a for a in assets if a["name"] == name), None)
    local_size = os.path.getsize(filepath)
    if have and have["size"] == local_size:
        # همان فایل با همان حجم — فقط اعتبارسنجی هش
        local = hashlib.sha256(open(filepath, "rb").read()).hexdigest()
        gh = download_hash(repo, have["id"], token)
        if gh == local:
            print(f"[{repo}] {name} already present and sha256 MATCH ({local_size} bytes) — skip upload")
            return
        print(f"[{repo}] {name} present but hash MISMATCH — re-uploading")
    if have:
        api("DELETE", f"/repos/{repo}/releases/assets/{have['id']}", token)
    up = rel["upload_url"].split("{")[0]
    code, asset, digest = upload_raw(f"{up}?name={name}", filepath, token)
    if code not in (200, 201):
        print(f"[{repo}] upload failed {code}: {asset}", file=sys.stderr)
        sys.exit(1)
    print(f"[{repo}] uploaded {name} → {asset['size']} bytes")
    # اعتبارسنجی: دانلود از گیت‌هاب و تطبیق هش
    gh = download_hash(repo, asset["id"], token)
    status = "MATCH" if gh == digest else "MISMATCH!"
    print(f"[{repo}] sha256 verified: {status}")
    if gh != digest:
        sys.exit(1)


def main():
    token = get_token()
    for repo in REPOS:
        rel = ensure_release(repo, token)
        upload_asset(repo, rel, "ForoshYar-Setup-1.3.1.exe", SETUP, token)
        upload_asset(repo, rel, "ForoshYar-1.3.1-portable-win64.zip", PORTABLE, token)
        # متن انتشار را هم به‌روز کن (اگر release از قبل بود)
        api("PATCH", f"/repos/{repo}/releases/{rel['id']}", token, {"body": BODY})
    print("\nهر دو مخزن منتشر و تأیید شد")


if __name__ == "__main__":
    main()
