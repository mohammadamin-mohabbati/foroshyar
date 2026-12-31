#!/usr/bin/env python3
"""جایگزینی هر دو asset نسخه ۱.۳.۰ روی Release تگ windows-v1.3.0 در مخزن خصوصی و عمومی
+ به‌روزرسانی متن انتشار. پس از آپلود، فایل از گیت‌هاب دانلود و هشش تطبیق داده می‌شود.
توکن فقط از آدرس ریموت خوانده و در حافظه استفاده می‌شود — هرگز چاپ یا ذخیره نمی‌شود."""

import hashlib
import json
import re
import subprocess
import sys
import urllib.request

SETUP_PATH = "/home/z/my-project/dist-desktop/ForoshYar-Setup-1.3.0.exe"
PORTABLE_PATH = "/home/z/my-project/dist-desktop/ForoshYar-1.3.0-portable-win64.zip"
TAG = "windows-v1.3.0"

BODY_ADDON = """### این به‌روزرسانی — نصب‌کننده بازسازی‌شده
- نسخه قبلی فایل نصب برای برخی سیستم‌ها اجرا نمی‌شد؛ نصب‌کننده کاملاً بازسازی و روی سیستم تست شد — فایل جدید را دانلود کنید.
- **آیکون فروش‌یار روی همه فایل‌ها** — exe برنامه، نصب‌کننده و شورت‌کات‌ها همگی آیکون اختصاصی دارند و مشخصات نسخه (۱.۳.۰) در Properties ویندوز ثبت شده است.
- نصب‌کننده فارسی با صفحه انتخاب پوشه نصب، شورت‌کات دسکتاپ و منوی استارت و حذف تمیز (داده‌ها حفظ می‌شود).
- **پشتیبان‌گیری خودکار** — در تنظیمات، بازه دلخواه (۱۵/۳۰ دقیقه، ساعتی، روزی، هفتگی، ماهی) و پوشه مقصد روی هارد را انتخاب کنید؛ برنامه خودش پشتیبان می‌سازد.
- **ورود از فایل (اکسل/CSV)** — دانلود قالب نمونه، تشخیص ردیف تکراری با سه انتخاب: «رد شو»، «جایگزین فعلی کن»، «تغییر نام بده و ثبت کن» (پسوند «(کپی)»).
- خروجی اکسل: فرمت همه سلول‌ها Text؛ ستون «تغییر (٪)» با ‎+۷ سبز برای افزایش و ‎−۷ قرمز برای کاهش.
- چیدمان کامل راست‌به‌چپ در کل برنامه؛ دکمه بستن پنجره‌ها در سمت چپ (قرینه فارسی).
- بخش «کاربران و دسترسی‌ها» از منو حذف شد؛ کارت مجوزهای متن‌باز از درباره‌ما حذف شد؛ تب درباره‌ما همیشه فعال است.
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


def upload(url, filename, token, filepath):
    """آپلود خام استاندارد گیت‌هاب — بدنه فقط محتوای فایل است؛ هیچ پاکتی دور فایل نمی‌گذاریم"""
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


def download_hash(url, token):
    req = urllib.request.Request(url, headers={
        "Authorization": f"Bearer {token}",
        "User-Agent": "foroshyar-release",
        "Accept": "application/octet-stream",
    })
    h = hashlib.sha256()
    with urllib.request.urlopen(req) as r:
        while True:
            chunk = r.read(1 << 20)
            if not chunk:
                break
            h.update(chunk)
    return h.hexdigest()


def ensure_asset(rel, name, filepath, token, repo):
    assets = rel.get("assets", [])
    old = next((a for a in assets if a["name"] == name), None)
    if old:
        code, _ = api("DELETE", f"/repos/{repo}/releases/assets/{old['id']}", token)
        print(f"[{repo}] old asset deleted ({code})")
    up = rel["upload_url"].split("{")[0]
    code, asset, local_hash = upload(f"{up}?name={name}", name, token, filepath)
    if code not in (200, 201):
        print(f"[{repo}] upload failed {code}: {asset}", file=sys.stderr)
        sys.exit(1)
    # هش تطبیقی از API — با چند تلاش تا پردازش asset کامل شود
    remote_hash = None
    for attempt in range(5):
        try:
            remote_hash = download_hash(f"https://api.github.com/repos/{repo}/releases/assets/{asset['id']}", token)
            break
        except Exception as e:
            print(f"[{repo}] hash attempt {attempt + 1} failed: {e}")
            import time
            time.sleep(5)
    status = "HASH-MATCH" if remote_hash == local_hash else "HASH-MISMATCH!!"
    print(f"[{repo}] {name} uploaded → {asset['size']} bytes — {status}")


def main():
    token = get_token()
    repos = ["mohammadamin-mohabbati/foroshyar", "mohammadamin-mohabbati/forosh-yar"]
    for repo in repos:
        code, rel = api("GET", f"/repos/{repo}/releases/tags/{TAG}", token)
        if code != 200:
            print(f"[{repo}] release not found", file=sys.stderr)
            sys.exit(1)
        ensure_asset(rel, "ForoshYar-Setup-1.3.0.exe", SETUP_PATH, token, repo)
        ensure_asset(rel, "ForoshYar-1.3.0-portable-win64.zip", PORTABLE_PATH, token, repo)
        body = rel.get("body", "")
        if "نصب‌کننده بازسازی‌شده" not in body:
            body = BODY_ADDON + body
            code, _ = api("PATCH", f"/repos/{repo}/releases/{rel['id']}", token, {"body": body})
            print(f"[{repo}] release body updated ({code})")


if __name__ == "__main__":
    main()
