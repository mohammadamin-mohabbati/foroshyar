#!/usr/bin/env python3
"""آپلود بسته قابل‌حمل ۱.۳.۰ روی Release تگ windows-v1.3.0 در هر دو مخزن
+ افزودن بخش «نسخه قابل‌حمل» به متن انتشار.
توکن فقط از آدرس ریموت خوانده و در حافظه استفاده می‌شود — هرگز چاپ یا ذخیره نمی‌شود."""

import json
import re
import subprocess
import sys
import urllib.request

ZIP_PATH = "/home/z/my-project/dist-desktop/ForoshYar-1.3.0-portable-win64.zip"
ZIP_NAME = "ForoshYar-1.3.0-portable-win64.zip"
TAG = "windows-v1.3.0"

PORTABLE_SECTION = """### نسخه قابل‌حمل — بدون نیاز به نصب
فایل `ForoshYar-1.3.0-portable-win64.zip` را دانلود و باز کنید؛ پوشه `ForoshYar` را هر جا بخواهید (حتی فلش USB) کپی کنید و `ForoshYar.exe` را اجرا کنید. هیچ نصبی انجام نمی‌شود، دسترسی مدیر لازم نیست و همه داده‌ها در پوشه `Data` کنار برنامه ذخیره می‌شود — با انتقال پوشه، داده‌ها هم همراه می‌روند. راهنمای کامل داخل فایل `README.txt` همین بسته آمده است.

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
    boundary = "FYRELEASEBOUNDARY2"
    with open(filepath, "rb") as f:
        data = f.read()
    body = (
        f"--{boundary}\r\n"
        f'Content-Disposition: form-data; name="file"; filename="{filename}"\r\n'
        f"Content-Type: application/zip\r\n\r\n"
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


def main():
    token = get_token()
    size = len(open(ZIP_PATH, "rb").read())
    print(f"portable zip: {size/1e6:.1f} MB")
    repos = ["mohammadamin-mohabbati/foroshyar", "mohammadamin-mohabbati/forosh-yar"]
    for repo in repos:
        code, rel = api("GET", f"/repos/{repo}/releases/tags/{TAG}", token)
        if code != 200:
            print(f"[{repo}] release not found ({code})", file=sys.stderr)
            sys.exit(1)
        assets = rel.get("assets", [])
        have = next((a for a in assets if a["name"] == ZIP_NAME), None)
        if have:
            print(f"[{repo}] portable asset already present ({have['size']} bytes)")
        else:
            up = rel["upload_url"].split("{")[0]
            code, asset = upload(f"{up}?name={ZIP_NAME}", ZIP_NAME, token, ZIP_PATH)
            if code in (200, 201):
                print(f"[{repo}] portable uploaded → {asset['browser_download_url']} ({asset['size']} bytes)")
            else:
                print(f"[{repo}] upload failed {code}: {asset}", file=sys.stderr)
                sys.exit(1)
        # به‌روزرسانی متن انتشار — افزودن بخش قابل‌حمل قبل از «### نکات»
        body = rel.get("body", "")
        if "نسخه قابل‌حمل" not in body:
            if "### نکات" in body:
                body = body.replace("### نکات", PORTABLE_SECTION + "### نکات")
            else:
                body = body + "\n" + PORTABLE_SECTION
            code, _ = api("PATCH", f"/repos/{repo}/releases/{rel['id']}", token, {"body": body})
            if code in (200, 201):
                print(f"[{repo}] release body updated with portable section")
            else:
                print(f"[{repo}] body patch failed {code}", file=sys.stderr)
                sys.exit(1)
        else:
            print(f"[{repo}] body already has portable section")


if __name__ == "__main__":
    main()
