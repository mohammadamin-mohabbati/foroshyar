"use client";

/* فروش‌یار — پشتیبان‌گیری و بازیابی + مهاجرت از فروش‌یار اندروید */

import { faNum } from "@/lib/persian";
import { APP_VERSION } from "@/lib/version";
import { defaultProfile, defaultModules, MODULES } from "./types";
import type {
  Customer,
  Invoice,
  PriceChange,
  Product,
  Profile,
  ReturnDoc,
  StockMovement,
  UserRow,
} from "./types";
import type { ProData } from "./store";
import { useStore } from "./store";

export const PRO_APP_ID = "froshyar-pro";

export interface ProBackupFile {
  app: string;
  schema: number;
  version: string;
  exportedAt: number;
  data: ProData;
}

export function proBackupFileName(suffix = ""): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;
  return `ForoshYar-Pro-Backup${suffix ? `-${suffix}` : ""}-${stamp}.json`;
}

/** ساخت فایل پشتیبان از داده‌های داده‌شده و دانلود آن — نام فایل برگردانده می‌شود.
    برای پشتیبان حساب فعال از downloadProBackup استفاده کنید (وضعیت آخرین پشتیبان را ثبت می‌کند).
    برای پشتیبان اضطراری قبل از بازیابی یا پشتیبان حساب غیرفعال، همین تابع با suffix مناسب صدا زده می‌شود. */
export function downloadProDataBackup(data: ProData, suffix = ""): string {
  const file: ProBackupFile = {
    app: PRO_APP_ID,
    schema: 1,
    version: APP_VERSION,
    exportedAt: Date.now(),
    data,
  };
  const name = proBackupFileName(suffix);
  const blob = new Blob([JSON.stringify(file)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  import("sonner").then(({ toast }) =>
    toast.success(`نسخه پشتیبان «${name}» دانلود شد و در پوشه Downloads ویندوز ذخیره گردید`, {
      duration: 7000,
    })
  );
  return name;
}

/** ساخت فایل پشتیبان از وضعیت فعلی و دانلود آن */
export function downloadProBackup(): void {
  const s = useStore.getState();
  downloadProDataBackup({
    profile: s.profile,
    categories: s.categories,
    products: s.products,
    customers: s.customers,
    suppliers: s.suppliers,
    warehouses: s.warehouses,
    invoices: s.invoices,
    purchases: s.purchases,
    returns: s.returns,
    transfers: s.transfers,
    countSessions: s.countSessions,
    accounts: s.accounts,
    transactions: s.transactions,
    stockMovements: s.stockMovements,
    priceChanges: s.priceChanges,
    checks: s.checks,
    installments: s.installments,
    users: s.users,
    activityLog: s.activityLog,
  });
  useStore.getState().markBackedUp();
}

/* ---------------- پشتیبان‌گیری خودکار ---------------- */

export type AutoBackupMode = Profile["autoBackupMode"];

/** طول بازه پشتیبان خودکار به میلی‌ثانیه — صفر یعنی خاموش */
export function autoBackupPeriodMs(mode: AutoBackupMode, minutes: number): number {
  const MIN = 60_000;
  switch (mode) {
    case "minutes":
      return Math.max(2, Math.min(720, Math.round(minutes) || 30)) * MIN;
    case "hourly":
      return 60 * MIN;
    case "daily":
      return 24 * 60 * MIN;
    case "weekly":
      return 7 * 24 * 60 * MIN;
    case "monthly":
      return 30 * 24 * 60 * MIN;
    default:
      return 0;
  }
}

/** برچسب فارسی بازه — برای نمایش در تنظیمات */
export function autoBackupModeLabel(mode: AutoBackupMode, minutes: number): string {
  switch (mode) {
    case "minutes":
      return `هر ${faNum(minutes)} دقیقه`;
    case "hourly":
      return "ساعتی";
    case "daily":
      return "روزی";
    case "weekly":
      return "هفتگی";
    case "monthly":
      return "ماهی";
    default:
      return "خاموش";
  }
}

/** اگر نوبت پشتیبان خودکار رسیده باشد اجرا می‌کند — هر ۳۰ ثانیه از ProApp صدا زده می‌شود */
export async function runAutoBackupIfDue(): Promise<boolean> {
  const s = useStore.getState();
  const p = s.profile;
  const period = autoBackupPeriodMs(p.autoBackupMode, p.autoBackupMinutes);
  if (period <= 0) return false;
  const last = p.lastAutoBackupAt ?? p.lastBackupAt ?? 0;
  if (Date.now() - last < period) return false;
  return writeAutoBackup();
}

/** ساخت و ذخیره پشتیبان خودکار — در ویندوز در پوشه انتخابی، در مرورگر دانلود می‌شود */
export async function writeAutoBackup(): Promise<boolean> {
  const s = useStore.getState();
  const data: ProData = {
    profile: s.profile,
    categories: s.categories,
    products: s.products,
    customers: s.customers,
    suppliers: s.suppliers,
    warehouses: s.warehouses,
    invoices: s.invoices,
    purchases: s.purchases,
    returns: s.returns,
    transfers: s.transfers,
    countSessions: s.countSessions,
    accounts: s.accounts,
    transactions: s.transactions,
    stockMovements: s.stockMovements,
    priceChanges: s.priceChanges,
    checks: s.checks,
    installments: s.installments,
    users: s.users,
    activityLog: s.activityLog,
  };
  const file: ProBackupFile = {
    app: PRO_APP_ID,
    schema: 1,
    version: APP_VERSION,
    exportedAt: Date.now(),
    data,
  };
  const payload = JSON.stringify(file);
  const bridge = (window as unknown as { foroshyar?: { writeBackup?: (payload: string, dir: string) => Promise<string | null> } }).foroshyar;
  try {
    if (bridge?.writeBackup && s.profile.autoBackupDir) {
      const written = await bridge.writeBackup(payload, s.profile.autoBackupDir);
      if (!written) throw new Error("مسیر پشتیبان در دسترس نیست");
    } else {
      /* مرورگر یا پوشه انتخاب‌نشده — دانلود خودکار */
      const name = proBackupFileName("Auto");
      const blob = new Blob([payload], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    }
    useStore.setState((st) => ({
      profile: { ...st.profile, lastAutoBackupAt: Date.now(), lastBackupAt: Date.now() },
    }));
    import("sonner").then(({ toast }) =>
      toast.success("پشتیبان‌گیری خودکار انجام شد", { duration: 4000 })
    );
    return true;
  } catch (e) {
    import("sonner").then(({ toast }) =>
      toast.error("پشتیبان‌گیری خودکار ناموفق بود", {
        description: e instanceof Error ? e.message : String(e),
      })
    );
    return false;
  }
}

function clampStr(v: unknown, max: number): string {
  return typeof v === "string" ? v.slice(0, max) : "";
}
function clampNum(v: unknown, max = 9_999_999_999): number {
  const n = typeof v === "number" ? v : 0;
  return Number.isFinite(n) && n >= 0 ? Math.min(n, max) : 0;
}
function clampBool(v: unknown, dflt: boolean): boolean {
  return typeof v === "boolean" ? v : dflt;
}

/** اعتبارسنجی و پاک‌سازی امن فایل پشتیبان پرو — خروجی آماده restoreAll یا پیام خطا */
export function validateProBackup(raw: unknown): { data: ProData } | string {
  if (!raw || typeof raw !== "object") return "فایل نامعتبر است";
  const obj = raw as Record<string, unknown>;
  if (obj.app !== PRO_APP_ID) return "این فایل متعلق به فروش‌یار نیست";
  if (typeof obj.schema === "number" && obj.schema > 1) {
    return "نسخه فایل پشتیبان جدیدتر از نسخه برنامه است — ابتدا برنامه را به‌روزرسانی کنید";
  }
  const d = (obj.data ?? {}) as Record<string, unknown>;

  const profileRaw = (d.profile ?? {}) as Record<string, unknown>;
  const profile: Profile = {
    ...defaultProfile,
    name: clampStr(profileRaw.name, 100),
    businessName: clampStr(profileRaw.businessName, 120),
    businessPhone: clampStr(profileRaw.businessPhone, 15),
    businessAddress: clampStr(profileRaw.businessAddress, 300),
    avatar: clampStr(profileRaw.avatar, 1_500_000),
    logo: clampStr(profileRaw.logo, 1_500_000),
    stamp: clampStr(profileRaw.stamp, 1_500_000),
    signature: clampStr(profileRaw.signature, 1_500_000),
    cardNumber: clampStr(profileRaw.cardNumber, 20),
    accountNumber: clampStr(profileRaw.accountNumber, 25),
    sheba: clampStr(profileRaw.sheba, 26),
    bankName: clampStr(profileRaw.bankName, 60),
    accountHolder: clampStr(profileRaw.accountHolder, 120),
    nationalId: clampStr(profileRaw.nationalId, 10),
    currency: profileRaw.currency === "rial" ? "rial" : "toman",
    taxEnabled: clampBool(profileRaw.taxEnabled, false),
    taxRate: clampNum(profileRaw.taxRate, 100),
    invoiceStart: clampNum(profileRaw.invoiceStart, 1_000_000) || 1,
    purchaseStart: clampNum(profileRaw.purchaseStart, 1_000_000) || 1,
    loyaltyPer: clampNum(profileRaw.loyaltyPer, 1_000_000_000) || 100000,
    footerThanks: clampStr(profileRaw.footerThanks, 200),
    footerNote: clampStr(profileRaw.footerNote, 300),
    theme: (["green", "purple", "pink", "orange", "turquoise", "gold"].includes(
      String(profileRaw.theme)
    )
      ? profileRaw.theme
      : "green") as Profile["theme"],
    dark: clampBool(profileRaw.dark, false),
    onboarded: clampBool(profileRaw.onboarded, false),
    lastBackupAt: typeof profileRaw.lastBackupAt === "number" ? profileRaw.lastBackupAt : null,
    lang: profileRaw.lang === "en" ? ("en" as const) : ("fa" as const),
    calendar: profileRaw.calendar === "gregorian" ? ("gregorian" as const) : ("persian" as const),
    loyaltyPointValue: clampNum(profileRaw.loyaltyPointValue, 1_000_000_000) || 1000,
    autoBackupDays: clampNum(profileRaw.autoBackupDays, 365),
    modules: (() => {
      const base = defaultModules();
      const raw = profileRaw.modules as Record<string, unknown> | undefined;
      if (raw) {
        for (const m of MODULES) {
          if (raw[m.id] === false) base[m.id] = false;
        }
      }
      return base;
    })(),
  };

  const arr = <T,>(v: unknown, map: (x: Record<string, unknown>, i: number) => T | null, cap = 50_000): T[] =>
    Array.isArray(v) && v.length <= cap
      ? v.slice(0, cap).map((x, i) => map(x as Record<string, unknown>, i)).filter((x): x is T => x !== null)
      : [];

  const categories = arr(d.categories, (x, i) => ({
    id: clampStr(x.id, 60) || `cat-${i}`,
    name: clampStr(x.name, 120),
    parentId: typeof x.parentId === "string" ? x.parentId : null,
    createdAt: clampNum(x.createdAt, Date.now() + 86_400_000) || Date.now(),
  }));

  const products = arr(d.products, (x, i) => ({
    id: clampStr(x.id, 60) || `prod-${i}`,
    name: clampStr(x.name, 200),
    code: clampStr(x.code, 60),
    categoryId: typeof x.categoryId === "string" ? x.categoryId : null,
    type: x.type === "service" ? ("service" as const) : ("goods" as const),
    unit: clampStr(x.unit, 30) || "عدد",
    purchasePrice: clampNum(x.purchasePrice),
    salePrice: clampNum(x.salePrice),
    minStock: clampNum(x.minStock, 9_999_999),
    maxStock: clampNum(x.maxStock, 9_999_999),
    image: clampStr(x.image, 1_500_000),
    note: clampStr(x.note, 1000),
    active: clampBool(x.active, true),
    createdAt: clampNum(x.createdAt, Date.now() + 86_400_000) || Date.now(),
  }));

  const customers = arr(d.customers, (x, i) => ({
    id: clampStr(x.id, 60) || `cust-${i}`,
    name: clampStr(x.name, 200),
    phone: clampStr(x.phone, 15),
    address: clampStr(x.address, 500),
    postalCode: clampStr(x.postalCode, 10),
    sheba: clampStr(x.sheba, 24),
    nationalId: clampStr(x.nationalId, 10),
    creditLimit: clampNum(x.creditLimit),
    redeemedPoints: clampNum(x.redeemedPoints, 9_999_999),
    note: clampStr(x.note, 1000),
    createdAt: clampNum(x.createdAt, Date.now() + 86_400_000) || Date.now(),
  }));

  const suppliers = arr(d.suppliers, (x, i) => ({
    id: clampStr(x.id, 60) || `sup-${i}`,
    name: clampStr(x.name, 200),
    phone: clampStr(x.phone, 15),
    address: clampStr(x.address, 500),
    sheba: clampStr(x.sheba, 24),
    note: clampStr(x.note, 1000),
    createdAt: clampNum(x.createdAt, Date.now() + 86_400_000) || Date.now(),
  }));

  const warehouses = arr(d.warehouses, (x, i) => ({
    id: clampStr(x.id, 60) || `wh-${i}`,
    name: clampStr(x.name, 120) || `انبار ${i + 1}`,
    note: clampStr(x.note, 300),
    isDefault: clampBool(x.isDefault, i === 0),
    createdAt: clampNum(x.createdAt, Date.now() + 86_400_000) || Date.now(),
  }));
  if (warehouses.length === 0) {
    warehouses.push({ id: "wh-main", name: "انبار اصلی", note: "", isDefault: true, createdAt: Date.now() });
  }

  const payments = (v: unknown) =>
    arr(
      v,
      (x, i) => ({
        id: clampStr(x.id, 60) || `pay-${i}`,
        method:
          x.method === "card" || x.method === "transfer"
            ? (x.method as "card" | "transfer")
            : ("cash" as const),
        amount: clampNum(x.amount),
        accountId: typeof x.accountId === "string" ? x.accountId : null,
        date: clampNum(x.date, Date.now() + 86_400_000) || Date.now(),
        note: clampStr(x.note, 300),
      }),
      500
    );

  const invoices = arr(d.invoices, (x, i) => {
    const items = arr(
      x.items,
      (it, j) => {
        const qty = clampNum(it.qty, 99_999_999) || 1;
        const unitPrice = clampNum(it.unitPrice);
        return {
          id: clampStr(it.id, 60) || `it-${j}`,
          productId: typeof it.productId === "string" ? it.productId : null,
          name: clampStr(it.name, 300),
          qty,
          unit: clampStr(it.unit, 30) || "عدد",
          unitPrice,
          discountType: it.discountType === "percent" ? ("percent" as const) : ("amount" as const),
          discountValue: clampNum(it.discountValue),
          total: Math.max(0, Math.round(qty * unitPrice - clampNum(it.discountValue))),
        };
      },
      1000
    );
    if (items.length === 0) return null;
    return {
      id: clampStr(x.id, 60) || `inv-${i}`,
      number: clampStr(x.number, 20) || String(i + 1),
      type: x.type === "quotation" ? ("quotation" as const) : ("sale" as const),
      customerId: typeof x.customerId === "string" ? x.customerId : null,
      customerName: clampStr(x.customerName, 200),
      customerPhone: clampStr(x.customerPhone, 15),
      customerAddress: clampStr(x.customerAddress, 500),
      customerPostalCode: clampStr(x.customerPostalCode, 10),
      customerSheba: clampStr(x.customerSheba, 24),
      warehouseId: clampStr(x.warehouseId, 60) || warehouses[0].id,
      items,
      discountType: x.discountType === "percent" ? ("percent" as const) : ("amount" as const),
      discountValue: clampNum(x.discountValue),
      taxEnabled: clampBool(x.taxEnabled, false),
      taxRate: clampNum(x.taxRate, 100),
      shipping: clampNum(x.shipping),
      payments: payments(x.payments),
      issueDate: clampNum(x.issueDate, Date.now() + 86_400_000) || Date.now(),
      dueDate: typeof x.dueDate === "number" ? x.dueDate : null,
      note: clampStr(x.note, 2000),
      createdAt: clampNum(x.createdAt, Date.now() + 86_400_000) || Date.now(),
      updatedAt: clampNum(x.updatedAt, Date.now() + 86_400_000) || Date.now(),
      /* ابطال سند و امتیاز باشگاه */
      status: x.status === "voided" ? ("voided" as const) : undefined,
      voidedAt: typeof x.voidedAt === "number" ? x.voidedAt : undefined,
      voidReason: typeof x.voidReason === "string" ? clampStr(x.voidReason, 300) : undefined,
      correctsId: typeof x.correctsId === "string" ? clampStr(x.correctsId, 60) : undefined,
      redeemedPoints: typeof x.redeemedPoints === "number" ? clampNum(x.redeemedPoints, 1_000_000) : undefined,
      pointsValue: typeof x.pointsValue === "number" ? clampNum(x.pointsValue, 1_000_000_000_000) : undefined,
    };
  }, 20_000);

  const purchases = arr(d.purchases, (x, i) => {
    const items = arr(
      x.items,
      (it, j) => {
        const qty = clampNum(it.qty, 99_999_999) || 1;
        const unitCost = clampNum(it.unitCost);
        return {
          id: clampStr(it.id, 60) || `pit-${j}`,
          productId: typeof it.productId === "string" ? it.productId : null,
          name: clampStr(it.name, 300),
          qty,
          unit: clampStr(it.unit, 30) || "عدد",
          unitCost,
          total: Math.max(0, Math.round(qty * unitCost)),
        };
      },
      1000
    );
    if (items.length === 0) return null;
    return {
      id: clampStr(x.id, 60) || `pur-${i}`,
      number: clampStr(x.number, 20) || String(i + 1),
      supplierId: typeof x.supplierId === "string" ? x.supplierId : null,
      supplierName: clampStr(x.supplierName, 200),
      supplierPhone: clampStr(x.supplierPhone, 15),
      warehouseId: clampStr(x.warehouseId, 60) || warehouses[0].id,
      items,
      discountType: x.discountType === "percent" ? ("percent" as const) : ("amount" as const),
      discountValue: clampNum(x.discountValue),
      taxEnabled: clampBool(x.taxEnabled, false),
      taxRate: clampNum(x.taxRate, 100),
      shipping: clampNum(x.shipping),
      payments: payments(x.payments),
      issueDate: clampNum(x.issueDate, Date.now() + 86_400_000) || Date.now(),
      dueDate: typeof x.dueDate === "number" ? x.dueDate : null,
      note: clampStr(x.note, 2000),
      updateCost: clampBool(x.updateCost, true),
      createdAt: clampNum(x.createdAt, Date.now() + 86_400_000) || Date.now(),
      updatedAt: clampNum(x.updatedAt, Date.now() + 86_400_000) || Date.now(),
      status: x.status === "voided" ? ("voided" as const) : undefined,
      voidedAt: typeof x.voidedAt === "number" ? x.voidedAt : undefined,
      voidReason: typeof x.voidReason === "string" ? clampStr(x.voidReason, 300) : undefined,
      correctsId: typeof x.correctsId === "string" ? clampStr(x.correctsId, 60) : undefined,
    };
  }, 20_000);

  const returns = arr(d.returns, (x, i) => {
    const items = arr(
      x.items,
      (it, j) => ({
        id: clampStr(it.id, 60) || `rit-${j}`,
        productId: typeof it.productId === "string" ? it.productId : null,
        name: clampStr(it.name, 300),
        qty: clampNum(it.qty, 99_999_999) || 1,
        unit: clampStr(it.unit, 30) || "عدد",
        unitPrice: clampNum(it.unitPrice),
        total: clampNum(it.total),
      }),
      1000
    );
    if (items.length === 0) return null;
    return {
      id: clampStr(x.id, 60) || `ret-${i}`,
      number: clampStr(x.number, 20) || String(i + 1),
      invoiceId: clampStr(x.invoiceId, 60),
      invoiceNumber: clampStr(x.invoiceNumber, 20),
      customerId: typeof x.customerId === "string" ? x.customerId : null,
      customerName: clampStr(x.customerName, 200),
      warehouseId: clampStr(x.warehouseId, 60) || warehouses[0].id,
      items,
      total: clampNum(x.total),
      reason: ["damaged", "mismatch", "customer", "other"].includes(String(x.reason))
        ? (x.reason as ReturnDoc["reason"])
        : ("other" as const),
      restock: clampBool(x.restock, true),
      refundMethod: ["cash", "card", "credit"].includes(String(x.refundMethod))
        ? (x.refundMethod as ReturnDoc["refundMethod"])
        : ("cash" as const),
      refundAmount: clampNum(x.refundAmount),
      note: clampStr(x.note, 2000),
      createdAt: clampNum(x.createdAt, Date.now() + 86_400_000) || Date.now(),
      /* تعویض کالا */
      exchangeItems: arr(
        x.exchangeItems,
        (ex, k) => {
          const qty = clampNum(ex.qty, 99_999_999) || 1;
          const unitPrice = clampNum(ex.unitPrice);
          return {
            id: clampStr(ex.id, 60) || `ex-${k}`,
            productId: typeof ex.productId === "string" ? ex.productId : null,
            name: clampStr(ex.name, 300),
            qty,
            unit: clampStr(ex.unit, 30) || "عدد",
            unitPrice,
            total: Math.max(0, Math.round(qty * unitPrice)),
          };
        },
        1000
      ),
      exchangeTotal: typeof x.exchangeTotal === "number" ? clampNum(x.exchangeTotal, 1_000_000_000_000) : undefined,
      netSettlement: typeof x.netSettlement === "number" ? clampNum(x.netSettlement, 1_000_000_000_000) : undefined,
    };
  }, 20_000);

  const data: ProData = {
    profile,
    categories,
    products,
    customers,
    suppliers,
    warehouses,
    invoices,
    purchases,
    returns,
    transfers: [],
    countSessions: [],
    checks: arr(d.checks, (x, i) => ({
      id: clampStr(x.id, 60) || `chk-${i}`,
      number: clampStr(x.number, 20) || String(i + 1),
      kind: x.kind === "paid" ? ("paid" as const) : ("received" as const),
      amount: clampNum(x.amount),
      checkNumber: clampStr(x.checkNumber, 30),
      bankName: clampStr(x.bankName, 60),
      issueDate: clampNum(x.issueDate, Date.now() + 86_400_000) || Date.now(),
      dueDate: clampNum(x.dueDate, Date.now() + 3_650 * 86_400_000) || Date.now(),
      partyName: clampStr(x.partyName, 200),
      partyId: typeof x.partyId === "string" ? x.partyId : null,
      accountId: typeof x.accountId === "string" ? x.accountId : null,
      status: ["open", "cleared", "bounced", "canceled"].includes(String(x.status))
        ? (x.status as "open" | "cleared" | "bounced" | "canceled")
        : ("open" as const),
      invoiceId: typeof x.invoiceId === "string" ? x.invoiceId : null,
      purchaseId: typeof x.purchaseId === "string" ? x.purchaseId : null,
      note: clampStr(x.note, 500),
      clearedAt: typeof x.clearedAt === "number" ? x.clearedAt : null,
      createdAt: clampNum(x.createdAt, Date.now() + 86_400_000) || Date.now(),
    })),
    installments: arr(d.installments, (x, i) => ({
      id: clampStr(x.id, 60) || `inst-${i}`,
      number: clampStr(x.number, 20) || String(i + 1),
      invoiceId: clampStr(x.invoiceId, 60),
      invoiceNumber: clampStr(x.invoiceNumber, 20),
      customerId: typeof x.customerId === "string" ? x.customerId : null,
      customerName: clampStr(x.customerName, 200),
      total: clampNum(x.total),
      count: clampNum(x.count, 360) || 2,
      perAmount: clampNum(x.perAmount),
      dueDates:
        Array.isArray(x.dueDates) && x.dueDates.length <= 360
          ? (x.dueDates.filter((v) => typeof v === "number") as number[])
          : [],
      paidAmount: clampNum(x.paidAmount),
      status: x.status === "settled" ? ("settled" as const) : ("open" as const),
      note: clampStr(x.note, 500),
      createdAt: clampNum(x.createdAt, Date.now() + 86_400_000) || Date.now(),
    })),
    users: arr(d.users, (x, i) => ({
      id: clampStr(x.id, 60) || `user-${i}`,
      name: clampStr(x.name, 100) || `کاربر ${i + 1}`,
      role: ["owner", "manager", "sales", "warehouse", "accountant", "custom"].includes(String(x.role))
        ? (x.role as UserRow["role"])
        : ("custom" as const),
      pin: clampStr(x.pin, 6),
      permissions: Array.isArray(x.permissions)
        ? (x.permissions.filter((p) => typeof p === "string").slice(0, 20) as UserRow["permissions"])
        : [],
      active: clampBool(x.active, true),
      createdAt: clampNum(x.createdAt, Date.now() + 86_400_000) || Date.now(),
    })),
    activityLog: arr(d.activityLog, (x, i) => ({
      id: clampStr(x.id, 60) || `act-${i}`,
      at: clampNum(x.at, Date.now() + 86_400_000) || Date.now(),
      userName: clampStr(x.userName, 100) || "مدیر",
      action: clampStr(x.action, 100) || "رویداد",
      detail: clampStr(x.detail, 400),
    })),
    accounts: arr(d.accounts, (x, i) => ({
      id: clampStr(x.id, 60) || `acc-${i}`,
      name: clampStr(x.name, 120) || `حساب ${i + 1}`,
      type: x.type === "bank" ? ("bank" as const) : ("cash" as const),
      bankName: clampStr(x.bankName, 60),
      cardNumber: clampStr(x.cardNumber, 20),
      accountNumber: clampStr(x.accountNumber, 25),
      sheba: clampStr(x.sheba, 26),
      note: clampStr(x.note, 300),
      createdAt: clampNum(x.createdAt, Date.now() + 86_400_000) || Date.now(),
    })),
    transactions: arr(d.transactions, (x, i) => ({
      id: clampStr(x.id, 60) || `tx-${i}`,
      accountId: clampStr(x.accountId, 60) || "",
      type: x.type === "out" ? ("out" as const) : ("in" as const),
      amount: clampNum(x.amount),
      category: clampStr(x.category, 60) || "سایر",
      description: clampStr(x.description, 500),
      refType: ["invoice", "purchase", "return", "void", "check", "installment"].includes(String(x.refType))
        ? (x.refType as "invoice" | "purchase" | "return" | "void" | "check" | "installment")
        : ("manual" as const),
      refId: clampStr(x.refId, 60),
      date: clampNum(x.date, Date.now() + 86_400_000) || Date.now(),
      createdAt: clampNum(x.createdAt, Date.now() + 86_400_000) || Date.now(),
    })),
    stockMovements: arr(d.stockMovements, (x, i) => ({
      id: clampStr(x.id, 60) || `mv-${i}`,
      productId: clampStr(x.productId, 60),
      productName: clampStr(x.productName, 200),
      warehouseId: clampStr(x.warehouseId, 60) || "",
      warehouseName: clampStr(x.warehouseName, 120),
      type: (typeof x.type === "string" && x.type in {initial:1,purchase_in:1,sale_out:1,return_in:1,return_out:1,transfer_out:1,transfer_in:1,manual_in:1,manual_out:1,void_in:1,void_out:1,adjust:1}
        ? x.type
        : "manual_in") as StockMovement["type"],
      qty: clampNum(x.qty, 99_999_999) || 1,
      signed: clampNum(x.signed, 99_999_999) === x.signed ? x.signed : 0,
      unitCost: clampNum(x.unitCost),
      refType: ["invoice","purchase","return","transfer","adjust","manual","void","initial"].includes(String(x.refType))
        ? (x.refType as StockMovement["refType"])
        : ("manual" as const),
      refId: clampStr(x.refId, 60),
      refLabel: clampStr(x.refLabel, 120),
      note: clampStr(x.note, 500),
      createdAt: clampNum(x.createdAt, Date.now() + 86_400_000) || Date.now(),
    })),
    priceChanges: arr(d.priceChanges, (x, i) => ({
      id: clampStr(x.id, 60) || `pc-${i}`,
      productId: clampStr(x.productId, 60),
      productName: clampStr(x.productName, 200),
      oldPrice: clampNum(x.oldPrice),
      newPrice: clampNum(x.newPrice),
      kind: x.kind === "purchase" ? ("purchase" as const) : ("sale" as const),
      createdAt: clampNum(x.createdAt, Date.now() + 86_400_000) || Date.now(),
    })),
  };

  return { data };
}

/* ---------------- مهاجرت از فروش‌یار اندروید ---------------- */

export interface MobileBackupRaw {
  app: string;
  schema: number;
  exportedAt: number;
  data: {
    profile: Record<string, unknown>;
    products: unknown[];
    customers: unknown[];
    invoices: unknown[];
    returns?: unknown[];
    stockMovements?: unknown[];
    priceChanges?: unknown[];
  };
}

/** تشخیص فایل پشتیبان نسخه اندروید */
export function looksLikeMobileBackup(raw: unknown): boolean {
  if (!raw || typeof raw !== "object") return false;
  const obj = raw as Record<string, unknown>;
  return obj.app === "froshyar" && typeof obj.data === "object";
}

/** تبدیل داده فروش‌یار اندروید به داده فروش‌یار */
export function mapMobileToPro(raw: MobileBackupRaw): { data: ProData; summary: string } | string {
  const d = raw.data;
  const mp = (d.profile ?? {}) as Record<string, unknown>;

  const warehouses = [{ id: "wh-main", name: "انبار اصلی", note: "مهاجرت از نسخه اندروید", isDefault: true, createdAt: Date.now() }];

  const profile: Profile = {
    ...defaultProfile,
    name: clampStr(mp.name, 100),
    businessName: clampStr(mp.businessName, 120),
    businessPhone: clampStr(mp.businessPhone, 15),
    businessAddress: clampStr(mp.businessAddress, 300),
    avatar: clampStr(mp.avatar, 1_500_000),
    logo: clampStr(mp.logo, 1_500_000),
    stamp: clampStr(mp.stamp, 1_500_000),
    signature: clampStr(mp.signature, 1_500_000),
    cardNumber: clampStr(mp.cardNumber, 20),
    accountNumber: clampStr(mp.accountNumber, 25),
    sheba: clampStr(mp.sheba, 26),
    bankName: clampStr(mp.bankName, 60),
    accountHolder: clampStr(mp.accountHolder, 120),
    nationalId: clampStr(mp.nationalId, 10),
    currency: mp.currency === "rial" ? "rial" : "toman",
    taxEnabled: clampBool(mp.taxEnabled, false),
    taxRate: clampNum(mp.taxRate, 100) || 10,
    invoiceStart: clampNum(mp.invoiceStart, 1_000_000) || 1,
    footerThanks: clampStr(mp.footerThanks, 200) || "با تشکر از اعتماد شما",
    footerNote: clampStr(mp.footerNote, 300),
    theme: (["green", "purple", "pink", "orange", "turquoise", "gold"].includes(String(mp.theme))
      ? mp.theme
      : "green") as Profile["theme"],
    dark: clampBool(mp.dark, false),
    onboarded: true,
  };

  const products: Product[] = arrSafe(d.products, (x, i) => ({
    id: clampStr(x.id, 60) || `prod-${i}`,
    name: clampStr(x.name, 200),
    code: "",
    categoryId: null,
    type: x.type === "service" ? ("service" as const) : ("goods" as const),
    unit: clampStr(x.unit, 30) || "عدد",
    purchasePrice: 0,
    salePrice: clampNum(x.price),
    minStock: clampNum(x.minStock, 9_999_999),
    maxStock: 0,
    image: "",
    note: "",
    active: true,
    createdAt: clampNum(x.createdAt, Date.now() + 86_400_000) || Date.now(),
  }));

  const customers: Customer[] = arrSafe(d.customers, (x, i) => ({
    id: clampStr(x.id, 60) || `cust-${i}`,
    name: clampStr(x.name, 200),
    phone: clampStr(x.phone, 15),
    address: clampStr(x.address, 500),
    postalCode: clampStr(x.postalCode, 10),
    sheba: clampStr(x.sheba, 24),
    nationalId: "",
    creditLimit: 0,
    redeemedPoints: 0,
    note: "",
    createdAt: clampNum(x.createdAt, Date.now() + 86_400_000) || Date.now(),
  }));

  const invoices: Invoice[] = arrSafe(d.invoices, (x, i) => {
    const items = arrSafe(x.items, (it, j) => {
      const qty = clampNum(it.qty, 99_999_999) || 1;
      const price = clampNum(it.price);
      return {
        id: clampStr(it.id, 60) || `it-${j}`,
        productId: typeof it.productId === "string" ? it.productId : null,
        name: clampStr(it.name, 300),
        qty,
        unit: clampStr(it.unit, 30) || "عدد",
        unitPrice: price,
        discountType: "amount" as const,
        discountValue: 0,
        total: Math.round(qty * price),
      };
    });
    if (items.length === 0) return null;
    const createdAt = clampNum(x.createdAt, Date.now() + 86_400_000) || Date.now();
    const paid = clampNum(x.paidAmount);
    return {
      id: clampStr(x.id, 60) || `inv-${i}`,
      number: clampStr(x.number, 20) || String(i + 1),
      type: "sale" as const,
      customerId: null,
      customerName: clampStr(x.customerName, 200),
      customerPhone: clampStr(x.customerPhone, 15),
      customerAddress: clampStr(x.customerAddress, 500),
      customerPostalCode: clampStr(x.customerPostalCode, 10),
      customerSheba: clampStr(x.customerSheba, 24),
      warehouseId: "wh-main",
      items,
      discountType: x.discountType === "percent" ? ("percent" as const) : ("amount" as const),
      discountValue: clampNum(x.discountValue),
      taxEnabled: clampBool(x.taxEnabled, false),
      taxRate: clampNum(x.taxRate, 100),
      shipping: 0,
      payments: paid > 0
        ? [
            {
              id: `pay-${i}`,
              method: "cash" as const,
              amount: paid,
              accountId: null,
              date: createdAt,
              note: "مهاجرت از نسخه اندروید",
            },
          ]
        : [],
      issueDate: createdAt,
      dueDate: null,
      note: clampStr(x.note, 2000),
      createdAt,
      updatedAt: createdAt,
    };
  });

  const returns: ReturnDoc[] = arrSafe(d.returns ?? [], (x, i) => {
    const items = arrSafe(x.items, (it, j) => ({
      id: clampStr(it.id, 60) || `rit-${j}`,
      productId: typeof it.productId === "string" ? it.productId : null,
      name: clampStr(it.name, 300),
      qty: clampNum(it.qty, 99_999_999) || 1,
      unit: clampStr(it.unit, 30) || "عدد",
      unitPrice: clampNum(it.price),
      total: clampNum(it.price) * (clampNum(it.qty, 99_999_999) || 1),
    }));
    if (items.length === 0) return null;
    const createdAt = clampNum(x.createdAt, Date.now() + 86_400_000) || Date.now();
    return {
      id: clampStr(x.id, 60) || `ret-${i}`,
      number: clampStr(x.number, 20) || String(i + 1),
      invoiceId: clampStr(x.invoiceId, 60),
      invoiceNumber: clampStr(x.invoiceNumber, 20),
      customerId: null,
      customerName: clampStr(x.customerName, 200),
      warehouseId: "wh-main",
      items,
      total: items.reduce((s, it) => s + it.total, 0),
      reason: ["damaged", "mismatch", "customer", "other"].includes(String(x.reason))
        ? (x.reason as ReturnDoc["reason"])
        : ("other" as const),
      restock: clampBool(x.restock, true),
      refundMethod: ["cash", "card", "credit"].includes(String(x.refundMethod))
        ? (x.refundMethod as ReturnDoc["refundMethod"])
        : ("cash" as const),
      refundAmount: 0,
      note: clampStr(x.note, 2000),
      createdAt,
    };
  });

  const movementTypeMap: Record<string, StockMovement["type"]> = {
    initial: "initial",
    in: "manual_in",
    out: "manual_out",
    invoice_out: "sale_out",
    return_in: "return_in",
    adjust: "adjust",
  };

  const stockMovements: StockMovement[] = arrSafe(d.stockMovements ?? [], (x, i) => ({
    id: clampStr(x.id, 60) || `mv-${i}`,
    productId: clampStr(x.productId, 60),
    productName: clampStr(x.productName, 200),
    warehouseId: "wh-main",
    warehouseName: "انبار اصلی",
    type: movementTypeMap[String(x.type)] ?? "manual_in",
    qty: clampNum(x.qty, 99_999_999) || 1,
    signed: clampNum(x.signed, 99_999_999) === x.signed ? x.signed : clampNum(x.qty, 99_999_999),
    unitCost: 0,
    refType: "manual",
    refId: clampStr(x.refId, 60),
    refLabel: clampStr(x.refLabel, 120),
    note: clampStr(x.note, 500),
    createdAt: clampNum(x.createdAt, Date.now() + 86_400_000) || Date.now(),
  }));

  const priceChanges: PriceChange[] = arrSafe(d.priceChanges ?? [], (x, i) => ({
    id: clampStr(x.id, 60) || `pc-${i}`,
    productId: clampStr(x.productId, 60),
    productName: clampStr(x.productName, 200),
    oldPrice: clampNum(x.oldPrice),
    newPrice: clampNum(x.newPrice),
    kind: "sale" as const,
    createdAt: clampNum(x.createdAt, Date.now() + 86_400_000) || Date.now(),
  }));

  const data: ProData = {
    profile,
    categories: [],
    products,
    customers,
    suppliers: [],
    warehouses,
    invoices,
    purchases: [],
    returns,
    transfers: [],
    countSessions: [],
    accounts: [],
    transactions: [],
    priceChanges,
    stockMovements,
    checks: [],
    installments: [],
    users: [],
    activityLog: [],
  };

  const summary = `مهاجرت انجام شد: ${faNum(products.length)} کالا، ${faNum(customers.length)} مشتری، ${faNum(
    invoices.length
  )} فاکتور، ${faNum(returns.length)} مرجوعی، ${faNum(stockMovements.length)} گردش انبار`;

  return { data, summary };
}

function arrSafe<T>(
  v: unknown,
  map: (x: Record<string, unknown>, i: number) => T | null,
  cap = 50_000
): T[] {
  return Array.isArray(v) && v.length <= cap
    ? v
        .slice(0, cap)
        .map((x, i) => map(x as Record<string, unknown>, i))
        .filter((x): x is T => x !== null)
    : [];
}

/** خواندن فایل پشتیبان (پرو یا اندروید) و بازگرداندن نتیجه تشخیص */
export async function readBackupFile(file: File): Promise<
  | { kind: "pro"; data: ProData }
  | { kind: "mobile"; data: ProData; summary: string }
  | { kind: "error"; message: string }
> {
  const text = await file.text();
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { kind: "error", message: "فایل قابل خواندن نیست — فرمت JSON معتبر نیست" };
  }
  if (looksLikeMobileBackup(raw)) {
    const mapped = mapMobileToPro(raw as MobileBackupRaw);
    if (typeof mapped === "string") return { kind: "error", message: mapped };
    return { kind: "mobile", data: mapped.data, summary: mapped.summary };
  }
  const valid = validateProBackup(raw);
  if (typeof valid === "string") return { kind: "error", message: valid };
  return { kind: "pro", data: valid.data };
}
