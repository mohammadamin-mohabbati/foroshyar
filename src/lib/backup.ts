"use client";

/* پشتیبان‌گیری، بازیابی و خروجی اکسل (CSV) + ذخیره فایل روی دستگاه */

import { Capacitor } from "@capacitor/core";
import { Filesystem, Directory } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { faDate, faMoney, faNum } from "@/lib/persian";
import {
  invoiceTotals,
  remainingOf,
  paymentStateOf,
  useStore,
  type Customer,
  type Invoice,
  type Profile,
  type Product,
} from "@/lib/store";

/* ---------------- ذخیره فایل (وب + اندروید) ---------------- */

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

/** ذخیره فایل روی دستگاه — اندروید: Documents/ForoshYar، وب: دانلود مستقیم.
    اگر نوشتن روی اندروید مسدود بود، صفحه اشتراک‌گذاری باز می‌شود. */
export async function saveToDevice(
  blob: Blob,
  fileName: string,
  dialogTitle = "ذخیره فایل"
): Promise<"saved" | "shared" | "cancelled"> {
  if (Capacitor.isNativePlatform()) {
    const base64 = await blobToBase64(blob);
    try {
      await Filesystem.writeFile({
        path: `ForoshYar/${fileName}`,
        data: base64,
        directory: Directory.Documents,
        recursive: true,
      });
      return "saved";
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
        return "shared";
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e ?? "");
        if (/cancel/i.test(msg)) return "cancelled";
        throw e;
      }
    }
  }
  downloadBlobWeb(blob, fileName);
  return "saved";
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
  };
}

const BACKUP_SCHEMA = 1;

export function buildBackup(): BackupFile {
  const s = useStore.getState();
  return {
    app: "froshyar",
    schema: BACKUP_SCHEMA,
    version: process.env.NEXT_PUBLIC_APP_VERSION || "1.1.1",
    exportedAt: new Date().toISOString(),
    data: {
      profile: s.profile,
      products: s.products,
      customers: s.customers,
      invoices: s.invoices,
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
    return { data };
  } catch {
    return "خواندن فایل ممکن نشد";
  }
}

export function backupFileName(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `ForoshYar-Backup-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.json`;
}

/* ---------------- خروجی CSV (اکسل) ---------------- */

/* فیلد CSV — اگر ویرگول/گیومه/خط جدید داشت داخل گیومه قرار می‌گیرد */
function csvField(v: unknown): string {
  const s = String(v ?? "");
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function csvJoin(rows: unknown[][]): string {
  return "\uFEFF" + rows.map((r) => r.map(csvField).join(",")).join("\r\n");
}

const PAY_STATE_LABEL: Record<string, string> = {
  paid: "تسویه شده",
  partial: "نیمه‌تسویه",
  pending: "در انتظار پرداخت",
};

/** خروجی CSV فاکتورها */
export function invoicesCsv(invoices: Invoice[], profile: Profile): Blob {
  const header = [
    "شماره فاکتور",
    "تاریخ (شمسی)",
    "تاریخ (میلادی)",
    "مشتری",
    "شماره تماس",
    "اقلام",
    "جمع اقلام",
    "تخفیف",
    "مالیات",
    "مبلغ نهایی",
    "پرداخت‌شده",
    "مانده",
    "وضعیت",
    "توضیحات",
  ];
  const rows: unknown[][] = [header];
  const sorted = [...invoices].sort((a, b) => a.createdAt - b.createdAt);
  for (const inv of sorted) {
    const t = invoiceTotals(inv);
    const paid = Math.min(Math.max(inv.paidAmount ?? 0, 0), t.total);
    const items = inv.items
      .map((it) => `${it.name} × ${faNum(it.qty)}`)
      .join(" | ");
    rows.push([
      inv.number,
      faDate(inv.createdAt),
      new Date(inv.createdAt).toISOString().slice(0, 10),
      inv.customerName || "مشتری عمومی",
      inv.customerPhone || "",
      items,
      t.subtotal,
      t.discount,
      t.tax,
      t.total,
      paid,
      remainingOf(inv),
      PAY_STATE_LABEL[paymentStateOf(inv)] ?? "",
      inv.note || "",
    ]);
  }
  const name = `ForoshYar-Invoices-${new Date().toISOString().slice(0, 10)}.csv`;
  return new Blob([csvJoin(rows)], { type: "text/csv;charset=utf-8" });
}

/** خروجی CSV مشتریان به‌همراه مانده حساب */
export function customersCsv(
  customers: Customer[],
  invoices: Invoice[],
  profile: Profile
): Blob {
  const header = [
    "نام مشتری",
    "شماره تماس",
    "تعداد فاکتور",
    "جمع فاکتورها",
    "جمع پرداخت‌شده",
    "مانده حساب",
    "اولین فاکتور",
    "آخرین فاکتور",
  ];
  const rows: unknown[][] = [header];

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
  for (const name of names) {
    const list = groups.get(name) ?? [];
    const cust = customers.find((c) => c.name.trim() === name);
    const sorted = [...list].sort((a, b) => a.createdAt - b.createdAt);
    const totalSum = list.reduce((s, inv) => s + invoiceTotals(inv).total, 0);
    const paidSum = list.reduce(
      (s, inv) =>
        s + Math.min(Math.max(inv.paidAmount ?? 0, 0), invoiceTotals(inv).total),
      0
    );
    rows.push([
      name,
      cust?.phone || "",
      list.length,
      totalSum,
      paidSum,
      totalSum - paidSum,
      sorted.length ? faDate(sorted[0].createdAt) : "",
      sorted.length ? faDate(sorted[sorted.length - 1].createdAt) : "",
    ]);
  }
  const fname = `ForoshYar-Customers-${new Date().toISOString().slice(0, 10)}.csv`;
  return new Blob([csvJoin(rows)], { type: "text/csv;charset=utf-8" });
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
    `سلام ${b.name} عزیز`,
    "",
    `مانده حساب شما در ${shop}:`,
    `جمع فاکتورها (${faNum(b.invoiceCount)} فاکتور): ${faMoney(b.totalSum, profile.currency)}`,
    `پرداخت‌شده: ${faMoney(b.paidSum, profile.currency)}`,
    `مانده: ${faMoney(b.remaining, profile.currency)}`,
    "",
    "لطفاً جهت تسویه حساب اقدام بفرمایید.",
    "با تشکر 🙏",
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
