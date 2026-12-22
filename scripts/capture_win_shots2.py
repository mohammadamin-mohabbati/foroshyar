# -*- coding: utf-8 -*-
"""ادامه گرفتن تصاویر — از مرجوعی‌ها تا پایان"""
import os
from playwright.sync_api import sync_playwright

OUT = "/home/z/win-delivery/shots"
BASE = "http://localhost:3000/"

def shot(page, name):
    page.wait_for_timeout(700)
    page.screenshot(path=f"{OUT}/{name}.png")
    print("shot:", name, flush=True)

def nav(page, label):
    """کلیک روی دکمه سایدبار با تطبیق متن بدون حساس به ZWNJ"""
    page.evaluate(
        """(label) => {
        const norm = (s) => s.replace(/[\u200c\u200f\u200e]/g, "");
        const btns = [...document.querySelectorAll('nav button')];
        const b = btns.find(x => norm(x.textContent || "").includes(norm(label)));
        if (b) b.click();
        return Boolean(b);
      }""",
        label,
    )

def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--force-device-scale-factor=2", "--hide-scrollbars"])
        ctx = browser.new_context(viewport={"width": 1600, "height": 950}, device_scale_factor=2)
        page = ctx.new_page()
        page.goto(BASE)
        page.wait_for_load_state("networkidle")
        page.wait_for_timeout(2500)

        # تکمیل آنبوردینگ با داده نمونه — کانتکست تازه است
        page.fill("#ob-name", "محمدامین")
        page.fill("#ob-biz", "فروشگاه آرین")
        page.click("text=شروع با داده نمونه")
        page.wait_for_timeout(2500)

        nav(page, "مرجوعیها")
        page.wait_for_timeout(1200)
        shot(page, "13-returns")

        nav(page, "حسابداری")
        page.wait_for_timeout(1200)
        shot(page, "14-accounting")

        nav(page, "گزارشها")
        page.wait_for_timeout(1200)
        shot(page, "15-reports")

        nav(page, "تنظیمات")
        page.wait_for_timeout(1200)
        shot(page, "16-settings")
        page.evaluate("(()=>{const els=[...document.querySelectorAll('h2')].filter(e=>e.textContent.includes('درباره فروش‌یار')); els.at(-1)?.scrollIntoView({block:'center'})})()")
        page.wait_for_timeout(700)
        shot(page, "17-about")

        # حالت شب — داشبورد
        page.evaluate("window.scrollTo(0,0)")
        page.evaluate("document.querySelector('button[aria-label=\"حالت روشن/تاریک\"]')?.click()")
        page.wait_for_timeout(1200)
        nav(page, "داشبورد")
        page.wait_for_timeout(1500)
        shot(page, "18-dark-dashboard")

        # منوی حساب‌ها (باز)
        page.evaluate("document.querySelector('button[aria-label=\"حساب‌های کاری\"]')?.click()")
        page.wait_for_timeout(700)
        shot(page, "19-accounts-menu")
        # دیالوگ افزودن حساب
        page.evaluate("(()=>{const it=[...document.querySelectorAll('[role=menuitem]')].find(x=>x.textContent.includes('افزودن حساب')); it?.click()})()")
        page.wait_for_timeout(800)
        shot(page, "20-add-account")
        page.keyboard.press("Escape")
        page.wait_for_timeout(400)
        # برگشت به حالت روشن برای مونتاژ
        page.evaluate("document.querySelector('button[aria-label=\"حالت روشن/تاریک\"]')?.click()")
        page.wait_for_timeout(800)

        browser.close()
        print("ALL DONE", flush=True)

if __name__ == "__main__":
    main()
