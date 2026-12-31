#!/bin/bash
# ساخت اتمی اندروید ۱.۳.۲ — نصب، پچ مخزن‌های علی‌بابا، APK و AAB
set -e
cd /home/z/my-project
export JAVA_HOME=/home/z/jdk21

echo "=== 1) نصب وابستگی‌ها ==="
[ -d node_modules/.bin ] || bun install --frozen-lockfile 2>&1 | tail -1

echo "=== 2) پچ مخزن‌های گریدل کاپَسیتور (آینه علی‌بابا) ==="
ALI='maven { url "https://maven.aliyun.com/repository/public" }\n        maven { url "https://maven.aliyun.com/repository/google" }\n'
python3 - <<'PYEOF'
import pathlib
files = [
 "node_modules/@capacitor/android/capacitor/build.gradle",
 "node_modules/@capacitor/app/android/build.gradle",
 "node_modules/@capacitor/filesystem/android/build.gradle",
 "node_modules/@capacitor/share/android/build.gradle",
 "android/capacitor-cordova-android-plugins/build.gradle",
]
old = """    repositories {
        google()
        mavenCentral()"""
new = """    repositories {
        maven { url "https://maven.aliyun.com/repository/public" }
        maven { url "https://maven.aliyun.com/repository/google" }
        google()
        mavenCentral()"""
for f in files:
    p = pathlib.Path(f)
    if not p.exists():
        print("MISSING:", f); continue
    s = p.read_text()
    if "maven.aliyun.com" in s:
        print("ok(already):", f); continue
    if old in s:
        p.write_text(s.replace(old, new, 1)); print("patched:", f)
    else:
        print("PATTERN-MISS:", f)
PYEOF

echo "=== 3) APK ==="
cd android
./gradlew assembleRelease > /tmp/gradle-apk7.log 2>&1
echo "APK OK: $(ls -la app/build/outputs/apk/release/app-release.apk | awk '{print $5}') bytes"

echo "=== 4) AAB ==="
./gradlew bundleRelease > /tmp/gradle-aab2.log 2>&1
echo "AAB OK: $(ls -la app/build/outputs/bundle/release/app-release.aab | awk '{print $5}') bytes"

echo "=== 5) کپی به dist ==="
cd /home/z/my-project
cp app/build/outputs/apk/release/app-release.apk /tmp/Froshyar-1.3.2.apk 2>/dev/null || cp android/app/build/outputs/apk/release/app-release.apk /tmp/Froshyar-1.3.2.apk
cp android/app/build/outputs/bundle/release/app-release.aab /tmp/Froshyar-1.3.2.aab
mkdir -p dist-android
cp android/app/build/outputs/apk/release/app-release.apk dist-android/Froshyar-1.3.2.apk
cp android/app/build/outputs/bundle/release/app-release.aab dist-android/Froshyar-1.3.2.aab
ls -la dist-android/
df -h / | tail -1
