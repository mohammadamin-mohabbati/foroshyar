# -*- coding: utf-8 -*-
"""رندر فریم‌به‌فریم صفحات ویدیو با Playwright — خروجی JPEG"""
import sys, time, os
from playwright.sync_api import sync_playwright

FPS_JOBS = {
    "intro": 30,
    "tutorial": 24,
}
JOBS = [
    ("intro.html", 1920, 1080, "frames-intro", 59.5),
    ("tutorial.html", 1920, 1080, "frames-tutorial", 444.0),
]

SETTLE_JS = "() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))"

def render(page, html_path, w, h, outdir, total, fps):
    n = int(total * fps)
    page.set_viewport_size({"width": w, "height": h})
    page.goto(f"file:///tmp/fyvideo/{html_path}")
    page.wait_for_function("document.fonts.ready.then(() => true)", timeout=15000)
    page.wait_for_timeout(800)
    page.evaluate("() => Promise.all(Array.from(document.images).filter(i => !i.complete).map(i => new Promise(r => { i.onload = i.onerror = r })))")
    t0 = time.time()
    for f in range(n):
        t = f / fps
        page.evaluate(f"seek({t:.5f})")
        page.evaluate(SETTLE_JS)
        page.screenshot(path=f"/tmp/fyvideo/{outdir}/f{f:05d}.jpg", type="jpeg", quality=92)
        if f % 300 == 0:
            print(f"  {outdir}: {f}/{n} ({time.time()-t0:.0f}s)", flush=True)
    print(f"DONE {outdir}: {n} frames in {time.time()-t0:.0f}s", flush=True)

def main():
    which = sys.argv[1] if len(sys.argv) > 1 else "all"
    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--force-device-scale-factor=1", "--hide-scrollbars"])
        for html_path, w, h, outdir, total in JOBS:
            key = "intro" if "intro" in outdir else "tutorial"
            if which != "all" and which != key:
                continue
            os.makedirs(f"/tmp/fyvideo/{outdir}", exist_ok=True)
            page = browser.new_page()
            render(page, html_path, w, h, outdir, total, FPS_JOBS[key])
            page.close()
        browser.close()

if __name__ == "__main__":
    main()
