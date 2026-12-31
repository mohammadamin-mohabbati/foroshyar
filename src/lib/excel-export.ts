"use client";

/* خروجی اکسل حرفه‌ای فروش‌یار — با کتابخانه ExcelJS
   سه شیت: «فاکتورها»، «باشگاه مشتریان»، «انبارداری»
   - جهت همه شیت‌ها راست‌به‌چپ (RTL)
   - فونت Vazirmatn روی همه سلول‌ها
   - تم سبز تیره حرفه‌ای با نوارهای یکی‌درمیان و قالب عددی هزارگان

   نکته‌ها:
   - مبالغ به‌صورت عدد خام ذخیره می‌شوند و فقط با numFmt «#,##0»
     جداکننده می‌گیرند تا جمع و فیلتر در اکسل درست کار کند
   - تاریخ شمسی به‌صورت متن نوشته می‌شود
   - کتابخانه با dynamic import بارگیری می‌شود (lazy) تا باندل اولیه سنگین نشود */

import type { Cell, Worksheet } from "exceljs";
import type ExcelJSNS from "exceljs";

type ExcelWorkbook = ExcelJSNS.Workbook;

import {
  invoiceTotals,
  remainingOf,
  paymentStateOf,
  productStock,
  productForItem,
  useStore,
  type Customer,
  type Invoice,
  type Profile,
  type Product,
  type ReturnDoc,
  type StockMovement,
} from "@/lib/store";
import { faDate, faNum, toEnDigits } from "@/lib/persian";

const FONT = "Vazirmatn";

/* پالت تم سبز حرفه‌ای (ARGB) */
const C = {
  titleBg: "FF0B5D50", // سبز خیلی تیره — نوار عنوان
  headerBg: "FF1D6F42", // سبز تیره — سر جدول
  infoBg: "FFEAF4EE", // سبز خیلی کم‌رنگ — باند اطلاعات
  zebraBg: "FFF2F8F5", // ردیف‌های یکی‌درمیان
  totalBg: "FFDCEEE3", // ردیف جمع
  lowBg: "FFFDECEC", // هشدار کمبود موجودی
  border: "FFB7CFC0", // حاشیه سبز ملایم
  text: "FF1F2937", // متن اصلی
  textSub: "FF5B6B63", // متن فرعی
  white: "FFFFFFFF",
  gold: "FFB45309",
};

const THIN = {
  style: "thin" as const,
  color: { argb: C.border },
};

const borderAll = { top: THIN, bottom: THIN, left: THIN, right: THIN };

type CellStyle = {
  font?: { name: string; size: number; bold?: boolean; color?: { argb: string } };
  fill?: { type: "pattern"; pattern: "solid"; fgColor: { argb: string } };
  alignment?: {
    horizontal: "center" | "right" | "left";
    vertical: "middle";
    wrapText?: boolean;
    readingOrder?: "rtl" | "ltr";
  };
  border?: typeof borderAll;
  numFmt?: string;
};

function styleCell(cell: Cell, s: CellStyle) {
  if (s.font) cell.font = s.font;
  if (s.fill) cell.fill = s.fill;
  if (s.alignment) cell.alignment = s.alignment;
  if (s.border) cell.border = s.border;
  if (s.numFmt) cell.numFmt = s.numFmt;
}

const fBody = (bold = false, color = C.text): NonNullable<CellStyle["font"]> => ({
  name: FONT,
  size: 10.5,
  bold,
  color: { argb: color },
});

const alignRtl: CellStyle["alignment"] = {
  horizontal: "right",
  vertical: "middle",
  wrapText: true,
  readingOrder: "rtl",
};
const alignCenter: CellStyle["alignment"] = {
  horizontal: "center",
  vertical: "middle",
  wrapText: true,
  readingOrder: "rtl",
};

const MONEY_FMT = "#,##0";

/* شماره شبای نمایشی — با پیشوند IR و فاصله‌گذاری ۴تایی */
function displaySheba(sheba: string): string {
  const d = toEnDigits(sheba).replace(/\D/g, "");
  if (!d) return "";
  return "IR" + d.replace(/(.{4})/g, "$1 ").trim();
}

/* ------------------------------------------------------------------ */

interface ExcelData {
  profile: Profile;
  invoices: Invoice[];
  customers: Customer[];
  products: Product[];
  stockMovements: StockMovement[];
  returns: ReturnDoc[];
  currencyLabel: string;
}

/** عنوان باند بالای هر شیت + باند اطلاعات فروشگاه */
function addTitleBand(
  ws: Worksheet,
  title: string,
  subtitle: string,
  colCount: number
) {
  const lastColLetter = String.fromCharCode(64 + colCount);
  ws.mergeCells(`A1:${lastColLetter}1`);
  const titleCell = ws.getCell(`A1`);
  titleCell.value = title;
  styleCell(titleCell, {
    font: { name: FONT, size: 15, bold: true, color: { argb: C.white } },
    fill: { type: "pattern", pattern: "solid", fgColor: { argb: C.titleBg } },
    alignment: alignCenter,
  });
  ws.getRow(1).height = 30;

  ws.mergeCells(`A2:${lastColLetter}2`);
  const infoCell = ws.getCell("A2");
  infoCell.value = subtitle;
  styleCell(infoCell, {
    font: { name: FONT, size: 9.5, bold: false, color: { argb: C.textSub } },
    fill: { type: "pattern", pattern: "solid", fgColor: { argb: C.infoBg } },
    alignment: alignCenter,
  });
  ws.getRow(2).height = 20;
  ws.getRow(3).height = 6; // فاصله
}

/** سرستون جدول */
function addTableHeader(ws: Worksheet, row: number, headers: string[]) {
  const r = ws.getRow(row);
  r.values = headers;
  r.height = 26;
  r.eachCell((cell) => {
    styleCell(cell, {
      font: { name: FONT, size: 10.5, bold: true, color: { argb: C.white } },
      fill: { type: "pattern", pattern: "solid", fgColor: { argb: C.headerBg } },
      alignment: alignCenter,
      border: borderAll,
    });
  });
}

/** استایل ردیف داده — یکی‌درمیان + حاشیه + فونت */
function styleDataRow(ws: Worksheet, row: number, zebra: boolean) {
  const r = ws.getRow(row);
  r.height = 22;
  r.eachCell((cell) => {
    styleCell(cell, {
      font: fBody(),
      alignment: alignCenter,
      border: borderAll,
      ...(zebra
        ? { fill: { type: "pattern", pattern: "solid", fgColor: { argb: C.zebraBg } } }
        : {}),
    });
  });
}

/* ------------------------------------------------------------------ */
/* شیت ۱ — فاکتورها                                                    */

function buildInvoicesSheet(wb: ExcelWorkbook, d: ExcelData) {
  const ws = wb.addWorksheet("فاکتورها", {
    views: [{ rightToLeft: true, state: "frozen", ySplit: 5, showGridLines: false }],
    pageSetup: {
      paperSize: 9,
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      horizontalCentered: true,
    },
  });

  const headers = [
    "ردیف",
    "شماره فاکتور",
    "تاریخ (شمسی)",
    "مشتری",
    "شماره تماس",
    "اقلام فاکتور",
    `جمع اقلام (${d.currencyLabel})`,
    `تخفیف (${d.currencyLabel})`,
    `مالیات (${d.currencyLabel})`,
    `مبلغ نهایی (${d.currencyLabel})`,
    `پرداخت‌شده (${d.currencyLabel})`,
    `مانده (${d.currencyLabel})`,
    "وضعیت",
    "توضیحات",
  ];
  ws.columns = [
    { width: 6 }, { width: 11 }, { width: 12 }, { width: 18 }, { width: 12 },
    { width: 40 }, { width: 14 }, { width: 12 }, { width: 12 }, { width: 15 },
    { width: 14 }, { width: 13 }, { width: 12 }, { width: 24 },
  ];

  addTitleBand(
    ws,
    "گزارش فاکتورهای فروش",
    `${d.profile.businessName || d.profile.name || "فروشگاه من"}  |  تاریخ خروجی: ${faDate(Date.now())}  |  ${faNum(d.invoices.length)} فاکتور`,
    headers.length
  );
  addTableHeader(ws, 4, headers);

  const sorted = [...d.invoices].sort((a, b) => a.createdAt - b.createdAt);
  const moneyCols = [7, 8, 9, 10, 11, 12]; // G..L

  let grandSubtotal = 0;
  let grandDiscount = 0;
  let grandTax = 0;
  let grandTotal = 0;
  let grandPaid = 0;
  let grandRemaining = 0;

  sorted.forEach((inv, i) => {
    const t = invoiceTotals(inv);
    const paid = Math.min(Math.max(inv.paidAmount ?? 0, 0), t.total);
    const remaining = remainingOf(inv);
    grandSubtotal += t.subtotal;
    grandDiscount += t.discount;
    grandTax += t.tax;
    grandTotal += t.total;
    grandPaid += paid;
    grandRemaining += remaining;

    const items = inv.items
      .map((it) => `${it.name} × ${faNum(it.qty)}`)
      .join(" | ");

    const row = ws.addRow([
      i + 1,
      faNum(Number(inv.number)),
      faDate(inv.createdAt),
      inv.customerName || "مشتری عمومی",
      inv.customerPhone ? faNum(Number(inv.customerPhone)) : "",
      items,
      t.subtotal,
      t.discount,
      t.tax,
      t.total,
      paid,
      remaining,
      paymentStateOf(inv) === "paid"
        ? "تسویه شده"
        : paymentStateOf(inv) === "partial"
          ? "نیمه‌تسویه"
          : "در انتظار پرداخت",
      inv.note || "",
    ]);
    const rowIndex = row.number;
    const zebra = i % 2 === 1;
    styleDataRow(ws, rowIndex, zebra);
    // نام و اقلام راست‌چین طبیعی
    ws.getCell(`D${rowIndex}`).alignment = { ...alignRtl, horizontal: "right" };
    ws.getCell(`F${rowIndex}`).alignment = { ...alignRtl, horizontal: "right" };
    ws.getCell(`N${rowIndex}`).alignment = { ...alignRtl, horizontal: "right" };
    for (const col of moneyCols) {
      ws.getCell(rowIndex, col).numFmt = MONEY_FMT;
    }
    // مانده غیرصفر قرمز ملایم
    if (remaining > 0) {
      ws.getCell(`L${rowIndex}`).font = fBody(true, "FFB91C1C");
    }
  });

  /* ردیف جمع کل */
  if (sorted.length > 0) {
    const totalRow = ws.addRow([
      "",
      "",
      "",
      "جمع کل",
      "",
      "",
      grandSubtotal,
      grandDiscount,
      grandTax,
      grandTotal,
      grandPaid,
      grandRemaining,
      "",
      "",
    ]);
    const rn = totalRow.number;
    totalRow.height = 24;
    totalRow.eachCell((cell, col) => {
      styleCell(cell, {
        font: { name: FONT, size: 11, bold: true, color: { argb: C.text } },
        fill: { type: "pattern", pattern: "solid", fgColor: { argb: C.totalBg } },
        alignment: alignCenter,
        border: borderAll,
      });
      if (col >= 7 && col <= 12) cell.numFmt = MONEY_FMT;
    });
  }

  /* پانویس */
  const footRow = ws.addRow([]);
  const foot = ws.getRow(footRow.number + 1);
  foot.values = ["خروجی نرم‌افزار فروش‌یار — صدور فاکتور کاملاً آفلاین"];
  ws.mergeCells(`A${foot.number}:N${foot.number}`);
  styleCell(ws.getCell(`A${foot.number}`), {
    font: { name: FONT, size: 9, color: { argb: C.textSub } },
    alignment: alignCenter,
  });

  return ws;
}

/* ------------------------------------------------------------------ */
/* شیت ۲ — باشگاه مشتریان                                              */

function buildCustomersSheet(wb: ExcelWorkbook, d: ExcelData) {
  const ws = wb.addWorksheet("باشگاه مشتریان", {
    views: [{ rightToLeft: true, state: "frozen", ySplit: 5, showGridLines: false }],
    pageSetup: {
      paperSize: 9,
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      horizontalCentered: true,
    },
  });

  const headers = [
    "ردیف",
    "نام مشتری",
    "شماره تماس",
    "آدرس دقیق",
    "کدپستی",
    "شماره شبا",
    "تعداد فاکتور",
    `جمع خرید (${d.currencyLabel})`,
    `پرداخت‌شده (${d.currencyLabel})`,
    `مانده حساب (${d.currencyLabel})`,
    "اولین خرید",
    "آخرین خرید",
    "وفاداری",
  ];
  ws.columns = [
    { width: 6 }, { width: 20 }, { width: 13 }, { width: 42 }, { width: 11 },
    { width: 28 }, { width: 10 }, { width: 15 }, { width: 15 }, { width: 14 },
    { width: 12 }, { width: 12 }, { width: 11 },
  ];

  addTitleBand(
    ws,
    "باشگاه مشتریان",
    `${d.profile.businessName || d.profile.name || "فروشگاه من"}  |  تاریخ خروجی: ${faDate(Date.now())}  |  ${faNum(d.customers.length)} مشتری`,
    headers.length
  );
  addTableHeader(ws, 4, headers);

  /* گروه‌بندی فاکتورها بر اساس نام مشتری */
  const groups = new Map<string, Invoice[]>();
  for (const inv of [...d.invoices].sort((a, b) => a.createdAt - b.createdAt)) {
    const key = (inv.customerName || "").trim() || "مشتری عمومی";
    const arr = groups.get(key) ?? [];
    arr.push(inv);
    groups.set(key, arr);
  }
  const names = new Set<string>([
    ...d.customers.map((c) => c.name.trim()),
    ...groups.keys(),
  ]);
  const sortedNames = [...names].sort((a, b) => a.localeCompare(b, "fa"));

  sortedNames.forEach((name, i) => {
    const cust = d.customers.find((c) => c.name.trim() === name);
    const list = groups.get(name) ?? [];
    const totalSum = list.reduce((s, inv) => s + invoiceTotals(inv).total, 0);
    const paidSum = list.reduce(
      (s, inv) =>
        s + Math.min(Math.max(inv.paidAmount ?? 0, 0), invoiceTotals(inv).total),
      0
    );
    const firstDate = list.length ? faDate(list[0].createdAt) : "";
    const lastDate = list.length ? faDate(list[list.length - 1].createdAt) : "";
    // سطح وفاداری بر اساس تعداد فاکتور
    const loyalty =
      list.length >= 10 ? "طلایی" : list.length >= 5 ? "نقره‌ای" : list.length >= 2 ? "برنزی" : list.length === 1 ? "تازه‌وارد" : "بدون خرید";

    const row = ws.addRow([
      i + 1,
      name,
      cust?.phone ? faNum(Number(cust.phone)) : "",
      cust?.address || "",
      cust?.postalCode ? faNum(Number(cust.postalCode)) : "",
      displaySheba(cust?.sheba || ""),
      list.length,
      totalSum,
      paidSum,
      totalSum - paidSum,
      firstDate,
      lastDate,
      loyalty,
    ]);
    const rowIndex = row.number;
    styleDataRow(ws, rowIndex, i % 2 === 1);
    ws.getCell(`B${rowIndex}`).alignment = { ...alignRtl, horizontal: "right" };
    ws.getCell(`D${rowIndex}`).alignment = { ...alignRtl, horizontal: "right" };
    for (const col of [8, 9, 10]) {
      ws.getCell(rowIndex, col).numFmt = MONEY_FMT;
    }
    if (totalSum - paidSum > 0) {
      ws.getCell(`J${rowIndex}`).font = fBody(true, "FFB91C1C");
    }
    // وفاداری رنگی
    const loyaltyCell = ws.getCell(`M${rowIndex}`);
    if (loyalty === "طلایی") {
      styleCell(loyaltyCell, {
        font: fBody(true, C.gold),
        alignment: alignCenter,
      });
    }
  });

  /* پانویس */
  const footRow = ws.addRow([]);
  const foot = ws.getRow(footRow.number + 1);
  foot.values = [
    "خروجی نرم‌افزار فروش‌یار — باشگاه مشتریان با آدرس، کدپستی و شماره شبا",
  ];
  ws.mergeCells(`A${foot.number}:M${foot.number}`);
  styleCell(ws.getCell(`A${foot.number}`), {
    font: { name: FONT, size: 9, color: { argb: C.textSub } },
    alignment: alignCenter,
  });

  return ws;
}

/* ------------------------------------------------------------------ */
/* شیت ۳ — انبارداری                                                   */

function buildWarehouseSheet(wb: ExcelWorkbook, d: ExcelData) {
  const ws = wb.addWorksheet("انبارداری", {
    views: [{ rightToLeft: true, state: "frozen", ySplit: 5, showGridLines: false }],
    pageSetup: {
      paperSize: 9,
      orientation: "portrait",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      horizontalCentered: true,
    },
  });

  /* بخش ۱: موجودی کالاها */
  const headers = [
    "ردیف",
    "نام کالا",
    "واحد",
    "نوع",
    `قیمت واحد (${d.currencyLabel})`,
    "موجودی فعلی",
    "حداقل موجودی",
    "وضعیت انبار",
    `ارزش موجودی (${d.currencyLabel})`,
  ];
  ws.columns = [
    { width: 6 }, { width: 32 }, { width: 10 }, { width: 9 }, { width: 14 },
    { width: 11 }, { width: 11 }, { width: 14 }, { width: 16 },
  ];

  addTitleBand(
    ws,
    "انبارداری",
    `${d.profile.businessName || d.profile.name || "فروشگاه من"}  |  تاریخ خروجی: ${faDate(Date.now())}  |  ${faNum(d.products.filter((p) => p.type === "goods").length)} کالای شمارش‌شونده`,
    headers.length
  );
  addTableHeader(ws, 4, headers);

  const goods = d.products.filter((p) => p.type === "goods");
  let stockValue = 0;
  let lowCount = 0;

  goods.forEach((p, i) => {
    const stock = productStock(p.id, d.stockMovements);
    const minStock = Math.max(0, p.minStock || 0);
    const low = minStock > 0 && stock <= minStock;
    const value = stock * p.price;
    stockValue += value;
    if (low) lowCount++;

    const row = ws.addRow([
      i + 1,
      p.name,
      p.unit || "عدد",
      "کالا",
      p.price,
      stock,
      minStock || "—",
      low ? "کمبود موجودی" : minStock > 0 ? "نرمال" : "بدون هشدار",
      value,
    ]);
    const rowIndex = row.number;
    styleDataRow(ws, rowIndex, i % 2 === 1);
    ws.getCell(`B${rowIndex}`).alignment = { ...alignRtl, horizontal: "right" };
    ws.getCell(rowIndex, 5).numFmt = MONEY_FMT;
    ws.getCell(rowIndex, 9).numFmt = MONEY_FMT;
    if (low) {
      styleCell(ws.getCell(`H${rowIndex}`), {
        font: fBody(true, "FFB91C1C"),
        fill: { type: "pattern", pattern: "solid", fgColor: { argb: C.lowBg } },
        alignment: alignCenter,
        border: borderAll,
      });
    }
  });

  if (goods.length > 0) {
    const totalRow = ws.addRow([
      "",
      "جمع ارزش موجودی انبار",
      "",
      "",
      "",
      "",
      "",
      lowCount > 0 ? `${faNum(lowCount)} کالا در هشدار` : "",
      stockValue,
    ]);
    const rn = totalRow.number;
    totalRow.height = 24;
    totalRow.eachCell((cell, col) => {
      styleCell(cell, {
        font: { name: FONT, size: 11, bold: true, color: { argb: C.text } },
        fill: { type: "pattern", pattern: "solid", fgColor: { argb: C.totalBg } },
        alignment: alignCenter,
        border: borderAll,
      });
      if (col === 9) cell.numFmt = MONEY_FMT;
    });
  }

  /* بخش ۲: گردش کالا (آخرین گردش‌ها) */
  const movStart = ws.addRow([]);
  const sectionRow = ws.getRow(movStart.number + 1);
  sectionRow.values = ["گردش کالا — ورود و خروج (۵۰۰ گردش اخیر)"];
  ws.mergeCells(`A${sectionRow.number}:I${sectionRow.number}`);
  styleCell(ws.getCell(`A${sectionRow.number}`), {
    font: { name: FONT, size: 12, bold: true, color: { argb: C.titleBg } },
    fill: { type: "pattern", pattern: "solid", fgColor: { argb: C.infoBg } },
    alignment: alignCenter,
  });
  sectionRow.height = 24;

  const movHeaders = [
    "ردیف",
    "تاریخ",
    "کالا",
    "نوع گردش",
    "ورود",
    "خروج",
    "مرجع",
    "توضیح",
    "",
  ];
  const headerRow = ws.addRow(movHeaders);
  headerRow.eachCell((cell) => {
    styleCell(cell, {
      font: { name: FONT, size: 10.5, bold: true, color: { argb: C.white } },
      fill: { type: "pattern", pattern: "solid", fgColor: { argb: C.headerBg } },
      alignment: alignCenter,
      border: borderAll,
    });
  });
  headerRow.height = 24;

  const movements = [...d.stockMovements].sort((a, b) => b.createdAt - a.createdAt).slice(0, 500);
  movements.forEach((m, i) => {
    const isIn = m.signed >= 0;
    const row = ws.addRow([
      i + 1,
      faDate(m.createdAt),
      m.productName,
      movTypeLabel(m.type),
      isIn ? m.qty : "",
      !isIn ? m.qty : "",
      m.refLabel || "دستی",
      m.note || "",
      "",
    ]);
    const rowIndex = row.number;
    styleDataRow(ws, rowIndex, i % 2 === 1);
    ws.getCell(`C${rowIndex}`).alignment = { ...alignRtl, horizontal: "right" };
    ws.getCell(`G${rowIndex}`).alignment = { ...alignRtl, horizontal: "right" };
    styleCell(ws.getCell(`E${rowIndex}`), { font: fBody(true, "FF15803D"), alignment: alignCenter, border: borderAll });
    styleCell(ws.getCell(`F${rowIndex}`), { font: fBody(true, "FFB91C1C"), alignment: alignCenter, border: borderAll });
  });

  if (movements.length === 0) {
    const emptyRow = ws.addRow(["", "", "هنوز گردشی ثبت نشده است", "", "", "", "", "", ""]);
    ws.mergeCells(`C${emptyRow.number}:H${emptyRow.number}`);
    styleCell(ws.getCell(`C${emptyRow.number}`), {
      font: { name: FONT, size: 10, color: { argb: C.textSub } },
      alignment: alignCenter,
    });
  }

  return ws;
}

function movTypeLabel(t: StockMovement["type"]): string {
  switch (t) {
    case "initial":
      return "موجودی اولیه";
    case "in":
      return "ورود کالا";
    case "out":
      return "خروج کالا";
    case "invoice_out":
      return "فروش";
    case "return_in":
      return "مرجوعی";
    case "adjust":
      return "اصلاح موجودی";
    default:
      return "";
  }
}

/* ------------------------------------------------------------------ */

/** ساخت کل کتاب اکسل — خروجی: Blob آماده ذخیره/اشتراک */
export async function buildExcelBlob(d: ExcelData): Promise<Blob> {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = "فروش‌یار";
  wb.lastModifiedBy = "فروش‌یار";
  wb.created = new Date();
  wb.modified = new Date();
  wb.views = [{ x: 0, y: 0, width: 20000, height: 12000, firstSheet: 0, activeTab: 0, visibility: "visible" }];

  buildInvoicesSheet(wb, d);
  buildCustomersSheet(wb, d);
  buildWarehouseSheet(wb, d);

  /* اعمال فونت Vazirmatn روی همه سلول‌های باقی‌مانده */
  for (const ws of wb.worksheets) {
    ws.eachRow((row) => {
      row.eachCell((cell) => {
        if (!cell.font || cell.font.name !== FONT) {
          cell.font = { name: FONT, size: 10.5, ...(cell.font?.bold ? { bold: true } : {}) };
        }
      });
    });
  }

  const buffer = await wb.xlsx.writeBuffer();
  return new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}

/** نام فایل خروجی اکسل */
export function excelFileName(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `ForoshYar-Excel-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}.xlsx`;
}

/** ساخت خروجی اکسل از داده‌های فعلی استور */
export async function buildExcelFromStore(): Promise<Blob> {
  const s = useStore.getState();
  return buildExcelBlob({
    profile: s.profile,
    invoices: s.invoices,
    customers: s.customers,
    products: s.products,
    stockMovements: s.stockMovements,
    returns: s.returns,
    currencyLabel: s.profile.currency === "toman" ? "تومان" : "ریال",
  });
}
