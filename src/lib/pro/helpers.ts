"use client";

/* فروش‌یار پرو — توابع محاسباتی مشترک
   جمع فاکتور، موجودی، مانده حساب، باشگاه مشتریان، سود و سری‌های نمودار */

import { faMoney, faNum } from "@/lib/persian";
import { jalaliMonthKey, FA_MONTHS, toJalali } from "./jalali";
import type {
  CashTransaction,
  Customer,
  Invoice,
  InvoiceItem,
  PriceChange,
  Product,
  Purchase,
  ReturnDoc,
  StockMovement,
  Supplier,
  Profile,
  Currency,
} from "./types";
import { loyaltyLevelOf } from "./types";

/* نوع کمکی — هر سندی که اقلام و تخفیف/مالیات دارد (فروش با unitPrice، خرید با unitCost) */
export interface DocLike {
  items: { qty: number; total: number }[];
  discountType: "percent" | "amount";
  discountValue: number;
  taxEnabled: boolean;
  taxRate: number;
  shipping: number;
}

export interface DocTotals {
  itemsGross: number; // جمع خام اقلام
  itemsDiscount: number; // جمع تخفیف اقلام
  subtotal: number; // پس از تخفیف اقلام
  invoiceDiscount: number; // تخفیف فاکتور
  taxable: number;
  tax: number;
  shipping: number;
  total: number; // مبلغ نهایی
}

/** جمع قلم پیش از تخفیف */
export function itemGross(item: Pick<InvoiceItem, "qty" | "unitPrice">): number {
  return Math.max(0, Math.round(item.qty * item.unitPrice));
}

/** تخفیف یک قلم (درصدی یا مبلغی — سقف تا جمع قلم) */
export function itemDiscount(item: Pick<InvoiceItem, "qty" | "unitPrice" | "discountType" | "discountValue">): number {
  const gross = itemGross(item);
  if (!item.discountValue || item.discountValue <= 0) return 0;
  const d =
    item.discountType === "percent"
      ? Math.round((gross * Math.min(item.discountValue, 100)) / 100)
      : Math.min(item.discountValue, gross);
  return d;
}

/** جمع نهایی یک قلم پس از تخفیف */
export function itemTotal(item: Pick<InvoiceItem, "qty" | "unitPrice" | "discountType" | "discountValue">): number {
  return itemGross(item) - itemDiscount(item);
}

/** محاسبه کامل جمع هر سند فروش/خرید */
export function docTotals(doc: DocLike): DocTotals {
  let itemsGross = 0;
  let itemsDiscount = 0;
  for (const it of doc.items) {
    const price =
      (it as { unitPrice?: number }).unitPrice ??
      (it as { unitCost?: number }).unitCost ??
      0;
    const gross = Math.max(0, Math.round(it.qty * price));
    itemsGross += gross;
    let disc = 0;
    const total = typeof (it as { total?: number }).total === "number"
      ? (it as { total?: number }).total as number
      : null;
    if (total !== null && total >= 0 && total <= gross) {
      disc = gross - total;
    } else {
      disc = 0;
    }
    itemsDiscount += disc;
  }
  const subtotal = itemsGross - itemsDiscount;
  let invoiceDiscount = 0;
  if (doc.discountValue > 0) {
    invoiceDiscount =
      doc.discountType === "percent"
        ? Math.round((subtotal * Math.min(doc.discountValue, 100)) / 100)
        : Math.min(doc.discountValue, subtotal);
  }
  const taxable = Math.max(0, subtotal - invoiceDiscount);
  const tax = doc.taxEnabled
    ? Math.round((taxable * Math.min(doc.taxRate, 100)) / 100)
    : 0;
  const shipping = Math.max(0, Math.round(doc.shipping || 0));
  const total = taxable + tax + shipping;
  return { itemsGross, itemsDiscount, subtotal, invoiceDiscount, taxable, tax, shipping, total };
}

export function invoiceTotals(inv: DocLike): DocTotals {
  return docTotals(inv);
}

/* ---------------- پرداخت و مانده ---------------- */

export function paidTotal(doc: { payments: { amount: number }[] }): number {
  return doc.payments.reduce((s, p) => s + Math.max(0, p.amount), 0);
}

export type PaymentState = "paid" | "partial" | "pending" | "quotation";

export function paymentStateOf(inv: Invoice): PaymentState {
  if (inv.type === "quotation") return "quotation";
  const total = invoiceTotals(inv).total;
  const paid = paidTotal(inv);
  if (paid <= 0) return "pending";
  if (paid >= total) return "paid";
  return "partial";
}

export function remainingOf(inv: Invoice): number {
  if (inv.type === "quotation") return 0;
  return Math.max(0, invoiceTotals(inv).total - paidTotal(inv));
}

export function purchaseRemaining(p: Purchase): number {
  return Math.max(0, invoiceTotals(p).total - paidTotal(p));
}

export const PAY_STATE_LABEL: Record<PaymentState, string> = {
  paid: "تسویه شده",
  partial: "نیمه‌تسویه",
  pending: "در انتظار تسویه",
  quotation: "پیش‌فاکتور",
};

/* ---------------- انبار ---------------- */

/** موجودی کالا در یک انبار (null = همه انبارها) */
export function stockOf(
  productId: string,
  warehouseId: string | null,
  movements: StockMovement[]
): number {
  let sum = 0;
  for (const m of movements) {
    if (m.productId !== productId) continue;
    if (warehouseId && m.warehouseId !== warehouseId) continue;
    sum += m.signed;
  }
  return sum;
}

export type StockStatus = "ok" | "low" | "out" | "high" | "no";

export interface StockInfo {
  stock: number;
  status: StockStatus;
}

export function stockInfoOf(
  product: Product,
  stock: number
): StockInfo {
  if (product.type !== "goods") return { stock, status: "no" };
  if (product.minStock > 0) {
    if (stock <= 0) return { stock, status: "out" };
    if (stock <= product.minStock) return { stock, status: "low" };
  }
  if (product.maxStock > 0 && stock >= product.maxStock) return { stock, status: "high" };
  return { stock, status: "ok" };
}

export const STOCK_STATUS_LABEL: Record<StockStatus, string> = {
  ok: "نرمال",
  low: "کمبود موجودی",
  out: "تمام‌شده",
  high: "بیش از سقف",
  no: "—",
};

/* ---------------- مشتریان و باشگاه ---------------- */

export interface CustomerStat {
  customer: Customer;
  invoiceCount: number;
  totalPurchases: number;
  paid: number;
  outstanding: number;
  firstPurchase: number | null;
  lastPurchase: number | null;
  points: number; // امتیاز کل کسب‌شده
  availablePoints: number; // پس از کسر مصرف‌شده
  level: ReturnType<typeof loyaltyLevelOf>;
  creditLimitExceeded: boolean;
}

export function customerStats(
  customers: Customer[],
  invoices: Invoice[],
  returns: ReturnDoc[],
  profile: Profile
): Map<string, CustomerStat> {
  const map = new Map<string, CustomerStat>();
  for (const c of customers) {
    map.set(c.id, {
      customer: c,
      invoiceCount: 0,
      totalPurchases: 0,
      paid: 0,
      outstanding: 0,
      firstPurchase: null,
      lastPurchase: null,
      points: 0,
      availablePoints: 0,
      level: loyaltyLevelOf(0),
      creditLimitExceeded: false,
    });
  }
  for (const inv of invoices) {
    if (inv.type !== "sale" || !inv.customerId) continue;
    const st = map.get(inv.customerId);
    if (!st) continue;
    const t = invoiceTotals(inv).total;
    st.invoiceCount += 1;
    st.totalPurchases += t;
    st.paid += paidTotal(inv);
    st.outstanding += remainingOf(inv);
    if (st.firstPurchase === null || inv.issueDate < st.firstPurchase) st.firstPurchase = inv.issueDate;
    if (st.lastPurchase === null || inv.issueDate > st.lastPurchase) st.lastPurchase = inv.issueDate;
  }
  /* مرجوعی اعتباری مانده مشتری را کم می‌کند */
  for (const r of returns) {
    if (!r.customerId || r.refundMethod !== "credit") continue;
    const st = map.get(r.customerId);
    if (!st) continue;
    st.outstanding = Math.max(0, st.outstanding - r.refundAmount);
  }
  for (const st of map.values()) {
    st.points = Math.floor(st.totalPurchases / Math.max(1, profile.loyaltyPer));
    st.availablePoints = Math.max(0, st.points - st.customer.redeemedPoints);
    st.level = loyaltyLevelOf(st.invoiceCount);
    st.creditLimitExceeded =
      st.customer.creditLimit > 0 && st.outstanding > st.customer.creditLimit;
  }
  return map;
}

export interface LedgerEntry {
  date: number;
  kind: "invoice" | "payment" | "credit_return";
  label: string;
  amount: number; // افزایش بدهی +
  paid: number; // کاهش بدهی −
  balance: number;
}

/** دفتر حساب مشتری — بدهی مثبت یعنی مشتری بدهکار است */
export function customerLedger(
  customerId: string,
  invoices: Invoice[],
  returns: ReturnDoc[]
): { entries: LedgerEntry[]; balance: number } {
  const raw: { date: number; kind: LedgerEntry["kind"]; label: string; amount: number; paid: number }[] = [];
  for (const inv of invoices) {
    if (inv.type !== "sale" || inv.customerId !== customerId) continue;
    const t = invoiceTotals(inv).total;
    raw.push({
      date: inv.issueDate,
      kind: "invoice",
      label: `فاکتور فروش ${faNum(Number(inv.number) || 0)}`,
      amount: t,
      paid: 0,
    });
    for (const p of inv.payments) {
      if (p.amount <= 0) continue;
      raw.push({
        date: p.date || inv.issueDate,
        kind: "payment",
        label: `دریافت ${p.note ? `(${p.note})` : ""}`.trim(),
        amount: 0,
        paid: p.amount,
      });
    }
  }
  for (const r of returns) {
    if (r.customerId !== customerId || r.refundMethod !== "credit") continue;
    raw.push({
      date: r.createdAt,
      kind: "credit_return",
      label: `مرجوعی ${faNum(Number(r.number) || 0)} — عودت اعتباری`,
      amount: 0,
      paid: r.refundAmount,
    });
  }
  raw.sort((a, b) => a.date - b.date);
  let balance = 0;
  const entries = raw.map((e) => {
    balance += e.amount - e.paid;
    return { ...e, balance };
  });
  return { entries, balance: Math.round(balance) };
}

/* ---------------- تأمین‌کنندگان ---------------- */

export interface SupplierStat {
  supplier: Supplier;
  purchaseCount: number;
  totalPurchases: number;
  paid: number;
  payable: number;
  lastPurchase: number | null;
}

export function supplierStats(
  suppliers: Supplier[],
  purchases: Purchase[]
): Map<string, SupplierStat> {
  const map = new Map<string, SupplierStat>();
  for (const sp of suppliers) {
    map.set(sp.id, {
      supplier: sp,
      purchaseCount: 0,
      totalPurchases: 0,
      paid: 0,
      payable: 0,
      lastPurchase: null,
    });
  }
  for (const p of purchases) {
    if (!p.supplierId) continue;
    const st = map.get(p.supplierId);
    if (!st) continue;
    st.purchaseCount += 1;
    st.totalPurchases += invoiceTotals(p).total;
    st.paid += paidTotal(p);
    st.payable += purchaseRemaining(p);
    if (st.lastPurchase === null || p.issueDate > st.lastPurchase) st.lastPurchase = p.issueDate;
  }
  return map;
}

/* ---------------- صندوق ---------------- */

export function accountBalance(accountId: string, transactions: CashTransaction[]): number {
  let sum = 0;
  for (const t of transactions) {
    if (t.accountId !== accountId) continue;
    sum += t.type === "in" ? t.amount : -t.amount;
  }
  return sum;
}

export function totalCashBalance(transactions: CashTransaction[]): number {
  return transactions.reduce((s, t) => s + (t.type === "in" ? t.amount : -t.amount), 0);
}

/* ---------------- سود ---------------- */

/** سود ناویژه یک فاکتور بر اساس قیمت خرید فعلی کالاها */
export function invoiceProfit(inv: Invoice, products: Product[]): number {
  if (inv.type !== "sale") return 0;
  let profit = 0;
  for (const item of inv.items) {
    if (!item.productId) continue;
    const p = products.find((x) => x.id === item.productId);
    if (!p || p.type !== "goods") continue;
    profit += (item.unitPrice - p.purchasePrice) * item.qty;
  }
  return Math.round(profit);
}

/** سود ناویژه یک فاکتور خرید (برای گزارش‌ها استفاده نمی‌شود — صفر) */
export function purchaseProfit(): number {
  return 0;
}

/* ---------------- سری‌های نمودار ---------------- */

export interface SeriesPoint {
  key: string;
  label: string;
  value: number;
}

/** فروش N ماه اخیر با کلید ماه شمسی */
export function monthlySeries(
  docs: { issueDate: number; total: number }[],
  now: Date,
  months = 6
): SeriesPoint[] {
  const cur = toJalali(now);
  const buckets = new Map<string, SeriesPoint>();
  const order: string[] = [];
  for (let i = months - 1; i >= 0; i--) {
    let y = cur.jy;
    let m = cur.jm - i;
    while (m <= 0) {
      m += 12;
      y -= 1;
    }
    const key = `${y}/${String(m).padStart(2, "0")}`;
    order.push(key);
    buckets.set(key, { key, label: FA_MONTHS[m - 1], value: 0 });
  }
  for (const d of docs) {
    const key = jalaliMonthKey(new Date(d.issueDate));
    const b = buckets.get(key);
    if (b) b.value += d.total;
  }
  return order.map((k) => buckets.get(k)!);
}

/** فروش N روز اخیر */
export function dailySeries(
  docs: { issueDate: number; total: number }[],
  now: Date,
  days = 30
): SeriesPoint[] {
  const points: SeriesPoint[] = [];
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const map = new Map<string, number>();
  for (const d of docs) {
    const dd = new Date(d.issueDate);
    const key = `${dd.getFullYear()}-${dd.getMonth()}-${dd.getDate()}`;
    map.set(key, (map.get(key) ?? 0) + d.total);
  }
  for (let i = days - 1; i >= 0; i--) {
    const dt = new Date(start.getTime() - i * 86400000);
    const key = `${dt.getFullYear()}-${dt.getMonth()}-${dt.getDate()}`;
    points.push({
      key,
      label: faNum(dt.getDate()),
      value: map.get(key) ?? 0,
    });
  }
  return points;
}

/* ---------------- برترین‌ها ---------------- */

export interface TopProductRow {
  productId: string;
  name: string;
  qty: number;
  revenue: number;
  profit: number;
}

export function topProducts(
  invoices: Invoice[],
  products: Product[],
  n = 5
): TopProductRow[] {
  const map = new Map<string, TopProductRow>();
  for (const inv of invoices) {
    if (inv.type !== "sale") continue;
    for (const item of inv.items) {
      if (!item.productId) continue;
      const row = map.get(item.productId) ?? {
        productId: item.productId,
        name: item.name,
        qty: 0,
        revenue: 0,
        profit: 0,
      };
      row.qty += item.qty;
      row.revenue += item.total;
      const p = products.find((x) => x.id === item.productId);
      if (p && p.type === "goods") row.profit += (item.unitPrice - p.purchasePrice) * item.qty;
      map.set(item.productId, row);
    }
  }
  return [...map.values()].sort((a, b) => b.revenue - a.revenue).slice(0, n);
}

export interface TopCustomerRow {
  customerId: string | null;
  name: string;
  count: number;
  revenue: number;
}

export function topCustomers(invoices: Invoice[], n = 5): TopCustomerRow[] {
  const map = new Map<string, TopCustomerRow>();
  for (const inv of invoices) {
    if (inv.type !== "sale") continue;
    const key = inv.customerId ?? "general";
    const name = inv.customerName?.trim() || "مشتری عمومی";
    const row = map.get(key) ?? { customerId: inv.customerId, name, count: 0, revenue: 0 };
    row.count += 1;
    row.revenue += invoiceTotals(inv).total;
    map.set(key, row);
  }
  return [...map.values()].sort((a, b) => b.revenue - a.revenue).slice(0, n);
}

/* ---------------- مالیات ---------------- */

export function taxCollected(invoices: Invoice[], from: number, to: number): number {
  return invoices
    .filter(
      (i) =>
        i.type === "sale" &&
        i.taxEnabled &&
        i.issueDate >= from &&
        i.issueDate <= to
    )
    .reduce((s, i) => s + invoiceTotals(i).tax, 0);
}

/* ---------------- تغییرات قیمت ---------------- */

export interface PriceStat {
  productId: string;
  name: string;
  changes: number;
  first: number;
  last: number;
  percent: number;
  min: number;
  max: number;
  increases: number;
  decreases: number;
}

export function priceStatsByProduct(changes: PriceChange[]): PriceStat[] {
  const map = new Map<string, PriceStat>();
  /* تغییرات از قدیم به جدید مرتب می‌شوند تا «اولین» و «آخرین» درست باشد */
  const sorted = [...changes].sort((a, b) => a.createdAt - b.createdAt);
  for (const c of sorted) {
    const st = map.get(c.productId) ?? {
      productId: c.productId,
      name: c.productName,
      changes: 0,
      first: c.oldPrice,
      last: c.newPrice,
      percent: 0,
      min: Math.min(c.oldPrice, c.newPrice),
      max: Math.max(c.oldPrice, c.newPrice),
      increases: 0,
      decreases: 0,
    };
    st.changes += 1;
    st.last = c.newPrice;
    st.min = Math.min(st.min, c.oldPrice, c.newPrice);
    st.max = Math.max(st.max, c.oldPrice, c.newPrice);
    if (c.newPrice > c.oldPrice) st.increases += 1;
    if (c.newPrice < c.oldPrice) st.decreases += 1;
    map.set(c.productId, st);
  }
  for (const st of map.values()) {
    st.percent = st.first > 0 ? Math.round(((st.last - st.first) / st.first) * 100) : 0;
  }
  return [...map.values()].sort((a, b) => Math.abs(b.percent) - Math.abs(a.percent));
}

/* ---------------- پول ---------------- */

export function fmtMoney(n: number, currency: Currency): string {
  return faMoney(Math.round(n), currency);
}
