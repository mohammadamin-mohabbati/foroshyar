"use client";

/* فروش‌یار — معماری ماژول‌ها (فاز ۸)
   هر ماژول یک واحد واقعی محصول است: صفحه‌هایش، وابستگی‌هایش و حالت فعال/غیرفعال.
   غیرفعال‌کردن ماژول فقط رابط را پنهان می‌کند؛ هیچ داده‌ای حذف یا منتقل نمی‌شود
   و با فعال‌شدن دوباره، همان داده‌ها دقیقاً سر جایشان هستند. */

import type { ScreenId } from "./types";

export interface ModuleDef {
  id: string;
  label: string;
  desc: string;
  screens: ScreenId[]; // صفحه‌هایی که این ماژول در اختیار می‌گذارد
  dependsOn: string[]; // ماژول‌های وابسته
  core?: boolean; // ماژول پایه — قابل خاموش‌کردن نیست
}

export const MODULES: ModuleDef[] = [
  {
    id: "sales",
    label: "فروش و فاکتور",
    desc: "صدور فاکتور فروش و پیش‌فاکتور، تخفیف اقلام و تخفیف کل، مالیات و پرداخت چندگانه",
    screens: ["invoices"],
    dependsOn: [],
    core: true,
  },
  {
    id: "pos",
    label: "صندوق فروشگاهی (POS)",
    desc: "فروش سریع با بارکدخوان HID، سبدهای سریع و تسویه آنی",
    screens: ["pos"],
    dependsOn: ["sales"],
  },
  {
    id: "purchases",
    label: "خرید و تأمین‌کنندگان",
    desc: "فاکتور خرید، سفارش خرید، مرجوعی خرید و دفتر حساب تأمین‌کنندگان",
    screens: ["purchases", "suppliers"],
    dependsOn: [],
  },
  {
    id: "warehouse",
    label: "انبارداری پیشرفته",
    desc: "چند انبار، گردش کالا، انتقال، انبارگردانی و هشدار کم‌موجودی",
    screens: ["warehouse"],
    dependsOn: [],
  },
  {
    id: "returns",
    label: "مرجوعی فروش",
    desc: "ثبت مرجوعی اقلام فاکتور با سقف مرجوعی و برگشت به انبار",
    screens: ["returns"],
    dependsOn: ["sales"],
  },
  {
    id: "accounting",
    label: "حسابداری و صندوق",
    desc: "حساب‌های نقدی/بانکی، تراکنش‌ها، هزینه‌ها و خلاصه مالی",
    screens: ["accounting"],
    dependsOn: [],
  },
  {
    id: "checks",
    label: "چک و اقساط",
    desc: "چک‌های دریافتی/پرداختی با وضعیت وصول/برگشت و برنامه اقساط فروش اعتباری",
    screens: ["checks"],
    dependsOn: ["accounting"],
  },
  {
    id: "club",
    label: "باشگاه مشتریان",
    desc: "امتیاز، سطح‌بندی مشتریان و مصرف امتیاز در فاکتور",
    screens: ["club"],
    dependsOn: [],
  },
  {
    id: "reports",
    label: "گزارش‌ها و تحلیل",
    desc: "گزارش فروش، سود، مالیات، سود و زیان، گردش نقدینگی و ارزش انبار",
    screens: ["reports"],
    dependsOn: [],
  },
  {
    id: "customers",
    label: "مدیریت مشتریان",
    desc: "دفتر حساب مشتری، سقف اعتبار و هشدار تخطی",
    screens: ["customers"],
    dependsOn: [],
    core: true,
  },
];

export const MODULE_LABEL: Record<string, string> = Object.fromEntries(
  MODULES.map((m) => [m.id, m.label])
);

/** وضعیت ماژول — با توجه به پروفایل (null یعنی همه فعال) و وابستگی‌ها */
export function moduleEnabled(
  modules: Record<string, boolean> | null,
  id: string
): boolean {
  if (!modules) return true;
  const v = modules[id];
  return v !== false;
}

/** آیا این صفحه در دسترس است؟ (ماژول صاحب صفحه فعال باشد) */
export function screenEnabled(
  modules: Record<string, boolean> | null,
  screen: ScreenId
): boolean {
  const owner = MODULES.find((m) => m.screens.includes(screen));
  if (!owner) return true; // داشبورد/تنظیمات/کاربران همیشه فعال‌اند
  if (!moduleEnabled(modules, owner.id)) return false;
  // وابستگی‌ها هم باید فعال باشند
  for (const dep of owner.dependsOn) {
    if (!moduleEnabled(modules, dep)) return false;
  }
  return true;
}

/** وابسته‌های فعال‌شده به این ماژول — برای هشدار هنگام خاموش‌کردن */
export function dependentsOf(id: string): ModuleDef[] {
  return MODULES.filter((m) => m.dependsOn.includes(id));
}
