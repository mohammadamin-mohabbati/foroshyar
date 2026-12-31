"use client";

/* فروش‌یار — خروجی اکسل حرفه‌ای چندشیتی
   RTL، فونت Vazirmatn، تم سبز، سطر منجمد، مبالغ عدد خام با قالب #,##0 */

import { useStore } from "./store";
import {
  invoiceTotals,
  paidTotal,
  remainingOf,
  purchaseRemaining,
  stockOf,
  stockInfoOf,
  STOCK_STATUS_LABEL,
  customerStats,
  supplierStats,
  fmtMoney,
} from "./helpers";
import {
  MOVEMENT_LABEL,
  MOVEMENT_TONE,
  RETURN_REASON_LABEL,
  REFUND_METHOD_LABEL,
  loyaltyLevelOf,
  type Currency,
} from "./types";
import { faDate, faNum } from "@/lib/persian";

type ExcelJSModule = typeof import("exceljs");

const GREEN_DEEP = "FF0B5D50";
const GREEN_BRAND = "FF0F8A6B";
const ZEBRA = "FFF2F8F5";
const DANGER_BG = "FFFDECEC";
const GOLD = "FFB45309";

interface ColSpec {
  header: string;
  width: number;
  num?: boolean; // قالب عددی
}

async function loadExcelJS(): Promise<ExcelJSModule> {
  return (await import("exceljs")) as unknown as ExcelJSModule;
}

function saveWorkbook(wb: import("exceljs").Workbook, toast: (msg: string) => void) {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const name = `ForoshYar-Pro-Excel-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(
    now.getDate()
  )}-${pad(now.getHours())}${pad(now.getMinutes())}.xlsx`;
  wb.xlsx.writeBuffer().then((buf) => {
    const blob = new Blob([buf], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    toast(
      `خروجی اکسل «${name}» دانلود شد و در پوشه Downloads ویندوز ذخیره گردید`
    );
  });
}

function styleSheetHeader(ws: import("exceljs").Worksheet, title: string, cols: ColSpec[], info: string[]) {
  const last = cols.length;
  /* نوار عنوان */
  ws.mergeCells(1, 1, 1, last);
  const t = ws.getCell(1, 1);
  t.value = title;
  t.font = { name: "Vazirmatn", size: 14, bold: true, color: { argb: "FFFFFFFF" } };
  t.fill = { type: "pattern", pattern: "solid", fgColor: { argb: GREEN_DEEP } };
  t.alignment = { horizontal: "center", vertical: "middle" };
  ws.getRow(1).height = 30;
  /* اطلاعات */
  let r = 2;
  for (const line of info) {
    ws.mergeCells(r, 1, r, last);
    const c = ws.getCell(r, 1);
    c.value = line;
    c.font = { name: "Vazirmatn", size: 10, color: { argb: "FF5A6B66" } };
    c.alignment = { horizontal: "right", vertical: "middle" };
    r += 1;
  }
  /* سرستون‌ها */
  const headerRow = ws.getRow(r);
  cols.forEach((col, i) => {
    const cell = headerRow.getCell(i + 1);
    cell.value = col.header;
    cell.font = { name: "Vazirmatn", size: 10.5, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: GREEN_BRAND } };
    cell.alignment = { horizontal: "center", vertical: "middle" };
    cell.border = {
      top: { style: "thin", color: { argb: "FFD5E5DF" } },
      bottom: { style: "thin", color: { argb: "FFD5E5DF" } },
      left: { style: "thin", color: { argb: "FFD5E5DF" } },
      right: { style: "thin", color: { argb: "FFD5E5DF" } },
    };
    ws.getColumn(i + 1).width = col.width;
  });
  headerRow.height = 24;
  ws.views = [{ state: "frozen", ySplit: r, xSplit: 0, rightToLeft: true, showGridLines: false }];
  ws.properties.defaultRowHeight = 20;
  ws.pageSetup = { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1 };
  return r; // شماره سطر سرستون — داده‌ها از r+1
}

function styleBodyRow(ws: import("exceljs").Worksheet, rowIdx: number, colCount: number, zebra: boolean) {
  const row = ws.getRow(rowIdx);
  for (let i = 1; i <= colCount; i++) {
    const cell = row.getCell(i);
    cell.font = { name: "Vazirmatn", size: 10 };
    cell.alignment = { horizontal: "center", vertical: "middle" };
    /* فرمت همه سلول‌ها متن است — جلوگیری از تبدیل خودکار اکسل (تاریخ/کد/شماره) */
    cell.numFmt = "@";
    cell.border = {
      top: { style: "hair", color: { argb: "FFE3EAE7" } },
      bottom: { style: "hair", color: { argb: "FFE3EAE7" } },
      left: { style: "hair", color: { argb: "FFE3EAE7" } },
      right: { style: "hair", color: { argb: "FFE3EAE7" } },
    };
    if (zebra) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ZEBRA } };
  }
}

function addTotalRow(ws: import("exceljs").Worksheet, rowIdx: number, colCount: number, labelCol: number, values: (number | null)[]) {
  const row = ws.getRow(rowIdx);
  for (let i = 1; i <= colCount; i++) {
    const cell = row.getCell(i);
    cell.font = { name: "Vazirmatn", size: 10.5, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: GREEN_DEEP } };
    cell.alignment = { horizontal: "center", vertical: "middle" };
    cell.border = {
      top: { style: "thin", color: { argb: GREEN_DEEP } },
      bottom: { style: "thin", color: { argb: GREEN_DEEP } },
      left: { style: "thin", color: { argb: GREEN_DEEP } },
      right: { style: "thin", color: { argb: GREEN_DEEP } },
    };
  }
  row.getCell(labelCol).value = "جمع کل";
  values.forEach((v, i) => {
    if (v !== null) row.getCell(i + 1).value = v;
    if (v !== null) row.getCell(i + 1).numFmt = "@";
  });
}

export function proExcelFileName(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `ForoshYar-Pro-Excel-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}.xlsx`;
}

/** ساخت و دانلود خروجی اکسل کامل — همه ماژول‌ها در یک فایل */
export async function exportProExcel(): Promise<void> {
  const s = useStore.getState();
  const ExcelJS = await loadExcelJS();
  const wb = new ExcelJS.Workbook();
  wb.creator = "فروش‌یار";
  wb.created = new Date();
  const cur: Currency = s.profile.currency;
  const money = (n: number) => Math.round(n);
  const exportedAt = faDate(Date.now());

  const footer = (ws: import("exceljs").Worksheet, colCount: number) => {
    const r = ws.rowCount + 2;
    ws.mergeCells(r, 1, r, colCount);
    const c = ws.getCell(r, 1);
    c.value = "خروجی نرم‌افزار فروش‌یار — سامانه مدیریت فروش، فاکتور و انبارداری";
    c.font = { name: "Vazirmatn", size: 9, italic: true, color: { argb: "FF8AA09A" } };
    c.alignment = { horizontal: "center" };
  };

  /* ---------- شیت خلاصه ---------- */
  {
    const ws = wb.addWorksheet("خلاصه", { views: [{ rightToLeft: true, showGridLines: false }] });
    const sales = s.invoices.filter((i) => i.type === "sale");
    const today = new Date().setHours(0, 0, 0, 0);
    const todaySales = sales.filter((i) => i.issueDate >= today);
    const monthKey = faDate(today).slice(0, 7);
    let totalSales = 0;
    let totalProfit = 0;
    for (const inv of sales) {
      totalSales += invoiceTotals(inv).total;
    }
    const stockValue = s.products.reduce((sum, p) => {
      if (p.type !== "goods") return sum;
      return sum + stockOf(p.id, null, s.stockMovements) * p.purchasePrice;
    }, 0);
    const receivable = sales.reduce((sum, i) => sum + remainingOf(i), 0);
    const payable = s.purchases.reduce((sum, p) => sum + purchaseRemaining(p), 0);
    const cash = s.transactions.reduce((sum, t) => sum + (t.type === "in" ? t.amount : -t.amount), 0);

    const rows: [string, string][] = [
      ["نام کسب‌وکار", s.profile.businessName || "—"],
      ["تاریخ خروجی", exportedAt],
      ["تعداد فاکتور فروش", faNum(sales.length)],
      ["جمع فروش کل", fmtMoney(totalSales, cur)],
      ["ارزش انبار (بهای خرید)", fmtMoney(stockValue, cur)],
      ["مانده مطالبات مشتریان", fmtMoney(receivable, cur)],
      ["مانده بدهی تأمین‌کنندگان", fmtMoney(payable, cur)],
      ["موجودی صندوق و بانک", fmtMoney(cash, cur)],
      ["تعداد کالاها", faNum(s.products.length)],
      ["تعداد مشتریان", faNum(s.customers.length)],
      ["تعداد تأمین‌کنندگان", faNum(s.suppliers.length)],
      ["تعداد انبارها", faNum(s.warehouses.length)],
    ];
    const last = 3;
    ws.mergeCells(1, 1, 1, last);
    const t = ws.getCell(1, 1);
    t.value = "گزارش خلاصه مدیریتی فروش‌یار";
    t.font = { name: "Vazirmatn", size: 14, bold: true, color: { argb: "FFFFFFFF" } };
    t.fill = { type: "pattern", pattern: "solid", fgColor: { argb: GREEN_DEEP } };
    t.alignment = { horizontal: "center", vertical: "middle" };
    ws.getRow(1).height = 30;
    rows.forEach(([k, v], i) => {
      const r = i + 3;
      const c1 = ws.getCell(r, 1);
      c1.value = k;
      c1.font = { name: "Vazirmatn", size: 11, bold: true };
      c1.alignment = { horizontal: "right", vertical: "middle" };
      c1.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ZEBRA } };
      const c2 = ws.getCell(r, 2);
      c2.value = v;
      c2.font = { name: "Vazirmatn", size: 11 };
      c2.alignment = { horizontal: "center", vertical: "middle" };
      ws.getColumn(1).width = 26;
      ws.getColumn(2).width = 30;
    });
    footer(ws, last);
  }

  /* ---------- شیت فاکتورهای فروش ---------- */
  if (s.invoices.length > 0) {
    const ws = wb.addWorksheet("فاکتورهای فروش", { views: [{ rightToLeft: true, showGridLines: false }] });
    const cols: ColSpec[] = [
      { header: "ردیف", width: 6 },
      { header: "شماره فاکتور", width: 12 },
      { header: "تاریخ", width: 12 },
      { header: "مشتری", width: 22 },
      { header: "تلفن", width: 13 },
      { header: "اقلام", width: 42 },
      { header: "جمع اقلام", width: 14, num: true },
      { header: "تخفیف", width: 12, num: true },
      { header: "مالیات", width: 12, num: true },
      { header: "ارسال", width: 10, num: true },
      { header: "مبلغ نهایی", width: 15, num: true },
      { header: "پرداخت‌شده", width: 14, num: true },
      { header: "مانده", width: 13, num: true },
      { header: "وضعیت", width: 14 },
      { header: "توضیحات", width: 26 },
    ];
    const hr = styleSheetHeader(ws, "فاکتورهای فروش", cols, [
      `${s.profile.businessName || "فروش‌یار"} — تاریخ خروجی: ${exportedAt}`,
    ]);
    const sales = [...s.invoices].sort((a, b) => b.issueDate - a.issueDate);
    let sumTotal = 0, sumPaid = 0, sumRem = 0, sumTax = 0;
    sales.forEach((inv, i) => {
      const t = invoiceTotals(inv);
      const paid = paidTotal(inv);
      const rem = remainingOf(inv);
      sumTotal += t.total; sumPaid += paid; sumRem += rem; sumTax += t.tax;
      const r = hr + 1 + i;
      const items = inv.items
        .map((it) => `${it.name} × ${faNum(it.qty)}`)
        .join(" | ");
      const state = inv.type === "quotation" ? "پیش‌فاکتور" : rem <= 0 ? "تسویه شده" : paid > 0 ? "نیمه‌تسویه" : "در انتظار";
      const values: (string | number)[] = [
        faNum(i + 1), inv.number, faDate(inv.issueDate),
        inv.customerName || "مشتری عمومی", inv.customerPhone || "—",
        items || "—", t.itemsGross, t.itemsDiscount + t.invoiceDiscount, t.tax, t.shipping,
        t.total, paid, rem, state, inv.note || "—",
      ];
      values.forEach((v, ci) => {
        const cell = ws.getRow(r).getCell(ci + 1);
        cell.value = v;
        if (cols[ci].num) cell.numFmt = "#,##0";
        if (cols[ci].header === "مانده" && typeof v === "number" && v > 0) {
          cell.font = { name: "Vazirmatn", size: 10, bold: true, color: { argb: "FFB91C1C" } };
        }
      });
      styleBodyRow(ws, r, cols.length, i % 2 === 1);
      if (cols[13] && state === "تسویه شده") {
        ws.getRow(r).getCell(14).font = { name: "Vazirmatn", size: 10, bold: true, color: { argb: "FF0F8A6B" } };
      }
    });
    addTotalRow(ws, hr + 1 + sales.length, cols.length, 5, [null, null, null, null, null, null, null, sumTax, null, sumTotal, sumPaid, sumRem]);
    footer(ws, cols.length);
  }

  /* ---------- شیت خریدها ---------- */
  if (s.purchases.length > 0) {
    const ws = wb.addWorksheet("خریدها", { views: [{ rightToLeft: true, showGridLines: false }] });
    const cols: ColSpec[] = [
      { header: "ردیف", width: 6 },
      { header: "شماره خرید", width: 12 },
      { header: "تاریخ", width: 12 },
      { header: "تأمین‌کننده", width: 22 },
      { header: "اقلام", width: 42 },
      { header: "جمع اقلام", width: 14, num: true },
      { header: "تخفیف", width: 12, num: true },
      { header: "مالیات", width: 12, num: true },
      { header: "مبلغ نهایی", width: 15, num: true },
      { header: "پرداخت‌شده", width: 14, num: true },
      { header: "مانده بدهی", width: 13, num: true },
      { header: "توضیحات", width: 26 },
    ];
    const hr = styleSheetHeader(ws, "فاکتورهای خرید", cols, [
      `${s.profile.businessName || "فروش‌یار"} — تاریخ خروجی: ${exportedAt}`,
    ]);
    const list = [...s.purchases].sort((a, b) => b.issueDate - a.issueDate);
    let sumT = 0, sumP = 0, sumR = 0;
    list.forEach((p, i) => {
      const t = invoiceTotals(p);
      const paid = paidTotal(p);
      const rem = purchaseRemaining(p);
      sumT += t.total; sumP += paid; sumR += rem;
      const r = hr + 1 + i;
      const items = p.items.map((it) => `${it.name} × ${faNum(it.qty)}`).join(" | ");
      const values: (string | number)[] = [
        faNum(i + 1), p.number, faDate(p.issueDate), p.supplierName || "—",
        items || "—", t.itemsGross, t.itemsDiscount + t.invoiceDiscount, t.tax, t.total, paid, rem, p.note || "—",
      ];
      values.forEach((v, ci) => {
        const cell = ws.getRow(r).getCell(ci + 1);
        cell.value = v;
        if (cols[ci].num) cell.numFmt = "#,##0";
      });
      styleBodyRow(ws, r, cols.length, i % 2 === 1);
    });
    addTotalRow(ws, hr + 1 + list.length, cols.length, 4, [null, null, null, null, null, null, null, sumT, sumP, sumR]);
    footer(ws, cols.length);
  }

  /* ---------- شیت مشتریان و باشگاه ---------- */
  if (s.customers.length > 0) {
    const stats = customerStats(s.customers, s.invoices, s.returns, s.profile);
    const ws = wb.addWorksheet("باشگاه مشتریان", { views: [{ rightToLeft: true, showGridLines: false }] });
    const cols: ColSpec[] = [
      { header: "ردیف", width: 6 },
      { header: "نام مشتری", width: 22 },
      { header: "تلفن", width: 13 },
      { header: "آدرس دقیق", width: 38 },
      { header: "کدپستی", width: 12 },
      { header: "شماره شبا", width: 30 },
      { header: "سقف اعتبار", width: 13, num: true },
      { header: "تعداد فاکتور", width: 11, num: true },
      { header: "جمع خرید", width: 15, num: true },
      { header: "پرداخت‌شده", width: 14, num: true },
      { header: "مانده حساب", width: 13, num: true },
      { header: "امتیاز باشگاه", width: 11, num: true },
      { header: "وفاداری", width: 11 },
    ];
    const hr = styleSheetHeader(ws, "مشتریان و باشگاه مشتریان", cols, [
      `${s.profile.businessName || "فروش‌یار"} — تاریخ خروجی: ${exportedAt}`,
    ]);
    const list = [...s.customers].sort((a, b) => a.name.localeCompare(b.name, "fa"));
    list.forEach((c, i) => {
      const st = stats.get(c.id);
      const r = hr + 1 + i;
      const sheba = c.sheba ? `IR${c.sheba.replace(/\D/g, "")}` : "—";
      const values: (string | number)[] = [
        faNum(i + 1), c.name, c.phone || "—", c.address || "—", c.postalCode || "—", sheba,
        c.creditLimit, st?.invoiceCount ?? 0, money(st?.totalPurchases ?? 0),
        money(st?.paid ?? 0), money(st?.outstanding ?? 0), st?.availablePoints ?? 0,
        st ? loyaltyLevelOf(st.invoiceCount).label : "تازه‌وارد",
      ];
      values.forEach((v, ci) => {
        const cell = ws.getRow(r).getCell(ci + 1);
        cell.value = v;
        if (cols[ci].num) cell.numFmt = "#,##0";
      });
      styleBodyRow(ws, r, cols.length, i % 2 === 1);
      const levelCell = ws.getRow(r).getCell(cols.length);
      const lvl = st ? loyaltyLevelOf(st.invoiceCount) : null;
      if (lvl?.tone === "gold") {
        levelCell.font = { name: "Vazirmatn", size: 10, bold: true, color: { argb: GOLD } };
      }
      if (st && st.outstanding > 0) {
        ws.getRow(r).getCell(11).font = { name: "Vazirmatn", size: 10, bold: true, color: { argb: "FFB91C1C" } };
      }
    });
    footer(ws, cols.length);
  }

  /* ---------- شیت تأمین‌کنندگان ---------- */
  if (s.suppliers.length > 0) {
    const stats = supplierStats(s.suppliers, s.purchases);
    const ws = wb.addWorksheet("تأمین‌کنندگان", { views: [{ rightToLeft: true, showGridLines: false }] });
    const cols: ColSpec[] = [
      { header: "ردیف", width: 6 },
      { header: "نام", width: 22 },
      { header: "تلفن", width: 13 },
      { header: "آدرس", width: 34 },
      { header: "شماره شبا", width: 30 },
      { header: "تعداد خرید", width: 11, num: true },
      { header: "جمع خرید", width: 15, num: true },
      { header: "پرداخت‌شده", width: 14, num: true },
      { header: "مانده بدهی", width: 13, num: true },
    ];
    const hr = styleSheetHeader(ws, "تأمین‌کنندگان", cols, [
      `${s.profile.businessName || "فروش‌یار"} — تاریخ خروجی: ${exportedAt}`,
    ]);
    [...s.suppliers].sort((a, b) => a.name.localeCompare(b.name, "fa")).forEach((sp, i) => {
      const st = stats.get(sp.id);
      const r = hr + 1 + i;
      const values: (string | number)[] = [
        faNum(i + 1), sp.name, sp.phone || "—", sp.address || "—",
        sp.sheba ? `IR${sp.sheba.replace(/\D/g, "")}` : "—",
        st?.purchaseCount ?? 0, money(st?.totalPurchases ?? 0), money(st?.paid ?? 0), money(st?.payable ?? 0),
      ];
      values.forEach((v, ci) => {
        const cell = ws.getRow(r).getCell(ci + 1);
        cell.value = v;
        if (cols[ci].num) cell.numFmt = "#,##0";
      });
      styleBodyRow(ws, r, cols.length, i % 2 === 1);
    });
    footer(ws, cols.length);
  }

  /* ---------- شیت موجودی انبار ---------- */
  {
    const ws = wb.addWorksheet("موجودی انبار", { views: [{ rightToLeft: true, showGridLines: false }] });
    const cols: ColSpec[] = [
      { header: "ردیف", width: 6 },
      { header: "کالا", width: 26 },
      { header: "بارکد", width: 16 },
      { header: "واحد", width: 10 },
      { header: "قیمت خرید", width: 14, num: true },
      { header: "قیمت فروش", width: 14, num: true },
      { header: "موجودی", width: 11, num: true },
      { header: "حداقل", width: 10, num: true },
      { header: "وضعیت", width: 14 },
      { header: "ارزش به خرید", width: 15, num: true },
      { header: "ارزش به فروش", width: 15, num: true },
    ];
    const hr = styleSheetHeader(ws, "موجودی انبار", cols, [
      `${s.profile.businessName || "فروش‌یار"} — تاریخ خروجی: ${exportedAt}`,
      `انبارها: ${s.warehouses.map((w) => w.name).join("، ")}`,
    ]);
    let sumCost = 0, sumRetail = 0, lowCount = 0;
    const goods = s.products.filter((p) => p.type === "goods");
    goods.forEach((p, i) => {
      const stock = stockOf(p.id, null, s.stockMovements);
      const info = stockInfoOf(p, stock);
      const costVal = stock * p.purchasePrice;
      const retailVal = stock * p.salePrice;
      sumCost += costVal;
      sumRetail += retailVal;
      if (info.status === "low" || info.status === "out") lowCount += 1;
      const r = hr + 1 + i;
      const values: (string | number)[] = [
        faNum(i + 1), p.name, p.code || "—", p.unit, p.purchasePrice, p.salePrice,
        stock, p.minStock, STOCK_STATUS_LABEL[info.status], costVal, retailVal,
      ];
      values.forEach((v, ci) => {
        const cell = ws.getRow(r).getCell(ci + 1);
        cell.value = v;
        if (cols[ci].num) cell.numFmt = "#,##0";
      });
      styleBodyRow(ws, r, cols.length, i % 2 === 1);
      if (info.status === "low" || info.status === "out") {
        ws.getRow(r).getCell(9).fill = { type: "pattern", pattern: "solid", fgColor: { argb: DANGER_BG } };
        ws.getRow(r).getCell(9).font = { name: "Vazirmatn", size: 10, bold: true, color: { argb: "FFB91C1C" } };
      }
    });
    const r = hr + 1 + goods.length;
    addTotalRow(ws, r, cols.length, 2, [null, null, null, null, null, null, null, null, null, sumCost, sumRetail]);
    ws.getCell(r, 1).value = `تعداد هشدار کمبود: ${faNum(lowCount)}`;
    footer(ws, cols.length);
  }

  /* ---------- شیت گردش انبار ---------- */
  if (s.stockMovements.length > 0) {
    const ws = wb.addWorksheet("گردش انبار", { views: [{ rightToLeft: true, showGridLines: false }] });
    const cols: ColSpec[] = [
      { header: "ردیف", width: 6 },
      { header: "تاریخ", width: 12 },
      { header: "کالا", width: 24 },
      { header: "انبار", width: 14 },
      { header: "نوع گردش", width: 14 },
      { header: "ورود", width: 10, num: true },
      { header: "خروج", width: 10, num: true },
      { header: "مرجع", width: 18 },
      { header: "توضیح", width: 32 },
    ];
    const hr = styleSheetHeader(ws, "گردش کالا در انبار — ۱۰۰۰ گردش اخیر", cols, [
      `${s.profile.businessName || "فروش‌یار"} — تاریخ خروجی: ${exportedAt}`,
    ]);
    const list = [...s.stockMovements].sort((a, b) => b.createdAt - a.createdAt).slice(0, 1000);
    list.forEach((m, i) => {
      const r = hr + 1 + i;
      const inQty = m.signed > 0 ? m.qty : null;
      const outQty = m.signed < 0 ? m.qty : null;
      const values: (string | number)[] = [
        faNum(i + 1), faDate(m.createdAt), m.productName, m.warehouseName,
        MOVEMENT_LABEL[m.type], inQty ?? "", outQty ?? "", m.refLabel || "دستی", m.note || "—",
      ];
      values.forEach((v, ci) => {
        const cell = ws.getRow(r).getCell(ci + 1);
        cell.value = v;
        if (cols[ci].num) cell.numFmt = "#,##0";
      });
      styleBodyRow(ws, r, cols.length, i % 2 === 1);
      const tone = MOVEMENT_TONE[m.type];
      if (tone === "in") ws.getRow(r).getCell(6).font = { name: "Vazirmatn", size: 10, bold: true, color: { argb: "FF0F8A6B" } };
      if (tone === "out") ws.getRow(r).getCell(7).font = { name: "Vazirmatn", size: 10, bold: true, color: { argb: "FFB91C1C" } };
    });
    footer(ws, cols.length);
  }

  /* ---------- شیت صندوق ---------- */
  if (s.transactions.length > 0) {
    const ws = wb.addWorksheet("صندوق و بانک", { views: [{ rightToLeft: true, showGridLines: false }] });
    const cols: ColSpec[] = [
      { header: "ردیف", width: 6 },
      { header: "تاریخ", width: 12 },
      { header: "حساب", width: 18 },
      { header: "نوع", width: 8 },
      { header: "دسته", width: 14 },
      { header: "شرح", width: 40 },
      { header: "مبلغ", width: 15, num: true },
    ];
    const hr = styleSheetHeader(ws, "تراکنش‌های صندوق و بانک — ۱۰۰۰ تراکنش اخیر", cols, [
      `${s.profile.businessName || "فروش‌یار"} — تاریخ خروجی: ${exportedAt}`,
    ]);
    const list = [...s.transactions].sort((a, b) => b.date - a.date).slice(0, 1000);
    let sumIn = 0, sumOut = 0;
    list.forEach((t, i) => {
      const r = hr + 1 + i;
      const acc = s.accounts.find((a) => a.id === t.accountId);
      if (t.type === "in") sumIn += t.amount; else sumOut += t.amount;
      const values: (string | number)[] = [
        faNum(i + 1), faDate(t.date), acc?.name ?? "—", t.type === "in" ? "دریافت" : "پرداخت",
        t.category, t.description, t.amount,
      ];
      values.forEach((v, ci) => {
        const cell = ws.getRow(r).getCell(ci + 1);
        cell.value = v;
        if (cols[ci].num) cell.numFmt = "#,##0";
      });
      styleBodyRow(ws, r, cols.length, i % 2 === 1);
      ws.getRow(r).getCell(7).font = {
        name: "Vazirmatn", size: 10, bold: true,
        color: { argb: t.type === "in" ? "FF0F8A6B" : "FFB91C1C" },
      };
    });
    footer(ws, cols.length);
  }

  /* ---------- شیت مرجوعی‌ها ---------- */
  if (s.returns.length > 0) {
    const ws = wb.addWorksheet("مرجوعی‌ها", { views: [{ rightToLeft: true, showGridLines: false }] });
    const cols: ColSpec[] = [
      { header: "ردیف", width: 6 },
      { header: "شماره مرجوعی", width: 12 },
      { header: "تاریخ", width: 12 },
      { header: "فاکتور مرجع", width: 12 },
      { header: "مشتری", width: 20 },
      { header: "اقلام", width: 38 },
      { header: "مبلغ مرجوعی", width: 14, num: true },
      { header: "دلیل", width: 18 },
      { header: "عودت وجه", width: 16 },
      { header: "برگشت انبار", width: 12 },
    ];
    const hr = styleSheetHeader(ws, "مرجوعی‌های فروش", cols, [
      `${s.profile.businessName || "فروش‌یار"} — تاریخ خروجی: ${exportedAt}`,
    ]);
    const list = [...s.returns].sort((a, b) => b.createdAt - a.createdAt);
    let sum = 0;
    list.forEach((r0, i) => {
      sum += r0.total;
      const r = hr + 1 + i;
      const items = r0.items.map((it) => `${it.name} × ${faNum(it.qty)}`).join(" | ");
      const values: (string | number)[] = [
        faNum(i + 1), r0.number, faDate(r0.createdAt), r0.invoiceNumber,
        r0.customerName || "مشتری عمومی", items, r0.total,
        RETURN_REASON_LABEL[r0.reason], REFUND_METHOD_LABEL[r0.refundMethod],
        r0.restock ? "برگشت شد" : "برگشت نشد",
      ];
      values.forEach((v, ci) => {
        const cell = ws.getRow(r).getCell(ci + 1);
        cell.value = v;
        if (cols[ci].num) cell.numFmt = "#,##0";
      });
      styleBodyRow(ws, r, cols.length, i % 2 === 1);
    });
    addTotalRow(ws, hr + 1 + list.length, cols.length, 6, [null, null, null, null, null, sum]);
    footer(ws, cols.length);
  }

  /* ---------- شیت تغییرات قیمت ---------- */
  if (s.priceChanges.length > 0) {
    const ws = wb.addWorksheet("تغییرات قیمت", { views: [{ rightToLeft: true, showGridLines: false }] });
    const cols: ColSpec[] = [
      { header: "ردیف", width: 6 },
      { header: "کالا", width: 24 },
      { header: "نوع قیمت", width: 10 },
      { header: "قیمت قبلی", width: 14 },
      { header: "قیمت جدید", width: 14 },
      { header: "تغییر (٪)", width: 11 },
      { header: "تاریخ", width: 12 },
    ];
    const hr = styleSheetHeader(ws, "تاریخچه تغییرات قیمت — ۱۰۰۰ مورد اخیر", cols, [
      `${s.profile.businessName || "فروش‌یار"} — تاریخ خروجی: ${exportedAt}`,
    ]);
    const list = [...s.priceChanges].sort((a, b) => b.createdAt - a.createdAt).slice(0, 1000);
    list.forEach((c, i) => {
      const r = hr + 1 + i;
      const percent = c.oldPrice > 0 ? Math.round(((c.newPrice - c.oldPrice) / c.oldPrice) * 100) : 0;
      /* نمایش راست‌به‌چپ: عدد سمت راست، علامت + و − سمت چپ؛ سبز = افزایش، قرمز = کاهش */
      const pctText =
        percent > 0 ? `+${faNum(Math.abs(percent))}` : percent < 0 ? `-${faNum(Math.abs(percent))}` : faNum(0);
      const pctColor = percent > 0 ? "FF15803D" : percent < 0 ? "FFDC2626" : "FF5A6B66";
      const values: (string | number)[] = [
        faNum(i + 1), c.productName, c.kind === "sale" ? "فروش" : "خرید",
        c.oldPrice, c.newPrice, pctText, faDate(c.createdAt),
      ];
      values.forEach((v, ci) => {
        const cell = ws.getRow(r).getCell(ci + 1);
        cell.value = v;
        cell.numFmt = "@";
      });
      styleBodyRow(ws, r, cols.length, i % 2 === 1);
      const pctCell = ws.getRow(r).getCell(6);
      pctCell.font = { name: "Vazirmatn", size: 10, bold: true, color: { argb: pctColor } };
      pctCell.alignment = { horizontal: "right", vertical: "middle", readingOrder: "ltr" };
    });
    footer(ws, cols.length);
  }

  saveWorkbook(wb, (msg) => {
    import("sonner").then(({ toast }) => toast.success(msg, { duration: 7000 }));
  });
}
