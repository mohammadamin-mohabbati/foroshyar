"use client";

/* پشتیبان‌گیری، بازیابی و ذخیره فایل روی دستگاه — با گزارش مسیر ذخیره */

import { Capacitor } from "@capacitor/core";
import { Filesystem, Directory } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import pkg from "../../package.json";
import {
  invoiceTotals,
  paymentStateOf,
  remainingOf,
  useStore,
  type Customer,
  type Invoice,
  type InvoiceItem,
  type PriceChange,
  type Product,
  type Profile,
  type ReturnDoc,
  type StockMovement,
} from "@/lib/store";
import { faNum, faMoney } from "@/lib/persian";

/* ---------------- ذخیره فایل (وب + اندروید) با گزارش مسیر ---------------- */

function downloadBlobWeb(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      const comma = result.indexOf(",");
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error("خطا در تبدیل فایل"));
    reader.readAsDataURL(blob);
  });
}

export interface SaveResult {
  status: "saved" | "shared" | "cancelled";
  /** مسیر کامل ذخیره فایل روی دستگاه — در حالت «shared» معلوم نیست */
  path?: string;
}

/** ذخیره فایل روی دستگاه — اندروید: Documents/ForoshYar، وب: دانلود مستقیم.
    اگر نوشتن روی اندروید مسدود بود، صفحه اشتراک‌گذاری باز می‌شود.
    مسیر ذخیره در خروجی برگردانده می‌شود تا در پیام کاربر نمایش داده شود. */
export async function saveToDevice(
  blob: Blob,
  fileName: string,
  dialogTitle = "ذخیره فایل"
): Promise<SaveResult> {
  if (Capacitor.isNativePlatform()) {
    const base64 = await blobToBase64(blob);
    try {
      await Filesystem.writeFile({
        path: `ForoshYar/${fileName}`,
        data: base64,
        // فایل‌های باینری (xlsx و …) بدون encoding نوشته می‌شوند — داده base64 خام
        directory: Directory.Documents,
        recursive: true,
      });
      return { status: "saved", path: `Documents/ForoshYar/${fileName}` };
    } catch (_) {
      try {
        const cached = await Filesystem.writeFile({
          path: fileName,
          data: base64,
          directory: Directory.Cache,
        });
        await Share.share({
          title: fileName,
          url: cached.uri,
          dialogTitle,
        });
        return { status: "shared" };
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e ?? "");
        if (/cancel/i.test(msg)) return { status: "cancelled" };
        throw e;
      }
    }
  }
  downloadBlobWeb(blob, fileName);
  return { status: "saved", path: fileName };
}

/* ---------------- نسخه پشتیبان JSON ---------------- */

export interface BackupFile {
  app: "froshyar";
  schema: number;
  version: string;
  exportedAt: string;
  data: {
    profile?: Partial<Profile>;
    products?: Product[];
    customers?: Customer[];
    invoices?: Invoice[];
    returns?: ReturnDoc[];
    stockMovements?: StockMovement[];
    priceChanges?: PriceChange[];
  };
}

const BACKUP_SCHEMA = 2;

export function buildBackup(): BackupFile {
  const s = useStore.getState();
  return {
    app: "froshyar",
    schema: BACKUP_SCHEMA,
    version: process.env.NEXT_PUBLIC_APP_VERSION || pkg.version,
    exportedAt: new Date().toISOString(),
    data: {
      profile: s.profile,
      products: s.products,
      customers: s.customers,
      invoices: s.invoices,
      returns: s.returns,
      stockMovements: s.stockMovements,
      priceChanges: s.priceChanges,
    },
  };
}

/** اعتبارسنجی فایل پشتیبان — خروجی: پیام خطا یا null */
export function validateBackup(raw: unknown): { data: BackupFile["data"] } | string {
  try {
    if (!raw || typeof raw !== "object") return "فایل پشتیبان معتبر نیست";
    const obj = raw as Record<string, unknown>;
    if (obj.app !== "froshyar") return "این فایل متعلق به فروش‌یار نیست";
    if (typeof obj.schema !== "number" || obj.schema > BACKUP_SCHEMA) {
      return "نسخه فایل پشتیبان جدیدتر از برنامه است؛ اول برنامه را به‌روزرسانی کنید";
    }
    const data = obj.data as BackupFile["data"] | undefined;
    if (!data || typeof data !== "object") return "فایل پشتیبان ناقص است";
    if (data.invoices && !Array.isArray(data.invoices)) return "فایل پشتیبان ناقص است";
    return { data: sanitizeBackupData(data) };
  } catch {
    return "خواندن فایل ممکن نشد";
  }
}

/* ---------------- پاک‌سازی امن داده‌های پشتیبان ----------------
   فایل پشتیبان ورودیِ نامعتبر (خراب، دستکاری‌شده یا از نسخه دیگر) نباید
   بتواند داده برنامه را خراب کند یا کلیدهای خطرناک (مثل __proto__)
   وارد ساختار کند. همه‌چیز با لیست سفید بازسازی می‌شود — هر فیلدی که
   نوع یا محدوده معتبر نداشته باشد حذف یا به پیش‌فرض برمی‌گردد. */

const MAX_TEXT = 300;
const MAX_NOTE = 1000;
const MAX_DATAURL = 1_500_000; // حدود ۱.۵ مگابایت برای هر تصویر
const MAX_ROWS = 10_000;

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

function asText(v: unknown, max = MAX_TEXT): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

function asDataUrl(v: unknown): string {
  return typeof v === "string" && v.startsWith("data:image/") && v.length <= MAX_DATAURL ? v : "";
}

function asNum(v: unknown, min: number, max: number, fallback = 0): number {
  const n = typeof v === "number" ? v : parseFloat(String(v ?? ""));
  if (!isFinite(n)) return fallback;
  return Math.min(Math.max(n, min), max);
}

function asBool(v: unknown, fallback = false): boolean {
  return typeof v === "boolean" ? v : fallback;
}

function asEnum<T extends string>(v: unknown, allowed: readonly T[], fallback: T): T {
  return typeof v === "string" && (allowed as readonly string[]).includes(v) ? (v as T) : fallback;
}

const THEMES_IDS = ["green", "purple", "pink", "orange", "turquoise", "gold"] as const;

function sanitizeProfile(raw: unknown): Partial<Profile> {
  if (!isObj(raw)) return {};
  return {
    name: asText(raw.name),
    businessName: asText(raw.businessName),
    businessPhone: asText(raw.businessPhone, 20),
    businessAddress: asText(raw.businessAddress, MAX_NOTE),
    avatar: asDataUrl(raw.avatar),
    logo: asDataUrl(raw.logo),
    stamp: asDataUrl(raw.stamp),
    signature: asDataUrl(raw.signature),
    cardNumber: asText(raw.cardNumber, 30),
    accountNumber: asText(raw.accountNumber, 30),
    sheba: asText(raw.sheba, 30),
    bankName: asText(raw.bankName, 50),
    accountHolder: asText(raw.accountHolder, 100),
    nationalId: asText(raw.nationalId, 12),
    shareCaption: asText(raw.shareCaption, 500),
    currency: asEnum(raw.currency, ["toman", "rial"] as const, "toman"),
    taxEnabled: asBool(raw.taxEnabled),
    taxRate: asNum(raw.taxRate, 0, 100, 10),
    invoiceStart: Math.max(1, Math.round(asNum(raw.invoiceStart, 1, 1_000_000, 1))),
    footerThanks: asText(raw.footerThanks, 200),
    footerNote: asText(raw.footerNote, 300),
    exportOrientation: asEnum(raw.exportOrientation, ["portrait", "landscape"] as const, "portrait"),
    theme: asEnum(raw.theme, THEMES_IDS, "green"),
    dark: asBool(raw.dark),
    onboarded: asBool(raw.onboarded),
  };
}

function sanitizeItem(raw: unknown): InvoiceItem | null {
  if (!isObj(raw)) return null;
  const name = asText(raw.name, 200);
  if (!name) return null;
  /* تخفیف جشنواره‌ای قلم — فقط وقتی مقدار معتبر دارد نگه داشته می‌شود */
  const rawDiscType = asEnum(raw.discountType, ["percent", "amount"] as const, "percent");
  const rawDiscValue = asNum(raw.discountValue, 0, 1e12, 0);
  const hasDisc = rawDiscValue > 0;
  return {
    id: asText(raw.id, 64) || crypto.randomUUID(),
    name,
    price: asNum(raw.price, 0, 1e12),
    qty: asNum(raw.qty, 0, 1e7, 1),
    unit: asText(raw.unit, 20),
    productId: asText(raw.productId, 64) || undefined,
    ...(hasDisc
      ? {
          discountType: rawDiscType,
          discountValue: rawDiscType === "percent" ? Math.min(100, rawDiscValue) : rawDiscValue,
        }
      : {}),
  };
}

function sanitizeInvoice(raw: unknown): Invoice | null {
  if (!isObj(raw)) return null;
  const items = Array.isArray(raw.items)
    ? (raw.items.slice(0, 500).map(sanitizeItem).filter(Boolean) as InvoiceItem[])
    : [];
  if (items.length === 0) return null; // فاکتور بدون قلم معتبر نیست
  return {
    id: asText(raw.id, 64) || crypto.randomUUID(),
    number: asText(raw.number, 20),
    customerName: asText(raw.customerName),
    customerPhone: asText(raw.customerPhone, 20),
    customerAddress: asText(raw.customerAddress, MAX_NOTE),
    customerPostalCode: asText(raw.customerPostalCode, 12),
    customerSheba: asText(raw.customerSheba, 26),
    items,
    discountType: asEnum(raw.discountType, ["percent", "amount"], "amount"),
    discountValue: asNum(raw.discountValue, 0, 1e12),
    taxEnabled: asBool(raw.taxEnabled),
    taxRate: asNum(raw.taxRate, 0, 100, 10),
    status: asEnum(raw.status, ["paid", "pending"], "pending"),
    paidAmount: asNum(raw.paidAmount, 0, 1e12),
    note: asText(raw.note, MAX_NOTE),
    createdAt: asNum(raw.createdAt, 0, Date.now() + 86_400_000, Date.now()),
  };
}

function sanitizeProduct(raw: unknown): Product | null {
  if (!isObj(raw)) return null;
  const name = asText(raw.name, 200);
  if (!name) return null;
  return {
    id: asText(raw.id, 64) || crypto.randomUUID(),
    name,
    price: asNum(raw.price, 0, 1e12),
    type: asEnum(raw.type, ["goods", "service"], "goods"),
    unit: asText(raw.unit, 20),
    minStock: Math.max(0, Math.round(asNum(raw.minStock, 0, 1e7, 0))),
    createdAt: asNum(raw.createdAt, 0, Date.now() + 86_400_000, Date.now()),
  };
}

function sanitizeCustomer(raw: unknown): Customer | null {
  if (!isObj(raw)) return null;
  const name = asText(raw.name, 200);
  if (!name) return null;
  return {
    id: asText(raw.id, 64) || crypto.randomUUID(),
    name,
    phone: asText(raw.phone, 20),
    address: asText(raw.address, MAX_NOTE),
    postalCode: asText(raw.postalCode, 12),
    sheba: asText(raw.sheba, 26),
    createdAt: asNum(raw.createdAt, 0, Date.now() + 86_400_000, Date.now()),
  };
}

const RETURN_REASONS = ["damaged", "mismatch", "customer", "other"] as const;
const REFUND_METHODS = ["cash", "card", "credit"] as const;
const MOVEMENT_TYPES = ["initial", "in", "out", "invoice_out", "return_in", "adjust"] as const;

function sanitizeReturnItem(raw: unknown): ReturnDoc["items"][number] | null {
  if (!isObj(raw)) return null;
  const name = asText(raw.name, 200);
  if (!name) return null;
  return {
    id: asText(raw.id, 64) || crypto.randomUUID(),
    name,
    price: asNum(raw.price, 0, 1e12),
    qty: asNum(raw.qty, 0, 1e7, 1),
    unit: asText(raw.unit, 20),
    productId: asText(raw.productId, 64) || undefined,
  };
}

function sanitizeReturn(raw: unknown): ReturnDoc | null {
  if (!isObj(raw)) return null;
  const items = Array.isArray(raw.items)
    ? (raw.items.slice(0, 500).map(sanitizeReturnItem).filter(Boolean) as ReturnDoc["items"])
    : [];
  if (items.length === 0) return null;
  return {
    id: asText(raw.id, 64) || crypto.randomUUID(),
    number: asText(raw.number, 20) || "1",
    invoiceId: asText(raw.invoiceId, 64),
    invoiceNumber: asText(raw.invoiceNumber, 20),
    customerName: asText(raw.customerName),
    items,
    total: asNum(raw.total, 0, 1e12),
    reason: asEnum(raw.reason, RETURN_REASONS, "other"),
    restock: asBool(raw.restock, true),
    refundMethod: asEnum(raw.refundMethod, REFUND_METHODS, "cash"),
    note: asText(raw.note, MAX_NOTE),
    createdAt: asNum(raw.createdAt, 0, Date.now() + 86_400_000, Date.now()),
  };
}

function sanitizeMovement(raw: unknown): StockMovement | null {
  if (!isObj(raw)) return null;
  const productName = asText(raw.productName, 200);
  if (!productName) return null;
  return {
    id: asText(raw.id, 64) || crypto.randomUUID(),
    productId: asText(raw.productId, 64),
    productName,
    type: asEnum(raw.type, MOVEMENT_TYPES, "adjust"),
    qty: asNum(raw.qty, 0, 1e7, 0),
    signed: Math.max(-1e7, Math.min(1e7, asNum(raw.signed, -1e7, 1e7, 0))),
    refType: raw.refType === "invoice" || raw.refType === "return" || raw.refType === "manual" ? raw.refType : undefined,
    refId: asText(raw.refId, 64) || undefined,
    refLabel: asText(raw.refLabel, 60) || undefined,
    note: asText(raw.note, MAX_NOTE),
    createdAt: asNum(raw.createdAt, 0, Date.now() + 86_400_000, Date.now()),
  };
}

function sanitizePriceChange(raw: unknown): PriceChange | null {
  if (!isObj(raw)) return null;
  const productName = asText(raw.productName, 200);
  if (!productName) return null;
  return {
    id: asText(raw.id, 64) || crypto.randomUUID(),
    productId: asText(raw.productId, 64),
    productName,
    oldPrice: asNum(raw.oldPrice, 0, 1e12),
    newPrice: asNum(raw.newPrice, 0, 1e12),
    source: "manual",
    createdAt: asNum(raw.createdAt, 0, Date.now() + 86_400_000, Date.now()),
  };
}

/** پاک‌سازی کامل داده پشتیبان — خروجی همیشه ساختار سالم */
function sanitizeBackupData(data: Record<string, unknown>): BackupFile["data"] {
  const arr = <T,>(v: unknown, fn: (x: unknown) => T | null, max = MAX_ROWS) =>
    Array.isArray(v) ? (v.slice(0, max).map(fn).filter(Boolean) as T[]) : undefined;
  return {
    profile: isObj(data.profile) ? sanitizeProfile(data.profile) : undefined,
    invoices: arr(data.invoices, sanitizeInvoice),
    products: arr(data.products, sanitizeProduct),
    customers: arr(data.customers, sanitizeCustomer),
    returns: arr(data.returns, sanitizeReturn),
    stockMovements: arr(data.stockMovements, sanitizeMovement, MAX_ROWS * 5),
    priceChanges: arr(data.priceChanges, sanitizePriceChange),
  };
}

export function backupFileName(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `ForoshYar-Backup-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.json`;
}

/* ---------------- متن تسویه‌حساب آماده ---------------- */

export interface CustomerBalance {
  name: string;
  phone: string;
  invoiceCount: number;
  totalSum: number;
  paidSum: number;
  remaining: number;
}

/** جمع فاکتورهای هر مشتری — بر اساس نام مشتری در فاکتورها */
export function computeBalances(
  customers: Customer[],
  invoices: Invoice[]
): CustomerBalance[] {
  const groups = new Map<string, Invoice[]>();
  for (const inv of invoices) {
    const key = (inv.customerName || "").trim() || "مشتری عمومی";
    const arr = groups.get(key) ?? [];
    arr.push(inv);
    groups.set(key, arr);
  }

  const names = new Set<string>([
    ...customers.map((c) => c.name.trim()),
    ...groups.keys(),
  ]);

  const list: CustomerBalance[] = [];
  for (const name of names) {
    const l = groups.get(name) ?? [];
    if (l.length === 0) continue; // مشتری بدون فاکتور در مانده‌حساب‌ها نمایش داده نمی‌شود
    const cust = customers.find((c) => c.name.trim() === name);
    const totalSum = l.reduce((s, inv) => s + invoiceTotals(inv).total, 0);
    const paidSum = l.reduce(
      (s, inv) =>
        s + Math.min(Math.max(inv.paidAmount ?? 0, 0), invoiceTotals(inv).total),
      0
    );
    list.push({
      name,
      phone: cust?.phone || l[0]?.customerPhone || "",
      invoiceCount: l.length,
      totalSum,
      paidSum,
      remaining: totalSum - paidSum,
    });
  }
  // بیشترین بدهی اول
  list.sort((a, b) => b.remaining - a.remaining || a.name.localeCompare(b.name, "fa"));
  return list;
}

/** متن پیام تسویه‌حساب — قابل ویرایش قبل از ارسال */
export function settlementMessage(
  b: CustomerBalance,
  profile: Profile
): string {
  const shop = profile.businessName.trim() || profile.name.trim() || "فروشگاه ما";
  return [
    `سلام ${b.name}؛`,
    "",
    `مانده حساب شما در ${shop}:`,
    `جمع فاکتورها (${faNum(b.invoiceCount)} فاکتور): ${faMoney(b.totalSum, profile.currency)}`,
    `پرداخت‌شده: ${faMoney(b.paidSum, profile.currency)}`,
    `مانده: ${faMoney(b.remaining, profile.currency)}`,
    "",
    "لطفاً جهت تسویه حساب اقدام بفرمایید.",
    "با تشکر",
  ].join("\n");
}

/** ارسال متن (پیام تسویه) — اندروید: منوی اشتراک، وب: Web Share/کلیپ‌بورد */
export async function shareText(text: string, title: string): Promise<"shared" | "copied" | "cancelled"> {
  if (Capacitor.isNativePlatform()) {
    try {
      await Share.share({ title, text, dialogTitle: title });
      return "shared";
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e ?? "");
      if (/cancel/i.test(msg)) return "cancelled";
      // خطای غیرلغو → کپی
    }
  } else if (navigator.share) {
    try {
      await navigator.share({ title, text });
      return "shared";
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return "cancelled";
      // خطا → کپی
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    return "copied";
  } catch {
    return "copied";
  }
}
