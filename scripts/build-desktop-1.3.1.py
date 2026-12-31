#!/usr/bin/env python3
"""خط تولید کامل فروش‌یار ویندوز ۱.۳.۱
مراحل: بستن asar از out/ و desktop/ → جایگزینی در win-unpacked و staging
→ ساخت نصب‌کننده با makensis → اعتبارسنجی NSIS و آیکون → بسته قابل‌حمل ZIP
پیش‌نیاز: bun run build:win قبلا اجرا شده و out/ تازه است."""

import os
import shutil
import struct
import subprocess
import sys
import zipfile

ROOT = "/home/z/my-project"
OUT = os.path.join(ROOT, "out")
DESKTOP = os.path.join(ROOT, "desktop")
DIST = os.path.join(ROOT, "dist-desktop")
UNPACKED = os.path.join(DIST, "win-unpacked")
STAGING = os.path.join(DIST, "staging")
ASAR_BIN = os.path.join(ROOT, "node_modules", ".bin", "asar")
MAKENSIS = os.path.expanduser("~/.cache/electron-builder/nsis/nsis-3.0.4.1/linux/makensis")
NSI = os.path.join(ROOT, "desktop", "installer.nsi")
ICO = os.path.join(DESKTOP, "build", "icon.ico")
VERSION = "1.3.1"
SETUP_NAME = f"ForoshYar-Setup-{VERSION}.exe"
PORTABLE_NAME = f"ForoshYar-{VERSION}-portable-win64.zip"


def step(msg):
    print(f"\n=== {msg} ===")


def pack_asar():
    step("بستن asar")
    tmp = os.path.join(DIST, "asar-src")
    if os.path.isdir(tmp):
        shutil.rmtree(tmp)
    os.makedirs(tmp)
    shutil.copy2(os.path.join(ROOT, "package.json"), tmp)
    shutil.copytree(OUT, os.path.join(tmp, "out"))
    shutil.copytree(DESKTOP, os.path.join(tmp, "desktop"))
    out_asar = os.path.join(DIST, "app-new.asar")
    if os.path.exists(out_asar):
        os.remove(out_asar)
    subprocess.run([ASAR_BIN, "pack", tmp, out_asar], check=True)
    shutil.rmtree(tmp)
    size = os.path.getsize(out_asar)
    print(f"asar: {size} bytes")
    # اعتبارسنجی سربر
    with open(out_asar, "rb") as f:
        head = f.read(16)
    magic, hdr_size = struct.unpack("<4sI", head[:8])
    assert magic == b"\x04\x00\x00\x00", f"bad asar magic: {magic.hex()}"
    assert hdr_size > 0
    return out_asar


def deploy_asar(asar_path):
    step("جایگزینی asar در win-unpacked و staging")
    for target in [
        os.path.join(UNPACKED, "resources", "app.asar"),
        os.path.join(STAGING, "app", "resources", "app.asar"),
    ]:
        shutil.copy2(asar_path, target)
        print("->", target, os.path.getsize(target), "bytes")


def verify_icon(exe):
    import pefile
    pe = pefile.PE(exe)
    ico = open(ICO, "rb").read()
    _, _, cnt = struct.unpack("<HHH", ico[:6])
    imgs = []
    off = 6
    for i in range(cnt):
        w, h, bc, res, planes, bpp, size, ofs = struct.unpack("<BBBBHHII", ico[off + i * 16: off + (i + 1) * 16])
        imgs.append(ico[ofs:ofs + size])
    found = False
    for e in pe.DIRECTORY_ENTRY_RESOURCE.entries:
        if e.struct.Id == 3:
            for e2 in e.directory.entries:
                rid = e2.struct.Id
                for e3 in e2.directory.entries:
                    data = pe.get_data(e3.data.struct.OffsetToData, e3.data.struct.Size)
                    assert rid - 1 < len(imgs) and data == imgs[rid - 1], f"icon mismatch id {rid}"
                    found = True
    assert found, "no icon resources in exe"
    print(f"آیکون فروش‌یار روی {os.path.basename(exe)} تأیید شد ({cnt} تصویر)")


def verify_asar_version():
    step("بررسی نسخه داخل asar")
    import json
    path = os.path.join(UNPACKED, "resources", "app.asar")
    with open(path, "rb") as f:
        b0, hdr_size = struct.unpack("<II", f.read(8))
        b2, json_size = struct.unpack("<II", f.read(8))
        header = f.read(json_size).decode("utf-8")
    tree = json.loads(header)
    # package.json: مسیر در هدر + داده در بخش فایل‌ها
    entry = tree["files"]["package.json"]
    size = int(entry["size"])
    off = int(entry["offset"])
    data_start = 8 + hdr_size
    with open(path, "rb") as f:
        f.seek(data_start + off)
        pkg = json.loads(f.read(size).decode("utf-8"))
    assert pkg["version"] == VERSION, f"asar package.json version = {pkg['version']}"
    assert pkg["main"] == "desktop/main.js", f"asar main = {pkg['main']}"
    print("نسخه داخل asar:", pkg["version"], "| main:", pkg["main"])


def build_installer():
    step("ساخت نصب‌کننده با makensis")
    # staging آماده است (app + icon.ico)
    r = subprocess.run([MAKENSIS, "-V2", NSI], cwd=ROOT, capture_output=True, text=True,
                       env={**os.environ, "NSISDIR": os.path.dirname(os.path.dirname(MAKENSIS))})
    if r.returncode != 0:
        print("makensis stderr:", r.stderr[-3000:], file=sys.stderr)
        sys.exit(1)
    src = os.path.join(STAGING, SETUP_NAME)
    dst = os.path.join(DIST, SETUP_NAME)
    shutil.copy2(src, dst)
    print(f"نصب‌کننده: {dst} — {os.path.getsize(dst)/1e6:.1f} MB")


def verify_nsis(exe_path):
    step("اعتبارسنجی ساختار NSIS نصب‌کننده")
    data = open(exe_path, "rb").read()
    i = data.find(b"NullsoftInst")
    assert i != -1, "NSIS firstheader (NullsoftInst) not found"
    import struct
    hdr, all_data = struct.unpack("<II", data[i + 12:i + 20])
    assert 4096 <= hdr <= 8_000_000, f"bad header length {hdr}"
    assert all_data > 80_000_000, f"bad data length {all_data}"
    print(f"NSIS firstheader OK — header={hdr} bytes، داده={all_data/1e6:.1f} MB")
    size = os.path.getsize(exe_path)
    assert size > 80_000_000, "installer too small — staging ناقص است"
    print(f"حجم نصب‌کننده: {size/1e6:.1f} MB")


def build_portable():
    step("بسته قابل‌حمل")
    src = os.path.join(UNPACKED, "")
    portable = os.path.join(DIST, "portable", "ForoshYar")
    if os.path.isdir(portable):
        shutil.rmtree(portable)
    os.makedirs(portable)
    shutil.copytree(UNPACKED, portable, dirs_exist_ok=True)
    os.makedirs(os.path.join(portable, "Data"), exist_ok=True)
    for junk in ("resources/elevate.exe", "resources/app-update.yml"):
        p = os.path.join(portable, junk)
        if os.path.exists(p):
            os.remove(p)
    open(os.path.join(portable, "PORTABLE"), "w").close()
    readme = os.path.join(ROOT, "scripts", "portable-readme-1.3.1.txt")
    dst_readme = os.path.join(portable, "README.txt")
    with open(readme, "r", encoding="utf-8") as f:
        text = f.read()
    with open(dst_readme, "w", encoding="utf-8-sig", newline="\r\n") as f:
        f.write(text)
    out_zip = os.path.join(DIST, PORTABLE_NAME)
    if os.path.exists(out_zip):
        os.remove(out_zip)
    base = os.path.dirname(portable)
    with zipfile.ZipFile(out_zip, "w", zipfile.ZIP_DEFLATED, compresslevel=6) as z:
        for dirpath, dirnames, filenames in os.walk(portable):
            dirnames.sort()
            for fn in sorted(filenames):
                full = os.path.join(dirpath, fn)
                z.write(full, os.path.relpath(full, base))
        data_dir = os.path.join(portable, "Data")
        if os.path.isdir(data_dir) and not os.listdir(data_dir):
            z.writestr("ForoshYar/Data/.keep", "")
    with zipfile.ZipFile(out_zip) as z:
        names = z.namelist()
        assert z.testzip() is None
        for needed in ["ForoshYar/ForoshYar.exe", "ForoshYar/PORTABLE",
                       "ForoshYar/resources/app.asar", "ForoshYar/README.txt"]:
            assert needed in names, f"missing {needed}"
    print(f"زیپ قابل‌حمل: {out_zip} — {os.path.getsize(out_zip)/1e6:.1f} MB، {len(names)} فایل")


def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else "all"
    if mode == "portable-only":
        # asar و نصب‌کننده قبلا ساخته و استقرا شده‌اند؛ فقط بسته قابل‌حمل
        verify_icon(os.path.join(UNPACKED, "ForoshYar.exe"))
        verify_asar_version()
        build_portable()
        verify_icon(os.path.join(DIST, "portable", "ForoshYar", "ForoshYar.exe"))
        print("\nبسته قابل‌حمل آماده شد")
        return
    assert os.path.isdir(OUT) and os.path.exists(os.path.join(OUT, "index.html")), "اول bun run build:win را اجرا کنید"
    verify_icon(os.path.join(UNPACKED, "ForoshYar.exe"))
    asar = pack_asar()
    deploy_asar(asar)
    verify_asar_version()
    build_installer()
    verify_nsis(os.path.join(DIST, SETUP_NAME))
    build_portable()
    verify_icon(os.path.join(DIST, "portable", "ForoshYar", "ForoshYar.exe"))
    print("\nهمه مراحل با موفقیت انجام شد")


if __name__ == "__main__":
    main()
