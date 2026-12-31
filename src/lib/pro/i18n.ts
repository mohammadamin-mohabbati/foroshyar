"use client";

/* فروش‌یار — سیستم ترجمه مرکزی fa/en
   همه متن‌های چارچوب رابط (ناوبری، سربرگ‌ها، دکمه‌های عمومی) از همین منبع
   خوانده می‌شود تا افزودن زبان جدید فقط با افزودن یک دیکشنری انجام شود. */

import { useStore } from "./store";

export type Lang = "fa" | "en";

export type TKey =
  /* ناوبری */
  | "nav.daily" | "nav.warehouse" | "nav.people" | "nav.finance" | "nav.data" | "nav.system"
  | "screen.dashboard" | "screen.pos" | "screen.invoices" | "screen.quotations"
  | "screen.purchases" | "screen.suppliers" | "screen.customers" | "screen.club"
  | "screen.products" | "screen.warehouse" | "screen.returns" | "screen.accounting"
  | "screen.checks" | "screen.reports" | "screen.users" | "screen.about" | "screen.settings"
  /* دکمه‌های عمومی */
  | "common.save" | "common.cancel" | "common.delete" | "common.edit" | "common.add"
  | "common.search" | "common.print" | "common.confirm" | "common.close" | "common.more"
  | "common.new" | "common.back" | "common.total" | "common.paid" | "common.remaining"
  | "common.customer" | "common.supplier" | "common.date" | "common.today" | "common.all"
  | "common.actions" | "common.qty" | "common.price" | "common.discount" | "common.tax"
  | "common.note" | "common.status" | "common.export" | "common.import" | "common.settings"
  | "common.noData" | "common.loading" | "common.required" | "common.optional"
  | "common.yes" | "common.no" | "common.apply" | "common.details";

const fa: Record<TKey, string> = {
  "nav.daily": "عملیات روزانه",
  "nav.warehouse": "انبار",
  "nav.people": "افراد",
  "nav.finance": "مالی و تحلیل",
  "nav.data": "پایگاه داده",
  "nav.system": "سیستم",
  "screen.dashboard": "داشبورد مدیریتی",
  "screen.pos": "فروش و صندوق",
  "screen.invoices": "فاکتورهای فروش",
  "screen.quotations": "پیش‌فاکتورها",
  "screen.purchases": "خرید و فاکتور خرید",
  "screen.suppliers": "تأمین‌کنندگان",
  "screen.customers": "مشتریان",
  "screen.club": "باشگاه مشتریان",
  "screen.products": "کالاها و خدمات",
  "screen.warehouse": "انبارداری",
  "screen.returns": "مرجوعی‌ها",
  "screen.accounting": "حسابداری و صندوق",
  "screen.checks": "چک‌ها و اقساط",
  "screen.reports": "گزارش‌ها",
  "screen.users": "کاربران و دسترسی‌ها",
  "screen.about": "درباره‌ما",
  "screen.settings": "تنظیمات",
  "common.save": "ذخیره",
  "common.cancel": "انصراف",
  "common.delete": "حذف",
  "common.edit": "ویرایش",
  "common.add": "افزودن",
  "common.search": "جستجو…",
  "common.print": "چاپ",
  "common.confirm": "تایید",
  "common.close": "بستن",
  "common.more": "بیشتر",
  "common.new": "جدید",
  "common.back": "بازگشت",
  "common.total": "جمع کل",
  "common.paid": "پرداخت‌شده",
  "common.remaining": "مانده",
  "common.customer": "مشتری",
  "common.supplier": "تأمین‌کننده",
  "common.date": "تاریخ",
  "common.today": "امروز",
  "common.all": "همه",
  "common.actions": "عملیات",
  "common.qty": "تعداد",
  "common.price": "قیمت",
  "common.discount": "تخفیف",
  "common.tax": "مالیات",
  "common.note": "توضیحات",
  "common.status": "وضعیت",
  "common.export": "خروجی اکسل",
  "common.import": "ورود از فایل",
  "common.settings": "تنظیمات",
  "common.noData": "موردی ثبت نشده است",
  "common.loading": "در حال بارگذاری…",
  "common.required": "الزامی",
  "common.optional": "اختیاری",
  "common.yes": "بله",
  "common.no": "خیر",
  "common.apply": "اعمال",
  "common.details": "جزئیات",
};

const en: Record<TKey, string> = {
  "nav.daily": "Daily operations",
  "nav.warehouse": "Warehouse",
  "nav.people": "People",
  "nav.finance": "Finance & analysis",
  "nav.data": "Database",
  "nav.system": "System",
  "screen.dashboard": "Management dashboard",
  "screen.pos": "Sales & POS",
  "screen.invoices": "Sales invoices",
  "screen.quotations": "Quotations",
  "screen.purchases": "Purchases",
  "screen.suppliers": "Suppliers",
  "screen.customers": "Customers",
  "screen.club": "Loyalty club",
  "screen.products": "Products & services",
  "screen.warehouse": "Inventory",
  "screen.returns": "Returns",
  "screen.accounting": "Accounting & cash",
  "screen.checks": "Cheques & installments",
  "screen.reports": "Reports",
  "screen.users": "Users & permissions",
  "screen.about": "About",
  "screen.settings": "Settings",
  "common.save": "Save",
  "common.cancel": "Cancel",
  "common.delete": "Delete",
  "common.edit": "Edit",
  "common.add": "Add",
  "common.search": "Search…",
  "common.print": "Print",
  "common.confirm": "Confirm",
  "common.close": "Close",
  "common.more": "More",
  "common.new": "New",
  "common.back": "Back",
  "common.total": "Total",
  "common.paid": "Paid",
  "common.remaining": "Remaining",
  "common.customer": "Customer",
  "common.supplier": "Supplier",
  "common.date": "Date",
  "common.today": "Today",
  "common.all": "All",
  "common.actions": "Actions",
  "common.qty": "Qty",
  "common.price": "Price",
  "common.discount": "Discount",
  "common.tax": "Tax",
  "common.note": "Note",
  "common.status": "Status",
  "common.export": "Export Excel",
  "common.import": "Import file",
  "common.settings": "Settings",
  "common.noData": "Nothing recorded yet",
  "common.loading": "Loading…",
  "common.required": "Required",
  "common.optional": "Optional",
  "common.yes": "Yes",
  "common.no": "No",
  "common.apply": "Apply",
  "common.details": "Details",
};

const DICT: Record<Lang, Record<TKey, string>> = { fa, en };

/** ترجمه یک کلید در زبان مشخص — کلید ناشناخته فارسی برمی‌گرداند */
export function t(lang: Lang, key: TKey): string {
  return DICT[lang]?.[key] ?? fa[key] ?? key;
}

/** هوک زبان فعال پروفایل حساب کاری */
export function useLang(): Lang {
  const lang = useStore((s) => s.profile.lang);
  return lang === "en" ? "en" : "fa";
}

/** هوک ترجمه متصل به زبان فعال */
export function useT(): (key: TKey) => string {
  const lang = useLang();
  return (key: TKey) => t(lang, key);
}
