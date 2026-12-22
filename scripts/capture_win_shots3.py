# -*- coding: utf-8 -*-
"""اصلاح سه تصویر آخر — داشبورد شب، منوی حساب‌ها، افزودن حساب"""
from playwright.sync_api import sync_playwright

OUT = "/home/z/win-delivery/shots"
BASE = "http://localhost:3000/"

def shot(page, name):
    page.wait_for_timeout(700)
    page.screenshot(path=f"{OUT}/{name}.png")
    print("shot:", name, flush=True)

def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--force-device-scale-factor=2", "--hide-scrollbars"])
        ctx = browser.new_context(viewport={"width": 1600, "height": 950}, device_scale_factor=2)
        page = ctx.new_page()
        page.goto(BASE)
        page.wait_for_load_state("networkidle")
        page.wait_for_timeout(2500)

        # آنبوردینگ
        page.fill("#ob-name", "محمدامین")
        page.fill("#ob-biz", "فروشگاه آرین")
        page.click("text=شروع با داده نمونه")
        page.wait_for_timeout(2500)

        # حالت شب + داشبورد از بالا
        page.click('button[aria-label="حالت روشن/تاریک"]')
        page.wait_for_timeout(800)
        page.evaluate("document.querySelector('main')?.scrollTo(0,0)")
        page.wait_for_timeout(1000)
        shot(page, "18-dark-dashboard")

        # منوی حساب‌ها — کلیک واقعی
        page.click('button[aria-label="حساب‌های کاری"]')
        page.wait_for_timeout(800)
        shot(page, "19-accounts-menu")

        # دیالوگ افزودن حساب
        page.click('[role=menuitem]:has-text("افزودن حساب")')
        page.wait_for_timeout(800)
        shot(page, "20-add-account")
        page.keyboard.press("Escape")

        browser.close()
        print("ALL DONE", flush=True)

if __name__ == "__main__":
    main()
