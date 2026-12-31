"use client";

/* فروش‌یار — ورود گروهی کالاها و مشتریان از فایل (Excel / CSV)
   سه مرحله: انتخاب فایل ← تطبیق ستون‌ها ← بررسی و ثبت
   - فایل xlsx با ExcelJS (dynamic import) و CSV با پارسر متنی خوانده می‌شود
   - ردیف اول فایل سرستون است؛ تطبیق خودکار ستون‌ها با امکان تغییر دستی
   - تشخیص ردیف تکراری با سه حالت: رد شو / جایگزین فعلی کن / تغییر نام و ذخیره
   - دانلود قالب نمونه و گزارش ردیف‌های نادیده‌گرفته‌شده */

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  Eye,
  FileSpreadsheet,
  FileUp,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/pro/store";
import { UNITS } from "@/lib/pro/types";
import { faNum, parseNumInput, toEnDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SectionCard, faGroup } from "@/components/pro/ui";

/* ---------------- تعریف فیلدهای هدف ---------------- */

interface FieldDef {
  key: string;
  label: string;
  required?: boolean;
  aliases: string[];
}

const PRODUCT_FIELDS: FieldDef[] = [
  { key: "name", label: "نام کالا", required: true, aliases: ["نام", "نام کالا/خدمات", "عنوان کالا"] },
  { key: "code", label: "کد بارکد", aliases: ["بارکد", "کد کالا", "کد"] },
  { key: "category", label: "دسته‌بندی", aliases: ["دسته بندی", "دسته", "گروه"] },
  { key: "unit", label: "واحد", aliases: ["واحد شمارش", "مقیاس"] },
  { key: "purchasePrice", label: "قیمت خرید", aliases: ["بهای خرید", "قیمت خرید (تومان)"] },
  { key: "salePrice", label: "قیمت فروش", aliases: ["بهای فروش", "قیمت فروش (تومان)", "قیمت واحد"] },
  { key: "minStock", label: "حداقل موجودی", aliases: ["نقطه سفارش", "حداقل"] },
  { key: "note", label: "توضیحات", aliases: ["توضیح", "شرح"] },
];

const CUSTOMER_FIELDS: FieldDef[] = [
  { key: "name", label: "نام", required: true, aliases: ["نام مشتری", "نام و نام خانوادگی", "عنوان"] },
  { key: "phone", label: "تلفن", aliases: ["موبایل", "شماره تماس", "تلفن همراه", "شماره تماس"] },
  { key: "address", label: "نشانی", aliases: ["آدرس", "آدرس دقیق"] },
  { key: "postalCode", label: "کدپستی", aliases: ["کد پستی"] },
  { key: "sheba", label: "شبا", aliases: ["شماره شبا"] },
  { key: "nationalId", label: "کد ملی", aliases: ["کدملی"] },
  { key: "creditLimit", label: "سقف بدهی", aliases: ["سقف بدهی (تومان)", "اعتبار"] },
  { key: "note", label: "توضیحات", aliases: ["توضیح", "شرح"] },
];

/* ---------------- قالب نمونه ---------------- */

const PRODUCT_TEMPLATE_HEADERS = [
  "نام کالا", "کد بارکد", "دسته‌بندی", "واحد",
  "قیمت خرید", "قیمت فروش", "حداقل موجودی", "توضیحات",
];
const PRODUCT_TEMPLATE_WIDTHS = [30, 16, 16, 10, 14, 14, 13, 38];
const PRODUCT_TEMPLATE_EXAMPLE = [
  "چای کیسه‌ای نمونه", "6260123456785", "نوشیدنی", "بسته",
  85000, 109000, 5, "این ردیف نمونه است؛ پس از تکمیل اطلاعات آن را حذف کنید",
];

const CUSTOMER_TEMPLATE_HEADERS = [
  "نام", "تلفن", "نشانی", "کدپستی",
  "شبا", "کد ملی", "سقف بدهی", "توضیحات",
];
const CUSTOMER_TEMPLATE_WIDTHS = [26, 15, 46, 13, 28, 14, 15, 38];
const CUSTOMER_TEMPLATE_EXAMPLE = [
  "علی محمدی", "09123456789", "تهران، خیابان ولیعصر، پلاک ۱۲، واحد ۳",
  "1593745612", "IR120570028180101644799101", "0079501234",
  2000000, "این ردیف نمونه است؛ پس از تکمیل اطلاعات آن را حذف کنید",
];

const STEP_LABELS = ["انتخاب فایل", "تطبیق ستون‌ها", "بررسی و ثبت"];
const IGNORE = -1;

/* ---------------- ابزارها ---------------- */

/** نرمال‌سازی نام سرستون/دسته — حذف نیم‌فاصله و فاصله، یکدست‌سازی حروف */
function normHeader(s: string): string {
  return s
    .replace(/[\u200c\u200e\u200f]/g, "")
    .replace(/\s+/g, "")
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .trim()
    .toLowerCase();
}

/** استخراج متن خام از سلول ExcelJS (متن، عدد، فرمول، rich text، تاریخ) */
function cellToText(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "string") return v.trim();
  if (typeof v === "number") return String(v);
  if (typeof v === "boolean") return v ? "1" : "";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  const o = v as Record<string, unknown>;
  if (Array.isArray(o.richText)) {
    return (o.richText as { text?: unknown }[])
      .map((t) => (t && typeof t.text === "string" ? t.text : ""))
      .join("")
      .trim();
  }
  if ("result" in o) return cellToText(o.result);
  if (typeof o.text === "string") return o.text.trim();
  if (typeof o.error === "string") return "";
  return "";
}

/** پارس CSV — تقسیم خط با \r?\n و سلول با کاما با پشتیبانی نقل‌قول ساده */
function parseCsv(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, "");
  const out: string[][] = [];
  let row: string[] = [];
  let cur = "";
  let quoted = false;
  const pushCell = () => {
    row.push(cur.trim());
    cur = "";
  };
  const pushRow = () => {
    pushCell();
    out.push(row);
    row = [];
  };
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          quoted = false;
        }
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === ",") {
      pushCell();
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      pushRow();
    } else {
      cur += ch;
    }
  }
  if (cur !== "" || row.length > 0) pushRow();
  return out.filter((r) => r.some((c) => c !== ""));
}

/** خواندن فایل — xlsx با ExcelJS، بقیه به‌عنوان CSV */
async function parseFile(file: File): Promise<string[][]> {
  let raw: string[][] = [];
  if (/\.xlsx$/i.test(file.name)) {
    const ExcelJS = (await import("exceljs")).default;
    const wb = new ExcelJS.Workbook();
    const buf = await file.arrayBuffer();
    await wb.xlsx.load(buf);
    const ws = wb.worksheets[0];
    if (!ws) throw new Error("هیچ برگه‌ای در فایل یافت نشد");
    ws.eachRow((row) => {
      const cells: string[] = [];
      row.eachCell({ includeEmpty: true }, (cell, colNum) => {
        cells[colNum - 1] = cellToText(cell.value);
      });
      raw.push(Array.from(cells, (c) => c ?? ""));
    });
  } else {
    raw = parseCsv(await file.text());
  }
  const width = raw.reduce((m, r) => Math.max(m, r.length), 0);
  return raw
    .map((r) => Array.from({ length: width }, (_, i) => r[i] ?? ""))
    .filter((r) => r.some((c) => c !== ""));
}

/** تطبیق خودکار ستون‌ها با نام سرستون — تطبیق دقیق سپس منعطف */
function autoMap(headers: string[], fields: FieldDef[]): Record<string, number> {
  const norm = headers.map((h) => normHeader(h));
  const used = new Set<number>();
  const map: Record<string, number> = {};
  for (const f of fields) map[f.key] = IGNORE;
  const variants = (f: FieldDef) => [f.label, ...f.aliases].map(normHeader);
  /* عبور اول — تطبیق دقیق */
  for (const f of fields) {
    const vs = variants(f);
    const idx = norm.findIndex((h, i) => !used.has(i) && h !== "" && vs.includes(h));
    if (idx >= 0) {
      map[f.key] = idx;
      used.add(idx);
    }
  }
  /* عبور دوم — تطبیق منعطف (شامل بودن) */
  for (const f of fields) {
    if (map[f.key] >= 0) continue;
    const vs = variants(f).filter((v) => v.length >= 2);
    const idx = norm.findIndex(
      (h, i) => !used.has(i) && h !== "" && vs.some((v) => h.includes(v) || v.includes(h))
    );
    if (idx >= 0) {
      map[f.key] = idx;
      used.add(idx);
    }
  }
  return map;
}

/* ---------------- ردیف اعتبارسنجی‌شده ---------------- */

interface ImportRow {
  row: number; // شماره ردیف در فایل (سرستون = ۱)
  name: string;
  /* کالا */
  code: string;
  catName: string;
  catExists: boolean;
  unit: string;
  purchasePrice: number;
  salePrice: number;
  minStock: number;
  /* مشتری */
  phone: string;
  address: string;
  postalCode: string;
  sheba: string;
  nationalId: string;
  creditLimit: number;
  /* مشترک */
  note: string;
  error: string | null;
  dup: boolean;
  dupReason: string;
}

function rowSummary(r: ImportRow, isProducts: boolean): string {
  const parts: string[] = [];
  if (isProducts) {
    if (r.code) parts.push(`کد: ${r.code}`);
    if (r.catName) parts.push(`دسته: ${r.catName}${r.catExists ? "" : " (جدید)"}`);
    if (r.unit) parts.push(`واحد: ${r.unit}`);
    if (r.purchasePrice > 0) parts.push(`خرید: ${faGroup(r.purchasePrice)}`);
    if (r.salePrice > 0) parts.push(`فروش: ${faGroup(r.salePrice)}`);
    if (r.minStock > 0) parts.push(`حداقل: ${faNum(r.minStock)}`);
  } else {
    if (r.phone) parts.push(`تلفن: ${r.phone}`);
    if (r.nationalId) parts.push(`کد ملی: ${r.nationalId}`);
    if (r.creditLimit > 0) parts.push(`سقف بدهی: ${faGroup(r.creditLimit)}`);
  }
  return parts.join(" • ") || "—";
}

function RowStatusBadge({ r }: { r: ImportRow }) {
  if (r.error) {
    return (
      <Badge variant="secondary" className="border-transparent bg-danger-soft font-bold text-danger-text">
        خطا
      </Badge>
    );
  }
  if (r.dup) {
    return (
      <Badge variant="secondary" className="border-transparent bg-danger-soft font-bold text-danger-text">
        تکراری
      </Badge>
    );
  }
  return (
    <Badge variant="secondary" className="border-transparent bg-success-soft font-bold text-success">
      آماده
    </Badge>
  );
}

interface ImportResult {
  imported: number;
  replaced: number;
  renamed: number;
  dupSkipped: number;
  failed: number;
  skipped: { row: number; reason: string }[];
}

type DupMode = "skip" | "replace" | "rename";

const DUP_MODES: { value: DupMode; label: string; desc: string }[] = [
  { value: "skip", label: "رد شو", desc: "ردیف‌های تکراری ثبت نمی‌شوند (پیش‌فرض)" },
  { value: "replace", label: "جایگزین فعلی کن", desc: "اطلاعات موجود با داده جدید فایل به‌روزرسانی می‌شود" },
  { value: "rename", label: "تغییر نام بده و ثبت کن", desc: "با پسوند «(کپی)» به‌عنوان مورد جدید ذخیره می‌شود" },
];

/** نام جایگزین یکتا برای حالت «تغییر نام» — پسوند خوانا به‌جای (۱) */
function uniqueCopyName(name: string, taken: Set<string>): string {
  const base = `${name} (کپی)`;
  if (!taken.has(base)) {
    taken.add(base);
    return base;
  }
  for (let n = 2; n < 100; n += 1) {
    const candidate = `${name} (کپی ${faNum(n)})`;
    if (!taken.has(candidate)) {
      taken.add(candidate);
      return candidate;
    }
  }
  return `${name} (${Date.now().toString().slice(-4)})`;
}

/* ---------------- دیالوگ اصلی ---------------- */

export function ImportDialog({
  open,
  onOpenChange,
  kind,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  kind: "products" | "customers";
}) {
  const isProducts = kind === "products";
  const fields = useMemo(() => (isProducts ? PRODUCT_FIELDS : CUSTOMER_FIELDS), [isProducts]);
  const templateHeaders = isProducts ? PRODUCT_TEMPLATE_HEADERS : CUSTOMER_TEMPLATE_HEADERS;
  const templateExample = isProducts ? PRODUCT_TEMPLATE_EXAMPLE : CUSTOMER_TEMPLATE_EXAMPLE;
  const nameLabel = isProducts ? "نام کالا" : "نام مشتری";

  const products = useStore((s) => s.products);
  const customers = useStore((s) => s.customers);
  const categories = useStore((s) => s.categories);

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [file, setFile] = useState<File | null>(null);
  const [rows, setRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<Record<string, number>>({});
  const [dupMode, setDupMode] = useState<DupMode>("skip");
  const [parsing, setParsing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [templateLoading, setTemplateLoading] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [resetKey, setResetKey] = useState(0);

  const resetAll = useCallback(() => {
    setStep(1);
    setFile(null);
    setRows([]);
    setMapping({});
    setDupMode("skip");
    setParsing(false);
    setImporting(false);
    setResult(null);
    setResetKey((k) => k + 1);
  }, []);

  /* هر بار باز شدن، از صفر شروع می‌شود */
  useEffect(() => {
    if (open) resetAll();
  }, [open, resetAll]);

  const headerRow = rows[0] ?? [];
  const dataRows = useMemo(() => rows.slice(1), [rows]);

  /* ---------- اعتبارسنجی و تشخیص تکراری ---------- */
  const validated = useMemo<ImportRow[]>(() => {
    if (rows.length < 2) return [];
    const body = rows.slice(1);
    const get = (cells: string[], key: string) => {
      const idx = mapping[key] ?? IGNORE;
      return idx >= 0 ? (cells[idx] ?? "").trim() : "";
    };
    const seenCodes = new Set<string>();
    const seenNames = new Set<string>();
    const seenPhones = new Set<string>();
    const out: ImportRow[] = [];
    body.forEach((cells, i) => {
      const empty = fields.every((f) => get(cells, f.key) === "");
      if (empty) return; // ردیف کاملاً خالی — نادیده گرفته می‌شود
      const rowNo = i + 2;
      const name = get(cells, "name");
      const note = get(cells, "note");
      let error: string | null = null;
      if (name === "") {
        error = `ستون «${nameLabel}» خالی است — ردیف قابل ثبت نیست`;
      }
      let code = "";
      let catName = "";
      let catExists = false;
      let unit = "";
      let purchasePrice = 0;
      let salePrice = 0;
      let minStock = 0;
      let phone = "";
      let address = "";
      let postalCode = "";
      let sheba = "";
      let nationalId = "";
      let creditLimit = 0;
      if (isProducts) {
        code = toEnDigits(get(cells, "code")).replace(/\s+/g, "");
        catName = get(cells, "category");
        const unitRaw = get(cells, "unit");
        unit = UNITS.includes(unitRaw) ? unitRaw : "عدد";
        purchasePrice = parseNumInput(get(cells, "purchasePrice"));
        salePrice = parseNumInput(get(cells, "salePrice"));
        minStock = Math.round(parseNumInput(get(cells, "minStock")));
        catExists = catName !== "" && categories.some((c) => normHeader(c.name) === normHeader(catName));
      } else {
        phone = toEnDigits(get(cells, "phone")).replace(/\s+/g, "");
        address = get(cells, "address");
        postalCode = toEnDigits(get(cells, "postalCode")).replace(/\s+/g, "");
        sheba = toEnDigits(get(cells, "sheba")).replace(/\s+/g, "");
        nationalId = toEnDigits(get(cells, "nationalId")).replace(/\s+/g, "");
        creditLimit = parseNumInput(get(cells, "creditLimit"));
      }
      /* تشخیص تکراری — در استور یا داخل همین فایل */
      const reasons: string[] = [];
      if (isProducts) {
        if (code !== "" && (products.some((p) => !!p.code && p.code === code) || seenCodes.has(code))) {
          reasons.push("کد بارکد تکراری");
        }
        if (name !== "" && (products.some((p) => p.name === name) || seenNames.has(name))) {
          reasons.push("نام کالا تکراری");
        }
      } else {
        if (phone !== "" && (customers.some((c) => c.phone === phone) || seenPhones.has(phone))) {
          reasons.push("شماره تلفن تکراری");
        }
        if (name !== "" && (customers.some((c) => c.name === name) || seenNames.has(name))) {
          reasons.push("نام مشتری تکراری");
        }
      }
      if (name !== "") {
        seenNames.add(name);
        if (isProducts && code !== "") seenCodes.add(code);
        if (!isProducts && phone !== "") seenPhones.add(phone);
      }
      out.push({
        row: rowNo,
        name,
        code,
        catName,
        catExists,
        unit,
        purchasePrice,
        salePrice,
        minStock,
        phone,
        address,
        postalCode,
        sheba,
        nationalId,
        creditLimit,
        note,
        error,
        dup: reasons.length > 0,
        dupReason: reasons.length > 0 ? `تکراری: ${reasons.join("، ")}` : "",
      });
    });
    return out;
  }, [rows, mapping, fields, isProducts, nameLabel, products, customers, categories]);

  const stats = useMemo(
    () => ({
      total: validated.length,
      ready: validated.filter((r) => !r.error && !r.dup).length,
      dup: validated.filter((r) => r.dup && !r.error).length,
      error: validated.filter((r) => r.error).length,
    }),
    [validated]
  );

  const importable = useMemo(
    () => validated.filter((r) => !r.error && (!r.dup || dupMode !== "skip")).length,
    [validated, dupMode]
  );

  const nameUnmapped = (mapping.name ?? IGNORE) < 0;

  /* ---------- انتخاب و پارس فایل ---------- */
  const handleFile = async (f: File | undefined) => {
    if (!f) return;
    setParsing(true);
    try {
      const parsed = await parseFile(f);
      if (parsed.length < 2) {
        toast.error("فایل باید شامل ردیف سرستون و حداقل یک ردیف داده باشد");
        return;
      }
      setFile(f);
      setRows(parsed);
      setMapping(autoMap(parsed[0], fields));
      setResult(null);
      setStep(2);
      toast.success(`فایل خوانده شد — ${faNum(parsed.length - 1)} ردیف داده`);
    } catch (e) {
      toast.error("خواندن فایل ناموفق بود", {
        description: e instanceof Error ? e.message : String(e),
      });
    } finally {
      setParsing(false);
    }
  };

  /* ---------- دانلود قالب نمونه (xlsx واقعی) ---------- */
  const downloadTemplate = async () => {
    setTemplateLoading(true);
    try {
      const ExcelJS = (await import("exceljs")).default;
      const wb = new ExcelJS.Workbook();
      wb.creator = "فروش‌یار";
      wb.lastModifiedBy = "فروش‌یار";
      const ws = wb.addWorksheet(isProducts ? "کالاها" : "مشتریان", {
        views: [{ rightToLeft: true, state: "frozen", ySplit: 1 }],
      });
      ws.columns = (isProducts ? PRODUCT_TEMPLATE_WIDTHS : CUSTOMER_TEMPLATE_WIDTHS).map((w) => ({ width: w }));
      const header = ws.addRow(templateHeaders);
      header.height = 26;
      header.eachCell((cell) => {
        cell.font = { name: "Vazirmatn", size: 11, bold: true, color: { argb: "FFFFFFFF" } };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0B5D50" } };
        cell.alignment = { horizontal: "center", vertical: "middle", readingOrder: "rtl" };
      });
      const example = ws.addRow(templateExample);
      example.height = 22;
      example.eachCell((cell) => {
        cell.font = { name: "Vazirmatn", size: 10.5, color: { argb: "FF5B6B63" } };
        cell.alignment = { horizontal: "right", vertical: "middle", readingOrder: "rtl" };
      });
      const buffer = await wb.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = isProducts ? "foroshyar-products-template.xlsx" : "foroshyar-customers-template.xlsx";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success("قالب نمونه دانلود شد");
    } catch (e) {
      toast.error("ساخت قالب نمونه ناموفق بود", {
        description: e instanceof Error ? e.message : String(e),
      });
    } finally {
      setTemplateLoading(false);
    }
  };

  /* ---------- ثبت نهایی ---------- */
  const runImport = () => {
    if (importing || importable === 0) return;
    setImporting(true);
    try {
      const skipped: { row: number; reason: string }[] = [];
      const catMap = new Map<string, string>();
      for (const c of useStore.getState().categories) catMap.set(normHeader(c.name), c.id);
      /* نام‌های اشغال‌شده برای تولید پسوند «کپی» یکتا */
      const takenNames = new Set<string>([
        ...useStore.getState().products.map((p) => p.name),
        ...useStore.getState().customers.map((c) => c.name),
      ]);
      let imported = 0;
      let replaced = 0;
      let renamed = 0;
      let dupSkipped = 0;
      let failed = 0;
      for (const r of validated) {
        if (r.error) {
          skipped.push({ row: r.row, reason: r.error });
          failed++;
          continue;
        }
        if (r.dup && dupMode === "skip") {
          skipped.push({ row: r.row, reason: r.dupReason });
          dupSkipped++;
          continue;
        }
        try {
          if (isProducts) {
            /* دسته‌بندی — تطبیق با نام؛ در صورت نبود، خودکار ساخته می‌شود */
            let categoryId: string | null = null;
            if (r.catName) {
              const key = normHeader(r.catName);
              let id = catMap.get(key);
              if (!id) {
                useStore.getState().addCategory(r.catName, null);
                const created = useStore.getState().categories.find((c) => normHeader(c.name) === key);
                if (created) {
                  id = created.id;
                  catMap.set(key, id);
                }
              }
              categoryId = id ?? null;
            }
            const base = {
              name: r.name,
              code: r.code,
              categoryId,
              unit: UNITS.includes(r.unit) ? r.unit : "عدد",
              purchasePrice: r.purchasePrice,
              salePrice: r.salePrice,
              minStock: r.minStock,
              note: r.note,
            };
            if (r.dup && dupMode === "replace") {
              /* جایگزینی — تطبیق با کد بارکد، وگرنه نام */
              const st = useStore.getState();
              const existing =
                (r.code ? st.products.find((p) => !!p.code && p.code === r.code) : undefined) ??
                st.products.find((p) => p.name === r.name);
              if (existing) {
                useStore.getState().updateProduct(existing.id, base);
                replaced++;
              } else {
                useStore.getState().addProduct({ ...base, type: "goods", maxStock: 0, image: "", active: true });
                imported++;
              }
            } else if (r.dup && dupMode === "rename") {
              useStore.getState().addProduct({
                ...base,
                name: uniqueCopyName(r.name, takenNames),
                code: "", /* کد تکراری برای نسخه کپی خالی می‌شود */
                type: "goods",
                maxStock: 0,
                image: "",
                active: true,
              });
              renamed++;
            } else {
              useStore.getState().addProduct({ ...base, type: "goods", maxStock: 0, image: "", active: true });
              imported++;
            }
          } else {
            const base = {
              name: r.name,
              phone: r.phone,
              address: r.address,
              postalCode: r.postalCode,
              sheba: r.sheba,
              nationalId: r.nationalId,
              creditLimit: r.creditLimit,
              note: r.note,
            };
            if (r.dup && dupMode === "replace") {
              const st = useStore.getState();
              const existing =
                (r.phone ? st.customers.find((c) => !!c.phone && c.phone === r.phone) : undefined) ??
                st.customers.find((c) => c.name === r.name);
              if (existing) {
                useStore.getState().updateCustomer(existing.id, base);
                replaced++;
              } else {
                useStore.getState().addCustomer({ ...base, redeemedPoints: 0 });
                imported++;
              }
            } else if (r.dup && dupMode === "rename") {
              useStore.getState().addCustomer({
                ...base,
                name: uniqueCopyName(r.name, takenNames),
                phone: "", /* تلفن تکراری برای نسخه کپی خالی می‌شود */
                redeemedPoints: 0,
              });
              renamed++;
            } else {
              useStore.getState().addCustomer({ ...base, redeemedPoints: 0 });
              imported++;
            }
          }
        } catch (err) {
          failed++;
          skipped.push({
            row: r.row,
            reason: err instanceof Error ? err.message : "خطای ناشناخته هنگام ثبت",
          });
        }
      }
      setResult({ imported, replaced, renamed, dupSkipped, failed, skipped });
      const total = imported + replaced + renamed;
      toast.success(`فایل ورودی: ${faNum(total)} ردیف پردازش شد`);
      toast.info("جزئیات ورود فایل", {
        description: `${faNum(imported)} جدید • ${faNum(replaced)} جایگزین‌شده • ${faNum(renamed)} با تغییر نام • ${faNum(dupSkipped)} تکراری رد‌شده • ${faNum(failed)} خطا`,
      });
      if (skipped.length === 0) {
        window.setTimeout(() => onOpenChange(false), 1100);
      }
    } finally {
      setImporting(false);
    }
  };

  /* ---------------- نمایش ---------------- */

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-hidden sm:max-w-2xl lg:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-right">
            <FileSpreadsheet className="h-5 w-5 text-brand" />
            {isProducts ? "ورود کالاها از فایل" : "ورود مشتریان از فایل"}
          </DialogTitle>
          <DialogDescription className="text-right">
            {isProducts
              ? "کالاها را به‌صورت گروهی از فایل Excel یا CSV وارد کنید؛ ردیف اول فایل باید سرستون باشد."
              : "مشتریان را به‌صورت گروهی از فایل Excel یا CSV وارد کنید؛ ردیف اول فایل باید سرستون باشد."}
          </DialogDescription>
        </DialogHeader>

        {/* نشانگر مراحل */}
        <div className="flex flex-wrap items-center gap-1.5">
          {STEP_LABELS.map((label, i) => {
            const n = (i + 1) as 1 | 2 | 3;
            const active = !result && step === n;
            const done = (!result && step > n) || !!result;
            return (
              <div
                key={label}
                className={cn(
                  "flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold transition-colors",
                  active && "border-transparent bg-primary text-primary-foreground",
                  done && !active && "border-transparent bg-success-soft text-success",
                  !active && !done && "text-muted-foreground"
                )}
              >
                <span className="tabular-nums">{faNum(n)}</span>
                <span>{label}</span>
              </div>
            );
          })}
        </div>

        {/* محتوای مرحله */}
        <div className="max-h-[56vh] overflow-y-auto pl-1">
          {result ? (
            /* ---------- نتیجه ورود ---------- */
            <div className="space-y-3">
              <div
                className={cn(
                  "flex items-start gap-3 rounded-2xl border border-transparent p-4",
                  result.imported + result.replaced + result.renamed > 0 ? "bg-success-soft" : "bg-danger-soft"
                )}
              >
                {result.imported + result.replaced + result.renamed > 0 ? (
                  <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-success" />
                ) : (
                  <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-danger-text" />
                )}
                <div>
                  <p
                    className={cn(
                      "text-sm font-extrabold",
                      result.imported + result.replaced + result.renamed > 0 ? "text-success" : "text-danger-text"
                    )}
                  >
                    {faNum(result.imported + result.replaced + result.renamed)} ردیف پردازش شد
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    {faNum(result.imported)} جدید • {faNum(result.replaced)} جایگزین‌شده •{" "}
                    {faNum(result.renamed)} تغییر نام • {faNum(result.dupSkipped)} تکراری رد‌شده •{" "}
                    {faNum(result.failed)} خطا
                  </p>
                </div>
              </div>
              <SectionCard title="ردیف‌های نادیده‌گرفته‌شده" icon={AlertTriangle}>
                {result.skipped.length === 0 ? (
                  <p className="text-xs text-muted-foreground">همه ردیف‌ها بدون خطا ثبت شدند.</p>
                ) : (
                  <div className="max-h-44 space-y-1.5 overflow-y-auto rounded-xl bg-muted/40 p-2">
                    {result.skipped.map((s, i) => (
                      <div
                        key={`${s.row}-${i}`}
                        className="flex items-start justify-between gap-3 rounded-lg bg-card px-2.5 py-1.5 text-xs"
                      >
                        <span className="shrink-0 font-bold tabular-nums text-danger-text">
                          ردیف {faNum(s.row)}
                        </span>
                        <span className="text-left leading-relaxed text-muted-foreground">{s.reason}</span>
                      </div>
                    ))}
                  </div>
                )}
              </SectionCard>
            </div>
          ) : step === 1 ? (
            /* ---------- مرحله ۱: انتخاب فایل ---------- */
            <div className="space-y-3">
              <SectionCard title="انتخاب فایل" icon={FileUp} contentClassName="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="import-file-input" className="text-xs">
                    فایل Excel یا CSV
                  </Label>
                  <Input
                    key={resetKey}
                    id="import-file-input"
                    type="file"
                    accept=".xlsx,.csv"
                    disabled={parsing}
                    onChange={(e) => handleFile(e.target.files?.[0])}
                    className="h-10 bg-background file:ml-3 file:rounded-md file:border-0 file:bg-tint file:px-3 file:text-xs file:font-bold file:text-brand"
                  />
                </div>
                <p className="text-[11px] leading-relaxed text-muted-foreground">
                  فرمت‌های مجاز: xlsx و csv — ردیف اول فایل به‌عنوان سرستون شناخته می‌شود و ارقام فارسی در اعداد
                  خودکار تبدیل می‌شوند.
                </p>
                {parsing && (
                  <p className="flex items-center gap-2 text-xs font-bold text-brand">
                    <Upload className="h-3.5 w-3.5 animate-pulse" />
                    در حال خواندن فایل...
                  </p>
                )}
                {file && rows.length >= 2 && !parsing && (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl bg-success-soft px-3 py-2 text-xs">
                    <span className="font-bold text-success">فایل آماده است</span>
                    <span className="text-muted-foreground">{file.name}</span>
                    <span className="text-muted-foreground">
                      {faNum(Math.max(1, Math.round(file.size / 1024)))} کیلوبایت
                    </span>
                    <span className="font-bold text-success">{faNum(rows.length - 1)} ردیف داده</span>
                  </div>
                )}
              </SectionCard>
              <SectionCard title="قالب نمونه" icon={Download} contentClassName="space-y-3">
                <p className="text-[11px] leading-relaxed text-muted-foreground">
                  فایل قالب با سرستون‌های استاندارد و یک ردیف نمونه ساخته می‌شود؛ داده‌های خود را مطابق همین
                  سرستون‌ها در آن وارد کنید.
                </p>
                <div className="overflow-x-auto rounded-xl border">
                  <div className="flex min-w-max divide-x divide-border rtl:divide-x-reverse">
                    {templateHeaders.map((h) => (
                      <span key={h} className="bg-tint px-3 py-1.5 text-[11px] font-bold text-brand">
                        {h}
                      </span>
                    ))}
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-9 text-xs"
                  disabled={templateLoading}
                  onClick={downloadTemplate}
                >
                  <Download className="ml-1.5 h-4 w-4" />
                  {templateLoading ? "در حال ساخت قالب..." : "دانلود قالب نمونه"}
                </Button>
              </SectionCard>
            </div>
          ) : step === 2 ? (
            /* ---------- مرحله ۲: تطبیق ستون‌ها + پیش‌نمایش ---------- */
            <div className="space-y-3">
              <SectionCard title="تطبیق ستون‌ها" icon={FileSpreadsheet} contentClassName="space-y-3">
                <p className="text-[11px] text-muted-foreground">
                  برای هر مورد، ستون متناظر در فایل را انتخاب کنید؛ ستون‌های اضافی را «نادیده گرفتن» بگذارید.
                </p>
                <div className="grid gap-2.5 md:grid-cols-2">
                  {fields.map((f) => {
                    const val = mapping[f.key] ?? IGNORE;
                    return (
                      <div
                        key={f.key}
                        className="flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2"
                      >
                        <span className="shrink-0 text-xs font-bold">
                          {f.label}
                          {f.required && <span className="text-danger-text"> *</span>}
                        </span>
                        <Select
                          value={String(val)}
                          onValueChange={(v) =>
                            setMapping((m) => ({ ...m, [f.key]: Number(v) }))
                          }
                        >
                          <SelectTrigger className="h-8 w-[58%] text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="max-h-64">
                            <SelectItem value={String(IGNORE)} className="text-xs">
                              — نادیده گرفتن —
                            </SelectItem>
                            {headerRow.map((h, i) => (
                              <SelectItem key={i} value={String(i)} className="text-xs">
                                {h.trim() !== "" ? h : `ستون ${faNum(i + 1)}`}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    );
                  })}
                </div>
                {nameUnmapped && (
                  <p className="text-xs font-bold text-danger-text">
                    ستون «{nameLabel}» تعیین نشده است — بدون آن هیچ ردیفی ثبت نمی‌شود.
                  </p>
                )}
              </SectionCard>
              <SectionCard
                title="پیش‌نمایش (۵ ردیف اول)"
                icon={Eye}
                contentClassName="space-y-2"
                actions={
                  <span className="text-[11px] text-muted-foreground">
                    مجموع {faNum(dataRows.length)} ردیف
                  </span>
                }
              >
                <div className="overflow-x-auto rounded-xl border">
                  <table className="w-full min-w-max text-right text-xs">
                    <thead>
                      <tr className="bg-muted/60">
                        <th className="border-b px-2.5 py-2 font-bold text-muted-foreground">ردیف</th>
                        {headerRow.map((h, i) => (
                          <th key={i} className="border-b px-2.5 py-2 font-bold text-muted-foreground">
                            {h.trim() !== "" ? h : `ستون ${faNum(i + 1)}`}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {dataRows.slice(0, 5).map((r, ri) => (
                        <tr key={ri} className="border-b last:border-0">
                          <td className="px-2.5 py-1.5 tabular-nums text-muted-foreground">
                            {faNum(ri + 2)}
                          </td>
                          {headerRow.map((_, ci) => (
                            <td key={ci} className="max-w-[150px] truncate px-2.5 py-1.5">
                              {r[ci] ?? ""}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </SectionCard>
            </div>
          ) : (
            /* ---------- مرحله ۳: بررسی و ثبت ---------- */
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  { label: "کل ردیف‌ها", value: stats.total, tone: "text-foreground" },
                  { label: "آماده ثبت", value: stats.ready, tone: "text-success" },
                  { label: "تکراری", value: stats.dup, tone: "text-danger-text" },
                  { label: "خطا", value: stats.error, tone: "text-danger-text" },
                ].map((s) => (
                  <div key={s.label} className="rounded-xl border px-3 py-2.5 text-center">
                    <p className={cn("text-lg font-extrabold tabular-nums", s.tone)}>{faNum(s.value)}</p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">{s.label}</p>
                  </div>
                ))}
              </div>
              <div className="rounded-xl border px-3 py-2.5">
                <Label className="text-xs font-bold">مدیریت ردیف‌های تکراری</Label>
                <RadioGroup
                  value={dupMode}
                  onValueChange={(v) => setDupMode(v as DupMode)}
                  className="mt-2 grid gap-2"
                >
                  {DUP_MODES.map((m) => (
                    <Label
                      key={m.value}
                      htmlFor={`dup-${m.value}`}
                      className={cn(
                        "flex cursor-pointer items-start gap-2.5 rounded-lg border p-2.5 text-xs transition-colors",
                        dupMode === m.value && "border-primary/50 bg-tint"
                      )}
                    >
                      <RadioGroupItem id={`dup-${m.value}`} value={m.value} className="mt-0.5" />
                      <span className="grid gap-0.5">
                        <span className="font-bold">{m.label}</span>
                        <span className="text-[11px] leading-relaxed text-muted-foreground">{m.desc}</span>
                      </span>
                    </Label>
                  ))}
                </RadioGroup>
              </div>
              <div className="overflow-hidden rounded-xl border">
                <div className="max-h-56 overflow-y-auto">
                  <table className="w-full min-w-max text-right text-xs">
                    <thead className="sticky top-0 bg-card">
                      <tr>
                        <th className="border-b px-2.5 py-2 font-bold">ردیف</th>
                        <th className="border-b px-2.5 py-2 font-bold">{nameLabel}</th>
                        <th className="border-b px-2.5 py-2 font-bold">اطلاعات</th>
                        <th className="border-b px-2.5 py-2 font-bold">وضعیت</th>
                      </tr>
                    </thead>
                    <tbody>
                      {validated.map((r) => (
                        <tr key={r.row} className="border-b last:border-0">
                          <td className="px-2.5 py-1.5 tabular-nums text-muted-foreground">{faNum(r.row)}</td>
                          <td className="max-w-[180px] truncate px-2.5 py-1.5 font-bold">{r.name || "—"}</td>
                          <td className="max-w-[280px] truncate px-2.5 py-1.5 text-muted-foreground">
                            {rowSummary(r, isProducts)}
                          </td>
                          <td className="px-2.5 py-1.5">
                            {r.error ? (
                              <span title={r.error}>
                                <RowStatusBadge r={r} />
                              </span>
                            ) : (
                              <span title={r.dup ? r.dupReason : undefined}>
                                <RowStatusBadge r={r} />
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                      {validated.length === 0 && (
                        <tr>
                          <td colSpan={4} className="px-3 py-6 text-center text-muted-foreground">
                            هیچ ردیف داده‌ای در فایل یافت نشد.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
              {importable === 0 && validated.length > 0 && (
                <p className="text-xs font-bold text-danger-text">
                  هیچ ردیف قابل ثبتی وجود ندارد — ستون «{nameLabel}» را تعیین کنید یا در «مدیریت ردیف‌های تکراری» حالت دیگری را انتخاب کنید.
                </p>
              )}
            </div>
          )}
        </div>

        {/* دکمه‌های پایین */}
        <DialogFooter className="gap-2">
          {result ? (
            <>
              <Button variant="outline" onClick={resetAll} className="w-full sm:w-auto">
                <Upload className="ml-1.5 h-4 w-4" />
                ورود فایل دیگر
              </Button>
              <Button onClick={() => onOpenChange(false)} className="w-full sm:w-auto">
                بستن
              </Button>
            </>
          ) : step === 1 ? (
            <Button
              onClick={() => setStep(2)}
              disabled={!file || rows.length < 2 || parsing}
              className="w-full sm:w-auto"
            >
              مرحله بعد
              <ArrowLeft className="mr-1.5 h-4 w-4" />
            </Button>
          ) : step === 2 ? (
            <>
              <Button variant="outline" onClick={() => setStep(1)} className="w-full sm:w-auto">
                <ArrowRight className="ml-1.5 h-4 w-4" />
                بازگشت
              </Button>
              <Button onClick={() => setStep(3)} disabled={nameUnmapped} className="w-full sm:w-auto">
                مرحله بعد
                <ArrowLeft className="mr-1.5 h-4 w-4" />
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={() => setStep(2)} disabled={importing} className="w-full sm:w-auto">
                <ArrowRight className="ml-1.5 h-4 w-4" />
                بازگشت
              </Button>
              <Button onClick={runImport} disabled={importing || importable === 0} className="w-full sm:w-auto">
                {importing ? "در حال ثبت..." : `ثبت ${faNum(importable)} ردیف`}
                {!importing && <CheckCircle2 className="mr-1.5 h-4 w-4" />}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
