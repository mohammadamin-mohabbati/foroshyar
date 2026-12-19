# -*- coding: utf-8 -*-
"""رندر فریم‌به‌فریم با سیک JS (دeterministic) — خروجی JPEG 30fps
   استفاده: python3 render_frames.py [all|916|169] [total_seconds]"""
import sys, time
from playwright.sync_api import sync_playwright

FPS = 30
JOBS = [
    ("promo916.html", 1080, 1920, "frames916"),
    ("promo169.html", 1920, 1080, "frames169"),
]

SETTLE_JS = "() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))"


def render(page, html_path, w, h, outdir, total):
    n = int(total * FPS)
    page.set_viewport_size({"width": w, "height": h})
    page.goto(f"file:///tmp/promo/{html_path}")
    page.wait_for_function("document.fonts.ready.then(() => true)", timeout=15000)
    page.wait_for_timeout(800)
    page.evaluate("() => Promise.all(Array.from(document.images).filter(i => !i.complete).map(i => new Promise(r => { i.onload = i.onerror = r })))")
    t0 = time.time()
    for f in range(n):
        t = f / FPS
        page.evaluate(f"seek({t:.5f})")
        page.evaluate(SETTLE_JS)
        page.screenshot(path=f"/tmp/promo/{outdir}/f{f:04d}.jpg", type="jpeg", quality=95)
        if f % 200 == 0:
            print(f"  {outdir}: {f}/{n} ({time.time()-t0:.0f}s)", flush=True)
    print(f"DONE {outdir}: {n} frames in {time.time()-t0:.0f}s", flush=True)


def main():
    which = sys.argv[1] if len(sys.argv) > 1 else "all"
    total = float(sys.argv[2]) if len(sys.argv) > 2 else 60.0
    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--force-device-scale-factor=1", "--hide-scrollbars"])
        for html_path, w, h, outdir in JOBS:
            if which != "all" and which not in outdir:
                continue
            ctx = browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=1)
            page = ctx.new_page()
            render(page, html_path, w, h, outdir, total)
            ctx.close()
        browser.close()


if __name__ == "__main__":
    main()
