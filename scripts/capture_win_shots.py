# -*- coding: utf-8 -*-
"""گرفتن تصاویر باکیفیت از فروش‌یار نسخه ویندوز برای ویدیوها"""
import os, time
from playwright.sync_api import sync_playwright

OUT = "/home/z/win-delivery/shots"
BASE = "http://localhost:3000/"

def shot(page, name):
    page.wait_for_timeout(700)
    page.screenshot(path=f"{OUT}/{name}.png")
    print("shot:", name, flush=True)

def main():
    os.makedirs(OUT, exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--force-device-scale-factor=2", "--hide-scrollbars"])
        ctx = browser.new_context(viewport={"width": 1600, "height": 950}, device_scale_factor=2)
        page = ctx.new_page()
        page.goto(BASE)
        page.wait_for_load_state("networkidle")

        # آنبوردینگ
        page.wait_for_timeout(2500)
        page.fill("#ob-name", "محمدامین")
        page.fill("#ob-biz", "فروشگاه آرین")
        shot(page, "00-onboarding")
        page.click("text=شروع با داده نمونه")
        page.wait_for_timeout(2500)
        shot(page, "01-dashboard")

        # فاکتورهای فروش — لیست
        page.click('button:has-text("فاکتورهای فروش")')
        page.wait_for_timeout(1200)
        shot(page, "02-invoices")

        # منوی عملیات فاکتور + پیش‌نمایش
        page.click('button[aria-label*="عملیات فاکتور ۱۳۲"]')
        page.wait_for_timeout(600)
        shot(page, "03-invoice-actions")
        page.click('text=مشاهده و چاپ')
        page.wait_for_timeout(1200)
        shot(page, "04-invoice-preview")
        # اسکرول کاغذ به جمع‌ها
        page.evaluate("document.querySelectorAll('[role=dialog]').forEach(d=>{const s=d.querySelector('.fy-scrollbar'); if(s) s.scrollTo(0, 99999)})")
        page.wait_for_timeout(700)
        shot(page, "05-print-totals")
        page.keyboard.press("Escape")
        page.wait_for_timeout(600)

        # ویرایش فاکتور پر
        page.click('button[aria-label*="عملیات فاکتور ۱۳۲"]')
        page.wait_for_timeout(500)
        page.click('text=ویرایش')
        page.wait_for_timeout(1500)
        shot(page, "06-editor-filled")
        page.evaluate("document.querySelectorAll('[role=dialog]').forEach(d=>{const s=d.querySelector('.fy-scrollbar'); if(s) s.scrollTo(0, 99999)})")
        page.wait_for_timeout(700)
        shot(page, "07-editor-payment")
        page.keyboard.press("Escape")
        page.wait_for_timeout(600)

        # کالاها
        page.click('button:has-text("کالاها و خدمات")')
        page.wait_for_timeout(1200)
        shot(page, "08-products")

        # انبارداری
        page.click('button:has-text("انبارداری")')
        page.wait_for_timeout(1200)
        shot(page, "09-warehouse")

        # مشتریان
        page.click('button:has-text("مشتریان")')
        page.wait_for_timeout(1200)
        shot(page, "10-customers")

        # باشگاه مشتریان
        page.click('button:has-text("باشگاه مشتریان")')
        page.wait_for_timeout(1200)
        shot(page, "11-club")

        # خرید
        page.click('button:has-text("خرید و فاکتور خرید")')
        page.wait_for_timeout(1200)
        shot(page, "12-purchases")

        # مرجوعی‌ها
        page.click('button:has-text("مرجوعیها")')
        page.wait_for_timeout(1200)
        shot(page, "13-returns")

        # حسابداری
        page.click('button:has-text("حسابداری و صندوق")')
        page.wait_for_timeout(1200)
        shot(page, "14-accounting")

        # گزارش‌ها
        page.click('button:has-text("گزارشها")')
        page.wait_for_timeout(1200)
        shot(page, "15-reports")

        # تنظیمات + درباره
        page.click('button:has-text("تنظیمات")')
        page.wait_for_timeout(1200)
        shot(page, "16-settings")
        page.evaluate("(()=>{const els=[...document.querySelectorAll('h2')].filter(e=>e.textContent.includes('درباره فروش‌یار')); els.at(-1)?.scrollIntoView({block:'center'})})()")
        page.wait_for_timeout(700)
        shot(page, "17-about")

        # حالت شب — داشبورد
        page.evaluate("window.scrollTo(0,0)")
        page.click('button[aria-label="حالت روشن/تاریک"]')
        page.wait_for_timeout(1200)
        page.click('button:has-text("داشبورد مدیریتی")')
        page.wait_for_timeout(1500)
        shot(page, "18-dark-dashboard")

        # منوی حساب‌ها (باز)
        page.click('button[aria-label="حساب‌های کاری"]')
        page.wait_for_timeout(700)
        shot(page, "19-accounts-menu")
        # باز کردن دیالوگ افزودن حساب
        page.click('text=افزودن حساب')
        page.wait_for_timeout(700)
        shot(page, "20-add-account")
        page.keyboard.press("Escape")
        page.wait_for_timeout(500)

        browser.close()
        print("ALL DONE", flush=True)

if __name__ == "__main__":
    main()
