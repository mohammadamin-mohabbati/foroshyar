"use client";

/* فروش‌یار — گزارش‌ها
   فروش / سود / مالیات / مانده مشتریان / مانده تأمین‌کنندگان / ارزش انبار / تغییرات قیمت
   بازه زمانی شمسی با انتخاب سریع دوره — ناحیه گزارش با id="report-area" برای چاپ */

import { useMemo, useState } from "react";
import {
  ArrowDownRight,
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  CircleAlert,
  FileSpreadsheet,
  Info,
  Printer,
} from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/pro/store";
import {
  STOCK_STATUS_LABEL,
  customerStats,
  fmtMoney,
  invoiceProfit,
  invoiceTotals,
  paidTotal,
  priceStatsByProduct,
  purchaseRemaining,
  remainingOf,
  stockInfoOf,
  stockOf,
  supplierStats,
} from "@/lib/pro/helpers";
import type { DocTotals, StockStatus } from "@/lib/pro/helpers";
import { jalaliMonthLength, jalaliToDate, toJalali } from "@/lib/pro/jalali";
import { faDate, faDateLong, faNum, toFa } from "@/lib/persian";
import { APP_VERSION } from "@/lib/version";
import type { Invoice, Purchase, StockMovement } from "@/lib/pro/types";
import { PageHeader, EmptyState, JalaliDatePicker, MiniBars } from "./ui";
import { exportProExcel } from "@/lib/pro/excel";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

/* ---------------- انواع محلی ---------------- */

type ReportId = "sales" | "profit" | "tax" | "customers" | "suppliers" | "stock" | "price";
type PeriodId = "this-month" | "last-month" | "90d" | "all" | "custom";

const REPORT_TABS: { value: ReportId; label: string }[] = [
  { value: "sales", label: "فروش" },
  { value: "profit", label: "سود" },
  { value: "tax", label: "مالیات" },
  { value: "customers", label: "مانده مشتریان" },
  { value: "suppliers", label: "مانده تأمین‌کنندگان" },
  { value: "stock", label: "ارزش انبار" },
  { value: "price", label: "تغییرات قیمت" },
];

const REPORT_TITLE: Record<ReportId, string> = {
  sales: "گزارش فروش",
  profit: "گزارش سود",
  tax: "گزارش مالیات",
  customers: "مانده حساب مشتریان",
  suppliers: "مانده حساب تأمین‌کنندگان",
  stock: "ارزش‌گذاری انبار",
  price: "گزارش تغییرات قیمت",
};

const STOCK_TONE: Record<StockStatus, string> = {
  ok: "bg-success-soft text-success",
  low: "bg-warning-soft text-warning",
  out: "bg-danger-soft text-danger-text",
  high: "bg-muted text-muted-foreground",
  no: "bg-muted text-muted-foreground",
};

const DAY_MS = 86_400_000;

/* ---------------- ردیف‌های گزارش ---------------- */

interface SalesRow {
  inv: Invoice;
  t: DocTotals;
  paid: number;
  rem: number;
  profit: number;
}

interface SalesTotals {
  count: number;
  gross: number;
  discount: number;
  total: number;
  paid: number;
  rem: number;
  tax: number;
  profit: number;
}

interface ProfitRow {
  productId: string;
  name: string;
  qty: number;
  revenue: number;
  cost: number;
  profit: number;
  margin: number;
}

interface BalanceRow {
  id: string;
  name: string;
  phone: string;
  count: number;
  purchases: number;
  paid: number;
  outstanding: number;
  oldestDays: number | null;
  b0: number;
  b31: number;
  b61: number;
  b90: number;
}

interface StockRow {
  id: string;
  name: string;
  unit: string;
  stock: number;
  status: StockStatus;
  purchasePrice: number;
  purchaseValue: number;
  salePrice: number;
  saleValue: number;
}

/* ---------------- ابزارها ---------------- */

function startOfJalaliMonth(offsetMonths = 0): number {
  const j = toJalali(new Date());
  let y = j.jy;
  let m = j.jm + offsetMonths;
  while (m <= 0) {
    m += 12;
    y -= 1;
  }
  while (m > 12) {
    m -= 12;
    y += 1;
  }
  return jalaliToDate(y, m, 1).getTime();
}

function endOfDay(t: number): number {
  return new Date(t).setHours(23, 59, 59, 999);
}

function Tile({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: string;
  tone?: "default" | "success" | "warning" | "danger" | "brand";
}) {
  return (
    <div className="rounded-xl bg-muted/60 p-3">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p
        className={cn(
          "mt-1 text-sm font-extrabold tabular-nums",
          tone === "success" && "text-success",
          tone === "warning" && "text-warning",
          tone === "danger" && "text-danger-text",
          tone === "brand" && "text-brand"
        )}
      >
        {value}
      </p>
    </div>
  );
}

/* گردش انبار در تایپ استور ممکن است هنوز اعلام نشده باشد — انتخابگر ایمن با پارامتر unknown
   که هم با اعلام‌شدن و هم با اعلام‌نشدن فیلد stockMovements کامپایل می‌شود */
const EMPTY_MOVEMENTS: StockMovement[] = [];
const selectStockMovements = (s: unknown): StockMovement[] => {
  const mov = (s as { stockMovements?: StockMovement[] }).stockMovements;
  return Array.isArray(mov) ? mov : EMPTY_MOVEMENTS;
};

/* ---------------- صفحه گزارش‌ها ---------------- */

export function ReportsScreen() {
  const profile = useStore((s) => s.profile);
  const invoices = useStore((s) => s.invoices);
  const purchases = useStore((s) => s.purchases);
  const returns = useStore((s) => s.returns);
  const products = useStore((s) => s.products);
  const customers = useStore((s) => s.customers);
  const suppliers = useStore((s) => s.suppliers);
  const priceChanges = useStore((s) => s.priceChanges);
  const stockMovements = useStore(selectStockMovements);

  const currency = profile.currency;

  const [report, setReport] = useState<ReportId>("sales");
  const [period, setPeriod] = useState<PeriodId>("this-month");
  const [from, setFrom] = useState<number | null>(() => startOfJalaliMonth());
  const [to, setTo] = useState<number | null>(() => endOfDay(new Date().setHours(0, 0, 0, 0)));

  const now = useMemo(() => new Date(), []);
  const todayStart = useMemo(() => new Date(now).setHours(0, 0, 0, 0), [now]);

  const applyPeriod = (p: PeriodId) => {
    setPeriod(p);
    if (p === "this-month") {
      setFrom(startOfJalaliMonth());
      setTo(endOfDay(todayStart));
    } else if (p === "last-month") {
      const f = startOfJalaliMonth(-1);
      const j = toJalali(new Date(f));
      setFrom(f);
      setTo(endOfDay(jalaliToDate(j.jy, j.jm, jalaliMonthLength(j.jy, j.jm)).getTime()));
    } else if (p === "90d") {
      setFrom(todayStart - 89 * DAY_MS);
      setTo(endOfDay(todayStart));
    } else if (p === "all") {
      setFrom(null);
      setTo(null);
    }
  };

  /* بازه مؤثر — «تا» کل روز انتخابی را پوشش می‌دهد */
  const effFrom = from !== null ? new Date(from).setHours(0, 0, 0, 0) : 0;
  const effTo = to !== null ? endOfDay(to) : Number.MAX_SAFE_INTEGER;
  const rangeValid = from === null || to === null || from <= to;
  const isPeriodReport = report === "sales" || report === "profit" || report === "tax";

  const salesInRange = useMemo(
    () =>
      invoices.filter(
        (i) => i.type === "sale" && i.issueDate >= effFrom && i.issueDate <= effTo
      ),
    [invoices, effFrom, effTo]
  );

  /* ---------------- گزارش فروش ---------------- */

  const sales = useMemo(() => {
    const rows: SalesRow[] = [];
    const totals: SalesTotals = {
      count: 0,
      gross: 0,
      discount: 0,
      total: 0,
      paid: 0,
      rem: 0,
      tax: 0,
      profit: 0,
    };
    for (const inv of [...salesInRange].sort((a, b) => a.issueDate - b.issueDate)) {
      const t = invoiceTotals(inv);
      const paid = paidTotal(inv);
      const rem = remainingOf(inv);
      const profit = invoiceProfit(inv, products);
      rows.push({ inv, t, paid, rem, profit });
      totals.count += 1;
      totals.gross += t.itemsGross;
      totals.discount += t.itemsDiscount + t.invoiceDiscount;
      totals.total += t.total;
      totals.paid += paid;
      totals.rem += rem;
      totals.tax += t.tax;
      totals.profit += profit;
    }
    return { rows, totals };
  }, [salesInRange, products]);

  /* ستون‌های روزانه بازه — حداکثر ۶۰ نقطه */
  const salesBars = useMemo(() => {
    if (sales.rows.length === 0) return [];
    const perDay = new Map<number, number>();
    for (const r of sales.rows) {
      const k = new Date(r.inv.issueDate).setHours(0, 0, 0, 0);
      perDay.set(k, (perDay.get(k) ?? 0) + r.t.total);
    }
    const firstDocDay = Math.min(...perDay.keys());
    let start = from !== null ? new Date(from).setHours(0, 0, 0, 0) : firstDocDay;
    const end = to !== null ? new Date(to).setHours(0, 0, 0, 0) : todayStart;
    if (start > end) return [];
    let span = Math.round((end - start) / DAY_MS) + 1;
    if (span > 60) {
      start = end - 59 * DAY_MS;
      span = 60;
    }
    const multiMonth = span > 31;
    const pts: { label: string; value: number }[] = [];
    for (let i = 0; i < span; i++) {
      const t = start + i * DAY_MS;
      const j = toJalali(new Date(t));
      pts.push({
        label: multiMonth ? `${faNum(j.jd)}/${faNum(j.jm)}` : faNum(j.jd),
        value: perDay.get(t) ?? 0,
      });
    }
    return pts;
  }, [sales, from, to, todayStart]);

  /* ---------------- گزارش سود ---------------- */

  const returnsTotal = useMemo(
    () =>
      returns
        .filter((r) => r.createdAt >= effFrom && r.createdAt <= effTo)
        .reduce((s, r) => s + r.total, 0),
    [returns, effFrom, effTo]
  );

  const profit = useMemo(() => {
    const map = new Map<string, { name: string; qty: number; revenue: number }>();
    for (const inv of salesInRange) {
      for (const item of inv.items) {
        if (!item.productId) continue;
        const row = map.get(item.productId) ?? { name: item.name, qty: 0, revenue: 0 };
        row.qty += item.qty;
        row.revenue += item.total;
        map.set(item.productId, row);
      }
    }
    const rows: ProfitRow[] = [...map.entries()]
      .map(([productId, r]) => {
        const p = products.find((x) => x.id === productId);
        const cost = Math.round((p?.purchasePrice ?? 0) * r.qty);
        const p0 = r.revenue - cost;
        return {
          productId,
          name: r.name,
          qty: r.qty,
          revenue: r.revenue,
          cost,
          profit: p0,
          margin: r.revenue > 0 ? Math.round((p0 / r.revenue) * 100) : 0,
        };
      })
      .sort((a, b) => b.profit - a.profit);
    let revenue = 0;
    let cost = 0;
    let total = 0;
    let qty = 0;
    for (const r of rows) {
      revenue += r.revenue;
      cost += r.cost;
      total += r.profit;
      qty += r.qty;
    }
    return {
      rows,
      totals: {
        qty,
        revenue,
        cost,
        profit: total,
        margin: revenue > 0 ? Math.round((total / revenue) * 100) : 0,
      },
    };
  }, [salesInRange, products]);

  const netProfit = profit.totals.profit - returnsTotal;

  /* ---------------- گزارش مالیات ---------------- */

  const tax = useMemo(() => {
    const rows = salesInRange.filter((i) => i.taxEnabled).sort((a, b) => a.issueDate - b.issueDate);
    let taxable = 0;
    let taxSum = 0;
    for (const inv of rows) {
      const t = invoiceTotals(inv);
      taxable += t.taxable;
      taxSum += t.tax;
    }
    return { rows, taxable, taxSum };
  }, [salesInRange]);

  /* ---------------- مانده مشتریان (به‌هنگام) ---------------- */

  const cstats = useMemo(
    () => customerStats(customers, invoices, returns, profile),
    [customers, invoices, returns, profile]
  );

  const customerRows = useMemo(() => {
    const byCust = new Map<string, Invoice[]>();
    for (const inv of invoices) {
      if (inv.type !== "sale" || !inv.customerId) continue;
      const arr = byCust.get(inv.customerId) ?? [];
      arr.push(inv);
      byCust.set(inv.customerId, arr);
    }
    const rows: BalanceRow[] = [];
    for (const st of cstats.values()) {
      if (st.invoiceCount === 0 && st.outstanding <= 0) continue;
      let b0 = 0;
      let b31 = 0;
      let b61 = 0;
      let b90 = 0;
      let oldest: number | null = null;
      for (const inv of byCust.get(st.customer.id) ?? []) {
        const rem = remainingOf(inv);
        if (rem <= 0) continue;
        const age = Math.floor((todayStart - inv.issueDate) / DAY_MS);
        if (age <= 30) b0 += rem;
        else if (age <= 60) b31 += rem;
        else if (age <= 90) b61 += rem;
        else b90 += rem;
        if (oldest === null || inv.issueDate < oldest) oldest = inv.issueDate;
      }
      rows.push({
        id: st.customer.id,
        name: st.customer.name,
        phone: st.customer.phone.trim(),
        count: st.invoiceCount,
        purchases: st.totalPurchases,
        paid: st.paid,
        outstanding: st.outstanding,
        oldestDays:
          oldest !== null ? Math.max(0, Math.floor((todayStart - oldest) / DAY_MS)) : null,
        b0,
        b31,
        b61,
        b90,
      });
    }
    rows.sort((a, b) => b.outstanding - a.outstanding || b.purchases - a.purchases);
    const totals = {
      count: 0,
      purchases: 0,
      paid: 0,
      outstanding: 0,
      b0: 0,
      b31: 0,
      b61: 0,
      b90: 0,
      debtors: 0,
    };
    for (const r of rows) {
      totals.count += r.count;
      totals.purchases += r.purchases;
      totals.paid += r.paid;
      totals.outstanding += r.outstanding;
      totals.b0 += r.b0;
      totals.b31 += r.b31;
      totals.b61 += r.b61;
      totals.b90 += r.b90;
      if (r.outstanding > 0) totals.debtors += 1;
    }
    return { rows, totals };
  }, [cstats, invoices, todayStart]);

  /* ---------------- مانده تأمین‌کنندگان (به‌هنگام) ---------------- */

  const sstats = useMemo(() => supplierStats(suppliers, purchases), [suppliers, purchases]);

  const supplierRows = useMemo(() => {
    const bySup = new Map<string, Purchase[]>();
    for (const p of purchases) {
      if (!p.supplierId) continue;
      const arr = bySup.get(p.supplierId) ?? [];
      arr.push(p);
      bySup.set(p.supplierId, arr);
    }
    const rows: BalanceRow[] = [];
    for (const st of sstats.values()) {
      if (st.purchaseCount === 0 && st.payable <= 0) continue;
      let oldest: number | null = null;
      for (const p of bySup.get(st.supplier.id) ?? []) {
        if (purchaseRemaining(p) <= 0) continue;
        if (oldest === null || p.issueDate < oldest) oldest = p.issueDate;
      }
      rows.push({
        id: st.supplier.id,
        name: st.supplier.name,
        phone: st.supplier.phone.trim(),
        count: st.purchaseCount,
        purchases: st.totalPurchases,
        paid: st.paid,
        outstanding: st.payable,
        oldestDays:
          oldest !== null ? Math.max(0, Math.floor((todayStart - oldest) / DAY_MS)) : null,
        b0: 0,
        b31: 0,
        b61: 0,
        b90: 0,
      });
    }
    rows.sort((a, b) => b.outstanding - a.outstanding || b.purchases - a.purchases);
    const totals = { count: 0, purchases: 0, paid: 0, outstanding: 0 };
    for (const r of rows) {
      totals.count += r.count;
      totals.purchases += r.purchases;
      totals.paid += r.paid;
      totals.outstanding += r.outstanding;
    }
    return { rows, totals };
  }, [sstats, purchases, todayStart]);

  /* ---------------- ارزش انبار (به‌هنگام) ---------------- */

  const stock = useMemo(() => {
    const rows: StockRow[] = [];
    let purchaseValue = 0;
    let saleValue = 0;
    for (const p of products) {
      if (p.type !== "goods") continue;
      const s = stockOf(p.id, null, stockMovements);
      const info = stockInfoOf(p, s);
      const pos = Math.max(0, s);
      const pv = pos * p.purchasePrice;
      const sv = pos * p.salePrice;
      purchaseValue += pv;
      saleValue += sv;
      rows.push({
        id: p.id,
        name: p.name,
        unit: p.unit,
        stock: s,
        status: info.status,
        purchasePrice: p.purchasePrice,
        purchaseValue: pv,
        salePrice: p.salePrice,
        saleValue: sv,
      });
    }
    rows.sort((a, b) => b.purchaseValue - a.purchaseValue);
    return { rows, purchaseValue, saleValue };
  }, [products, stockMovements]);

  /* ---------------- تغییرات قیمت ---------------- */

  const priceStats = useMemo(() => priceStatsByProduct(priceChanges), [priceChanges]);
  const recentChanges = useMemo(
    () => [...priceChanges].sort((a, b) => b.createdAt - a.createdAt).slice(0, 10),
    [priceChanges]
  );

  const handleExcel = () => {
    toast.info("در حال آماده‌سازی فایل اکسل...");
    void exportProExcel();
  };

  /* چاپ گزارش — همان جدول‌های روی صفحه به‌صورت برگه A4 با سربرگ و پانوشت
     محتوا به نگه‌دارنده چاپ (fy-print-mount) منتقل می‌شود تا فقط برگه روی کاغذ بیاید */
  const handlePrint = () => {
    const src = document.getElementById("report-area");
    let mount = document.getElementById("fy-print-mount");
    if (!src) {
      window.print();
      return;
    }
    /* اگر تا حالا برگه‌ای چاپ نشده، نگه‌دارنده چاپ را می‌سازیم */
    if (!mount) {
      mount = document.createElement("div");
      mount.id = "fy-print-mount";
      document.body.appendChild(mount);
    }
    const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const p = useStore.getState().profile;
    const shop = p.businessName.trim() || p.name.trim() || "فروش‌یار";
    const head =
      '<div style="display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #000;padding-bottom:10px;margin-bottom:14px;">' +
      '<div><div style="font-size:19px;font-weight:800;">' + esc(shop) + "</div>" +
      '<div style="font-size:11px;margin-top:2px;">فروش‌یار — ' + esc(REPORT_TITLE[report]) + "</div></div>" +
      '<div style="font-size:11px;text-align:left;line-height:1.7;">' + esc(periodLabel) + "<br/>" +
      esc(faDateLong(Date.now())) + "</div></div>";
    const foot =
      '<div style="border-top:1px solid #999;margin-top:18px;padding-top:8px;font-size:10px;display:flex;justify-content:space-between;">' +
      "<span>تهیه‌شده توسط فروش‌یار — نسخه " + toFa(APP_VERSION) + "</span>" +
      "<span>سامانه مدیریت فروش و انبارداری</span></div>";
    mount.innerHTML = "";
    const sheet = document.createElement("div");
    sheet.className = "fy-print-sheet fy-report-print";
    sheet.setAttribute("dir", "rtl");
    sheet.innerHTML = `${head}<div>${src.innerHTML}</div>${foot}`;
    mount.appendChild(sheet);
    /* بعد از چاپ، محتوای موقت پاک می‌شود تا با چاپ فاکتور تداخل نکند */
    const cleanup = () => {
      mount.innerHTML = "";
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup);
    setTimeout(cleanup, 6000);
    window.print();
  };

  const periodLabel = isPeriodReport
    ? `دوره: ${from !== null ? faDate(from) : "ابتدا"} تا ${to !== null ? faDate(to) : "امروز"}`
    : `وضعیت به تاریخ ${faDate(now.getTime())}`;

  return (
    <div className="space-y-4">
      <PageHeader
        title="گزارش‌ها"
        subtitle="تحلیل فروش، سود، مالیات و وضعیت حساب‌ها"
        icon={BarChart3}
        actions={
          <>
            <Select value={period} onValueChange={(v) => applyPeriod(v as PeriodId)}>
              <SelectTrigger className="w-[150px]" aria-label="انتخاب سریع دوره">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="this-month">این ماه</SelectItem>
                <SelectItem value="last-month">ماه گذشته</SelectItem>
                <SelectItem value="90d">۹۰ روز اخیر</SelectItem>
                <SelectItem value="all">همه</SelectItem>
                <SelectItem value="custom">دلخواه</SelectItem>
              </SelectContent>
            </Select>
            <JalaliDatePicker
              value={from}
              onChange={(v) => {
                setFrom(v);
                setPeriod("custom");
              }}
              placeholder="ابتدا"
              className="w-[130px]"
              aria-label="از تاریخ"
            />
            <JalaliDatePicker
              value={to}
              onChange={(v) => {
                setTo(v);
                setPeriod("custom");
              }}
              placeholder="امروز"
              className="w-[130px]"
              aria-label="تا تاریخ"
            />
            <Button variant="outline" className="gap-2" onClick={handlePrint} aria-label="چاپ گزارش">
              <Printer className="h-4 w-4" />
              چاپ
            </Button>
            <Button className="gap-2" onClick={handleExcel} aria-label="خروجی اکسل">
              <FileSpreadsheet className="h-4 w-4" />
              خروجی اکسل
            </Button>
          </>
        }
      />

      <Tabs value={report} onValueChange={(v) => setReport(v as ReportId)}>
        <TabsList className="h-auto flex-wrap justify-start gap-1">
          {REPORT_TABS.map((t) => (
            <TabsTrigger key={t.value} value={t.value} className="text-xs">
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {/* ناحیه گزارش — همین بخش در چاپ برگه می‌شود */}
      <div id="report-area" className="rounded-2xl border bg-card p-4 md:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b pb-3">
          <h2 className="text-base font-extrabold">{REPORT_TITLE[report]}</h2>
          <span className="text-xs tabular-nums text-muted-foreground">{periodLabel}</span>
        </div>

        {isPeriodReport && !rangeValid && (
          <div
            role="alert"
            className="mb-4 flex items-center gap-2 rounded-xl bg-warning-soft p-3 text-xs font-bold text-warning"
          >
            <CircleAlert className="h-4 w-4 shrink-0" />
            بازه تاریخ نامعتبر است — تاریخ «از» پس از تاریخ «تا» است.
          </div>
        )}

        {report === "sales" && rangeValid && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
              <Tile label="جمع فروش" value={fmtMoney(sales.totals.total, currency)} />
              <Tile label="تعداد فاکتور" value={faNum(sales.totals.count)} />
              <Tile label="پرداخت‌شده" value={fmtMoney(sales.totals.paid, currency)} tone="success" />
              <Tile label="مانده" value={fmtMoney(sales.totals.rem, currency)} tone="warning" />
              <Tile label="مالیات" value={fmtMoney(sales.totals.tax, currency)} />
            </div>

            {salesBars.length >= 2 && (
              <div>
                <h3 className="mb-2 text-sm font-extrabold">فروش روزانه بازه انتخابی</h3>
                <MiniBars data={salesBars} height={110} formatValue={(v) => fmtMoney(v, currency)} />
              </div>
            )}

            {sales.rows.length === 0 ? (
              <EmptyState
                title="در این دوره سندی ثبت نشده"
                desc="بازه زمانی دیگری را انتخاب کنید یا فاکتور فروش جدید ثبت کنید."
              />
            ) : (
              <div>
                <h3 className="mb-2 text-sm font-extrabold">ریز فاکتورهای فروش</h3>
                <Table className="min-w-[860px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-right">شماره</TableHead>
                      <TableHead className="text-right">تاریخ</TableHead>
                      <TableHead className="text-right">مشتری</TableHead>
                      <TableHead>جمع اقلام</TableHead>
                      <TableHead>تخفیف</TableHead>
                      <TableHead>مبلغ نهایی</TableHead>
                      <TableHead>پرداخت‌شده</TableHead>
                      <TableHead>مانده</TableHead>
                      <TableHead>سود</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sales.rows.map((r) => (
                      <TableRow key={r.inv.id}>
                        <TableCell className="font-bold tabular-nums">
                          {faNum(Number(r.inv.number) || 0)}
                        </TableCell>
                        <TableCell className="tabular-nums text-muted-foreground">
                          {faDate(r.inv.issueDate)}
                        </TableCell>
                        <TableCell className="max-w-[180px] truncate">
                          {r.inv.customerName.trim() || "مشتری عمومی"}
                        </TableCell>
                        <TableCell className="tabular-nums">{fmtMoney(r.t.itemsGross, currency)}</TableCell>
                        <TableCell className="tabular-nums">
                          {fmtMoney(r.t.itemsDiscount + r.t.invoiceDiscount, currency)}
                        </TableCell>
                        <TableCell className="font-bold tabular-nums">{fmtMoney(r.t.total, currency)}</TableCell>
                        <TableCell className="tabular-nums text-success">{fmtMoney(r.paid, currency)}</TableCell>
                        <TableCell
                          className={cn(
                            "tabular-nums",
                            r.rem > 0 ? "font-bold text-danger-text" : "text-muted-foreground"
                          )}
                        >
                          {fmtMoney(r.rem, currency)}
                        </TableCell>
                        <TableCell className="tabular-nums">{fmtMoney(r.profit, currency)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                  <TableFooter>
                    <TableRow className="bg-muted/50 hover:bg-muted/50">
                      <TableCell colSpan={3} className="font-extrabold">
                        جمع کل ({faNum(sales.totals.count)} فاکتور)
                      </TableCell>
                      <TableCell className="font-extrabold tabular-nums">
                        {fmtMoney(sales.totals.gross, currency)}
                      </TableCell>
                      <TableCell className="font-extrabold tabular-nums">
                        {fmtMoney(sales.totals.discount, currency)}
                      </TableCell>
                      <TableCell className="font-extrabold tabular-nums">
                        {fmtMoney(sales.totals.total, currency)}
                      </TableCell>
                      <TableCell className="font-extrabold tabular-nums">
                        {fmtMoney(sales.totals.paid, currency)}
                      </TableCell>
                      <TableCell className="font-extrabold tabular-nums">
                        {fmtMoney(sales.totals.rem, currency)}
                      </TableCell>
                      <TableCell className="font-extrabold tabular-nums">
                        {fmtMoney(sales.totals.profit, currency)}
                      </TableCell>
                    </TableRow>
                  </TableFooter>
                </Table>
              </div>
            )}
          </div>
        )}

        {report === "profit" && rangeValid && (
          <div className="space-y-5">
            <div className="flex items-start gap-2 rounded-xl bg-tint p-3 text-xs leading-relaxed text-brand">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                محاسبه بر اساس قیمت خرید فعلی کالاها — سود = (قیمت فروش − قیمت خرید) × تعداد، پس از
                کسر مرجوعی‌های دوره.
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
              <Tile label="فروش کل اقلام" value={fmtMoney(profit.totals.revenue, currency)} />
              <Tile label="بهای خرید" value={fmtMoney(profit.totals.cost, currency)} />
              <Tile label="سود ناویژه" value={fmtMoney(profit.totals.profit, currency)} tone="success" />
              <Tile label="حاشیه سود میانگین" value={`${faNum(profit.totals.margin)}٪`} />
              <Tile label="مرجوعی‌های دوره" value={fmtMoney(returnsTotal, currency)} tone="danger" />
            </div>

            {profit.rows.length === 0 ? (
              <EmptyState
                title="در این دوره سندی ثبت نشده"
                desc="برای محاسبه سود، ابتدا فاکتور فروش این دوره را ثبت کنید."
              />
            ) : (
              <div>
                <h3 className="mb-2 text-sm font-extrabold">سود به تفکیک کالا</h3>
                <Table className="min-w-[640px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-right">کالا</TableHead>
                      <TableHead className="text-center">تعداد فروش</TableHead>
                      <TableHead>فروش</TableHead>
                      <TableHead>بهای خرید</TableHead>
                      <TableHead>سود</TableHead>
                      <TableHead className="text-center">حاشیه</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {profit.rows.map((r) => (
                      <TableRow key={r.productId}>
                        <TableCell className="max-w-[220px] truncate font-bold">{r.name}</TableCell>
                        <TableCell className="text-center tabular-nums">{faNum(r.qty)}</TableCell>
                        <TableCell className="tabular-nums">{fmtMoney(r.revenue, currency)}</TableCell>
                        <TableCell className="tabular-nums">{fmtMoney(r.cost, currency)}</TableCell>
                        <TableCell
                          className={cn(
                            "font-bold tabular-nums",
                            r.profit >= 0 ? "text-success" : "text-danger-text"
                          )}
                        >
                          {fmtMoney(r.profit, currency)}
                        </TableCell>
                        <TableCell className="text-center tabular-nums">{faNum(r.margin)}٪</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                  <TableFooter>
                    <TableRow className="bg-muted/50 hover:bg-muted/50">
                      <TableCell className="font-extrabold">جمع کل</TableCell>
                      <TableCell className="text-center font-extrabold tabular-nums">
                        {faNum(profit.totals.qty)}
                      </TableCell>
                      <TableCell className="font-extrabold tabular-nums">
                        {fmtMoney(profit.totals.revenue, currency)}
                      </TableCell>
                      <TableCell className="font-extrabold tabular-nums">
                        {fmtMoney(profit.totals.cost, currency)}
                      </TableCell>
                      <TableCell className="font-extrabold tabular-nums">
                        {fmtMoney(profit.totals.profit, currency)}
                      </TableCell>
                      <TableCell className="text-center font-extrabold tabular-nums">
                        {faNum(profit.totals.margin)}٪
                      </TableCell>
                    </TableRow>
                  </TableFooter>
                </Table>
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between rounded-xl bg-danger-soft px-4 py-2.5">
                <span className="text-xs font-bold text-danger-text">جمع مرجوعی‌های دوره</span>
                <span className="text-sm font-extrabold tabular-nums text-danger-text">
                  − {fmtMoney(returnsTotal, currency)}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-success-soft px-4 py-3">
                <span className="text-sm font-extrabold text-success">سود خالص تقریبی</span>
                <span className="text-lg font-extrabold tabular-nums text-success">
                  {fmtMoney(netProfit, currency)}
                </span>
              </div>
            </div>
          </div>
        )}

        {report === "tax" && rangeValid && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Tile label="جمع مبنای مشمول" value={fmtMoney(tax.taxable, currency)} />
              <Tile label="جمع مالیات" value={fmtMoney(tax.taxSum, currency)} tone="brand" />
              <Tile label="تعداد اسناد دارای مالیات" value={faNum(tax.rows.length)} />
            </div>

            {tax.rows.length === 0 ? (
              <EmptyState
                title="در این دوره سندی ثبت نشده"
                desc="فاکتور فروشِ دارای مالیات در این بازه یافت نشد — مالیات را هنگام صدور فاکتور فعال کنید."
              />
            ) : (
              <div>
                <h3 className="mb-2 text-sm font-extrabold">ریز مالیات فروش</h3>
                <Table className="min-w-[640px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-right">شماره</TableHead>
                      <TableHead className="text-right">تاریخ</TableHead>
                      <TableHead className="text-right">مشتری</TableHead>
                      <TableHead>مبنای مالیات</TableHead>
                      <TableHead className="text-center">نرخ</TableHead>
                      <TableHead>مالیات</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {tax.rows.map((inv) => (
                      <TableRow key={inv.id}>
                        <TableCell className="font-bold tabular-nums">
                          {faNum(Number(inv.number) || 0)}
                        </TableCell>
                        <TableCell className="tabular-nums text-muted-foreground">
                          {faDate(inv.issueDate)}
                        </TableCell>
                        <TableCell className="max-w-[200px] truncate">
                          {inv.customerName.trim() || "مشتری عمومی"}
                        </TableCell>
                        <TableCell className="tabular-nums">
                          {fmtMoney(invoiceTotals(inv).taxable, currency)}
                        </TableCell>
                        <TableCell className="text-center tabular-nums">{faNum(inv.taxRate)}٪</TableCell>
                        <TableCell className="font-bold tabular-nums">
                          {fmtMoney(invoiceTotals(inv).tax, currency)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                  <TableFooter>
                    <TableRow className="bg-muted/50 hover:bg-muted/50">
                      <TableCell colSpan={3} className="font-extrabold">
                        جمع کل ({faNum(tax.rows.length)} سند)
                      </TableCell>
                      <TableCell className="font-extrabold tabular-nums">
                        {fmtMoney(tax.taxable, currency)}
                      </TableCell>
                      <TableCell className="text-center font-extrabold">—</TableCell>
                      <TableCell className="font-extrabold tabular-nums">
                        {fmtMoney(tax.taxSum, currency)}
                      </TableCell>
                    </TableRow>
                  </TableFooter>
                </Table>
              </div>
            )}
          </div>
        )}

        {report === "customers" && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Tile
                label="جمع مانده مطالبات"
                value={fmtMoney(customerRows.totals.outstanding, currency)}
                tone="danger"
              />
              <Tile label="مشتریان بدهکار" value={faNum(customerRows.totals.debtors)} tone="warning" />
              <Tile label="مشتریان دارای فاکتور" value={faNum(customerRows.rows.length)} />
            </div>

            {customerRows.rows.length === 0 ? (
              <EmptyState
                title="در این دوره سندی ثبت نشده"
                desc="پس از ثبت فاکتور فروش برای مشتریان، مانده حساب‌ها اینجا نمایش داده می‌شود."
              />
            ) : (
              <Table className="min-w-[960px]">
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-right">مشتری</TableHead>
                    <TableHead className="text-right">تلفن</TableHead>
                    <TableHead className="text-center">فاکتور</TableHead>
                    <TableHead>جمع خرید</TableHead>
                    <TableHead>پرداخت‌شده</TableHead>
                    <TableHead>مانده</TableHead>
                    <TableHead className="text-center">قدیمی‌ترین بدهی</TableHead>
                    <TableHead>۰ تا ۳۰</TableHead>
                    <TableHead>۳۱ تا ۶۰</TableHead>
                    <TableHead>۶۱ تا ۹۰</TableHead>
                    <TableHead>بیش از ۹۰</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {customerRows.rows.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="max-w-[170px] truncate font-bold">{r.name}</TableCell>
                      <TableCell className="tabular-nums text-muted-foreground">
                        {r.phone || "—"}
                      </TableCell>
                      <TableCell className="text-center tabular-nums">{faNum(r.count)}</TableCell>
                      <TableCell className="tabular-nums">{fmtMoney(r.purchases, currency)}</TableCell>
                      <TableCell className="tabular-nums text-success">{fmtMoney(r.paid, currency)}</TableCell>
                      <TableCell
                        className={cn(
                          "tabular-nums",
                          r.outstanding > 0 ? "font-bold text-danger-text" : "text-muted-foreground"
                        )}
                      >
                        {fmtMoney(r.outstanding, currency)}
                      </TableCell>
                      <TableCell className="text-center tabular-nums">
                        {r.oldestDays !== null ? `${faNum(r.oldestDays)} روز` : "—"}
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {r.b0 > 0 ? fmtMoney(r.b0, currency) : "—"}
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {r.b31 > 0 ? fmtMoney(r.b31, currency) : "—"}
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {r.b61 > 0 ? fmtMoney(r.b61, currency) : "—"}
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {r.b90 > 0 ? fmtMoney(r.b90, currency) : "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <TableFooter>
                  <TableRow className="bg-muted/50 hover:bg-muted/50">
                    <TableCell className="font-extrabold">جمع کل</TableCell>
                    <TableCell>—</TableCell>
                    <TableCell className="text-center font-extrabold tabular-nums">
                      {faNum(customerRows.totals.count)}
                    </TableCell>
                    <TableCell className="font-extrabold tabular-nums">
                      {fmtMoney(customerRows.totals.purchases, currency)}
                    </TableCell>
                    <TableCell className="font-extrabold tabular-nums">
                      {fmtMoney(customerRows.totals.paid, currency)}
                    </TableCell>
                    <TableCell className="font-extrabold tabular-nums text-danger-text">
                      {fmtMoney(customerRows.totals.outstanding, currency)}
                    </TableCell>
                    <TableCell>—</TableCell>
                    <TableCell className="font-extrabold tabular-nums">
                      {fmtMoney(customerRows.totals.b0, currency)}
                    </TableCell>
                    <TableCell className="font-extrabold tabular-nums">
                      {fmtMoney(customerRows.totals.b31, currency)}
                    </TableCell>
                    <TableCell className="font-extrabold tabular-nums">
                      {fmtMoney(customerRows.totals.b61, currency)}
                    </TableCell>
                    <TableCell className="font-extrabold tabular-nums">
                      {fmtMoney(customerRows.totals.b90, currency)}
                    </TableCell>
                  </TableRow>
                </TableFooter>
              </Table>
            )}
          </div>
        )}

        {report === "suppliers" && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Tile
                label="جمع بدهی تأمین‌کنندگان"
                value={fmtMoney(supplierRows.totals.outstanding, currency)}
                tone="danger"
              />
              <Tile label="جمع پرداخت‌شده" value={fmtMoney(supplierRows.totals.paid, currency)} tone="success" />
              <Tile label="تأمین‌کنندگان دارای خرید" value={faNum(supplierRows.rows.length)} />
            </div>

            {supplierRows.rows.length === 0 ? (
              <EmptyState
                title="در این دوره سندی ثبت نشده"
                desc="پس از ثبت فاکتور خرید، مانده بدهی تأمین‌کنندگان اینجا نمایش داده می‌شود."
              />
            ) : (
              <Table className="min-w-[640px]">
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-right">تأمین‌کننده</TableHead>
                    <TableHead className="text-center">تعداد خرید</TableHead>
                    <TableHead>جمع خرید</TableHead>
                    <TableHead>پرداخت‌شده</TableHead>
                    <TableHead>مانده بدهی</TableHead>
                    <TableHead className="text-center">قدیمی‌ترین بدهی</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {supplierRows.rows.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="max-w-[200px] truncate font-bold">{r.name}</TableCell>
                      <TableCell className="text-center tabular-nums">{faNum(r.count)}</TableCell>
                      <TableCell className="tabular-nums">{fmtMoney(r.purchases, currency)}</TableCell>
                      <TableCell className="tabular-nums text-success">{fmtMoney(r.paid, currency)}</TableCell>
                      <TableCell
                        className={cn(
                          "tabular-nums",
                          r.outstanding > 0 ? "font-bold text-danger-text" : "text-muted-foreground"
                        )}
                      >
                        {fmtMoney(r.outstanding, currency)}
                      </TableCell>
                      <TableCell className="text-center tabular-nums">
                        {r.oldestDays !== null ? `${faNum(r.oldestDays)} روز` : "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <TableFooter>
                  <TableRow className="bg-muted/50 hover:bg-muted/50">
                    <TableCell className="font-extrabold">جمع کل</TableCell>
                    <TableCell className="text-center font-extrabold tabular-nums">
                      {faNum(supplierRows.totals.count)}
                    </TableCell>
                    <TableCell className="font-extrabold tabular-nums">
                      {fmtMoney(supplierRows.totals.purchases, currency)}
                    </TableCell>
                    <TableCell className="font-extrabold tabular-nums">
                      {fmtMoney(supplierRows.totals.paid, currency)}
                    </TableCell>
                    <TableCell className="font-extrabold tabular-nums text-danger-text">
                      {fmtMoney(supplierRows.totals.outstanding, currency)}
                    </TableCell>
                    <TableCell>—</TableCell>
                  </TableRow>
                </TableFooter>
              </Table>
            )}
          </div>
        )}

        {report === "stock" && (
          <div className="space-y-5">
            <div className="flex items-start gap-2 rounded-xl bg-muted p-3 text-xs leading-relaxed text-muted-foreground">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              <span>ارزش‌گذاری انبار به بهای خرید فعلی کالاها انجام می‌شود؛ اقلام خدماتی در محاسبه لحاظ نمی‌شوند.</span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Tile label="ارزش انبار به بهای خرید" value={fmtMoney(stock.purchaseValue, currency)} tone="brand" />
              <Tile label="ارزش انبار به قیمت فروش" value={fmtMoney(stock.saleValue, currency)} tone="success" />
              <Tile label="تعداد اقلام انباری" value={faNum(stock.rows.length)} />
            </div>

            {stock.rows.length === 0 ? (
              <EmptyState
                title="در این دوره سندی ثبت نشده"
                desc="هنوز کالایی در انبار ثبت نشده است — از بخش «کالاها و خدمات» کالا اضافه کنید."
              />
            ) : (
              <Table className="min-w-[760px]">
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-right">کالا</TableHead>
                    <TableHead className="text-center">واحد</TableHead>
                    <TableHead className="text-center">موجودی</TableHead>
                    <TableHead className="text-center">وضعیت</TableHead>
                    <TableHead>قیمت خرید</TableHead>
                    <TableHead>ارزش خرید</TableHead>
                    <TableHead>قیمت فروش</TableHead>
                    <TableHead>ارزش فروش</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {stock.rows.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="max-w-[200px] truncate font-bold">{r.name}</TableCell>
                      <TableCell className="text-center text-muted-foreground">{r.unit}</TableCell>
                      <TableCell
                        className={cn(
                          "text-center font-bold tabular-nums",
                          r.stock <= 0 && "text-danger-text"
                        )}
                      >
                        {faNum(r.stock)}
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge variant="secondary" className={cn("border-transparent font-bold", STOCK_TONE[r.status])}>
                          {STOCK_STATUS_LABEL[r.status]}
                        </Badge>
                      </TableCell>
                      <TableCell className="tabular-nums">{fmtMoney(r.purchasePrice, currency)}</TableCell>
                      <TableCell className="font-bold tabular-nums">{fmtMoney(r.purchaseValue, currency)}</TableCell>
                      <TableCell className="tabular-nums">{fmtMoney(r.salePrice, currency)}</TableCell>
                      <TableCell className="tabular-nums">{fmtMoney(r.saleValue, currency)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <TableFooter>
                  <TableRow className="bg-muted/50 hover:bg-muted/50">
                    <TableCell colSpan={5} className="font-extrabold">
                      جمع کل ({faNum(stock.rows.length)} قلم کالا)
                    </TableCell>
                    <TableCell className="font-extrabold tabular-nums text-brand">
                      {fmtMoney(stock.purchaseValue, currency)}
                    </TableCell>
                    <TableCell>—</TableCell>
                    <TableCell className="font-extrabold tabular-nums">
                      {fmtMoney(stock.saleValue, currency)}
                    </TableCell>
                  </TableRow>
                </TableFooter>
              </Table>
            )}
          </div>
        )}

        {report === "price" && (
          <div className="space-y-5">
            {priceStats.length === 0 ? (
              <EmptyState
                title="در این دوره سندی ثبت نشده"
                desc="با تغییر قیمت خرید یا فروش کالاها، سابقه تغییرات اینجا ثبت می‌شود."
              />
            ) : (
              <>
                <div>
                  <h3 className="mb-2 text-sm font-extrabold">خلاصه به تفکیک کالا</h3>
                  <Table className="min-w-[640px]">
                    <TableHeader>
                      <TableRow>
                        <TableHead className="text-right">کالا</TableHead>
                        <TableHead className="text-center">تعداد تغییر</TableHead>
                        <TableHead>اولین قیمت</TableHead>
                        <TableHead>قیمت فعلی</TableHead>
                        <TableHead className="text-center">تغییر کل</TableHead>
                        <TableHead>کمترین</TableHead>
                        <TableHead>بیشترین</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {priceStats.map((st) => (
                        <TableRow key={st.productId}>
                          <TableCell className="max-w-[200px] truncate font-bold">{st.name}</TableCell>
                          <TableCell className="text-center tabular-nums">{faNum(st.changes)}</TableCell>
                          <TableCell className="tabular-nums">{fmtMoney(st.first, currency)}</TableCell>
                          <TableCell className="font-bold tabular-nums">{fmtMoney(st.last, currency)}</TableCell>
                          <TableCell className="text-center">
                            <span
                              className={cn(
                                "inline-flex items-center gap-0.5 font-bold tabular-nums",
                                st.percent > 0 ? "text-danger-text" : st.percent < 0 ? "text-success" : "text-muted-foreground"
                              )}
                            >
                              {st.percent > 0 ? (
                                <ArrowUpRight className="h-3.5 w-3.5" />
                              ) : st.percent < 0 ? (
                                <ArrowDownRight className="h-3.5 w-3.5" />
                              ) : null}
                              {faNum(Math.abs(st.percent))}٪
                            </span>
                          </TableCell>
                          <TableCell className="tabular-nums">{fmtMoney(st.min, currency)}</TableCell>
                          <TableCell className="tabular-nums">{fmtMoney(st.max, currency)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                {recentChanges.length > 0 && (
                  <div>
                    <h3 className="mb-2 text-sm font-extrabold">آخرین تغییرات ثبت‌شده</h3>
                    <ul className="rounded-xl border px-4">
                      {recentChanges.map((c) => (
                        <li
                          key={c.id}
                          className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5 text-xs"
                        >
                          <span className="font-bold">{c.productName}</span>
                          <span className="flex items-center gap-2 tabular-nums">
                            <span className="text-muted-foreground">{faNum(c.oldPrice)}</span>
                            <ArrowLeft className="h-3 w-3 text-muted-foreground" aria-hidden />
                            <span className="font-extrabold">{faNum(c.newPrice)}</span>
                          </span>
                          <Badge
                            variant="secondary"
                            className={cn(
                              "border-transparent font-bold",
                              c.kind === "sale" ? "bg-tint text-brand" : "bg-warning-soft text-warning"
                            )}
                          >
                            {c.kind === "sale" ? "قیمت فروش" : "قیمت خرید"}
                          </Badge>
                          <span className="tabular-nums text-muted-foreground">{faDate(c.createdAt)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
