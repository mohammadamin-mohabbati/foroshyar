"use client";

/* فروش‌یار — داشبورد مدیریتی
   خلاصه وضعیت کسب‌وکار: فروش امروز/ماه، سود، مطالبات، انبار، هشدارها و دسترسی سریع
   همه ارقام فقط از استور محلی محاسبه می‌شوند — بدون props */

import { useMemo } from "react";
import {
  Banknote,
  BarChart3,
  BellRing,
  Boxes,
  CalendarClock,
  ClipboardCheck,
  DatabaseBackup,
  FilePlus2,
  FileSpreadsheet,
  Landmark,
  Package,
  PackagePlus,
  PackageX,
  Receipt,
  ShoppingCart,
  TrendingDown,
  TrendingUp,
  Truck,
  Users,
  Wallet,
  Zap,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/pro/store";
import {
  STOCK_STATUS_LABEL,
  customerStats,
  dailySeries,
  fmtMoney,
  invoiceProfit,
  invoiceTotals,
  monthlySeries,
  paymentStateOf,
  purchaseRemaining,
  reminders,
  remainingOf,
  stockInfoOf,
  stockOf,
  topCustomers,
  topProducts,
  totalCashBalance,
  type ReminderRow,
} from "@/lib/pro/helpers";
import type { StockStatus } from "@/lib/pro/helpers";
import { jalaliMonthKey } from "@/lib/pro/jalali";
import { faDate, faDateLong, faNum } from "@/lib/persian";
import type { Invoice, StockMovement } from "@/lib/pro/types";
import { EmptyState, MiniBars, SectionCard, Sparkline, StatCard, StatusBadge } from "./ui";
import { exportProExcel } from "@/lib/pro/excel";
import { downloadProBackup } from "@/lib/pro/backup";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

/* گردش انبار در تایپ استور ممکن است هنوز اعلام نشده باشد — انتخابگر ایمن با پارامتر unknown
   که هم با اعلام‌شدن و هم با اعلام‌نشدن فیلد stockMovements کامپایل می‌شود */
const EMPTY_MOVEMENTS: StockMovement[] = [];
const selectStockMovements = (s: unknown): StockMovement[] => {
  const mov = (s as { stockMovements?: StockMovement[] }).stockMovements;
  return Array.isArray(mov) ? mov : EMPTY_MOVEMENTS;
};

const DAY_MS = 86_400_000;

export function DashboardScreen() {
  const profile = useStore((s) => s.profile);
  const invoices = useStore((s) => s.invoices);
  const purchases = useStore((s) => s.purchases);
  const returns = useStore((s) => s.returns);
  const products = useStore((s) => s.products);
  const customers = useStore((s) => s.customers);
  const transactions = useStore((s) => s.transactions);
  const checks = useStore((s) => s.checks);
  const installments = useStore((s) => s.installments);
  const stockMovements = useStore(selectStockMovements);
  const setScreen = useStore((s) => s.setScreen);
  const openNewInvoice = useStore((s) => s.openNewInvoice);
  const openNewPurchase = useStore((s) => s.openNewPurchase);

  const currency = profile.currency;

  const now = useMemo(() => new Date(), []);
  const todayStart = useMemo(() => new Date(now).setHours(0, 0, 0, 0), [now]);
  const curMonthKey = useMemo(() => jalaliMonthKey(now), [now]);

  /* فاکتورهای فروش و سری‌های سبک برای نمودارها */
  const salesInvoices = useMemo(() => invoices.filter((i) => i.type === "sale" && i.status !== "voided"), [invoices]);
  const salesDocs = useMemo(
    () => salesInvoices.map((inv) => ({ issueDate: inv.issueDate, total: invoiceTotals(inv).total })),
    [salesInvoices]
  );

  /* فروش امروز و دیروز */
  const todayStats = useMemo(() => {
    let total = 0;
    let count = 0;
    let yesterday = 0;
    const yStart = todayStart - DAY_MS;
    for (const d of salesDocs) {
      if (d.issueDate >= todayStart) {
        total += d.total;
        count += 1;
      } else if (d.issueDate >= yStart) {
        yesterday += d.total;
      }
    }
    return { total, count, yesterday };
  }, [salesDocs, todayStart]);

  const growth =
    todayStats.yesterday > 0
      ? Math.round(((todayStats.total - todayStats.yesterday) / todayStats.yesterday) * 100)
      : null;

  /* شاخص‌های ماه جاری شمسی */
  const monthStats = useMemo(() => {
    let sales = 0;
    let count = 0;
    let profit = 0;
    for (const inv of salesInvoices) {
      if (jalaliMonthKey(new Date(inv.issueDate)) !== curMonthKey) continue;
      sales += invoiceTotals(inv).total;
      profit += invoiceProfit(inv, products);
      count += 1;
    }
    let returnsTotal = 0;
    for (const r of returns) {
      if (jalaliMonthKey(new Date(r.createdAt)) === curMonthKey) returnsTotal += r.total;
    }
    return { sales, count, profit: profit - returnsTotal };
  }, [salesInvoices, returns, products, curMonthKey]);

  /* مانده‌ها و موجودی‌ها */
  const receivables = useMemo(
    () => salesInvoices.reduce((s, inv) => s + remainingOf(inv), 0),
    [salesInvoices]
  );
  const cashBalance = useMemo(() => totalCashBalance(transactions), [transactions]);
  const supplierDebt = useMemo(
    () => purchases.reduce((s, p) => s + purchaseRemaining(p), 0),
    [purchases]
  );

  const cstats = useMemo(
    () => customerStats(customers, invoices, returns, profile),
    [customers, invoices, returns, profile]
  );
  const debtorCount = useMemo(() => {
    let n = 0;
    for (const st of cstats.values()) if (st.outstanding > 0) n += 1;
    return n;
  }, [cstats]);

  /* یادآورهای فعال — چک، قسط، بدهی سررسید گذشته، کمبود موجودی */
  const reminderRows = useMemo(
    () =>
      reminders({
        checks,
        installments,
        invoices,
        products,
        movements: stockMovements,
        profile,
      }),
    [checks, installments, invoices, products, stockMovements, profile]
  );

  const inventory = useMemo(() => {
    let value = 0;
    let goodsCount = 0;
    for (const p of products) {
      if (p.type !== "goods") continue;
      goodsCount += 1;
      value += Math.max(0, stockOf(p.id, null, stockMovements)) * p.purchasePrice;
    }
    return { value, goodsCount, serviceCount: products.length - goodsCount };
  }, [products, stockMovements]);

  /* هشدارها */
  const lowStock = useMemo(() => {
    const list: { id: string; name: string; status: StockStatus }[] = [];
    for (const p of products) {
      if (p.type !== "goods") continue;
      const info = stockInfoOf(p, stockOf(p.id, null, stockMovements));
      if (info.status === "low" || info.status === "out") {
        list.push({ id: p.id, name: p.name, status: info.status });
      }
    }
    return list;
  }, [products, stockMovements]);

  const overdueInvoices = useMemo(() => {
    const list: Invoice[] = [];
    for (const inv of salesInvoices) {
      if (inv.dueDate === null || inv.dueDate >= todayStart) continue;
      if (remainingOf(inv) > 0) list.push(inv);
    }
    return list.sort((a, b) => (a.dueDate ?? 0) - (b.dueDate ?? 0));
  }, [salesInvoices, todayStart]);

  /* نمودارها */
  const monthly = useMemo(() => monthlySeries(salesDocs, now, 6), [salesDocs, now]);
  const daily = useMemo(() => dailySeries(salesDocs, now, 30), [salesDocs, now]);
  const maxDaily = useMemo(() => daily.reduce((m, d) => Math.max(m, d.value), 0), [daily]);

  /* برترین‌ها و آخرین فاکتورها */
  const bestProducts = useMemo(() => topProducts(invoices, products, 5), [invoices, products]);
  const bestCustomers = useMemo(() => topCustomers(invoices, 5), [invoices]);
  const latestInvoices = useMemo(
    () => [...salesInvoices].sort((a, b) => b.issueDate - a.issueDate).slice(0, 5),
    [salesInvoices]
  );

  /* وضعیت پشتیبان‌گیری */
  const backupAgeDays =
    profile.lastBackupAt === null
      ? null
      : Math.floor((now.getTime() - profile.lastBackupAt) / DAY_MS);
  const backupStale =
    profile.lastBackupAt === null || now.getTime() - profile.lastBackupAt > 7 * DAY_MS;

  const handleExcel = () => {
    toast.info("در حال آماده‌سازی فایل اکسل...");
    void exportProExcel();
  };

  const quickActions: { label: string; icon: LucideIcon; onClick: () => void }[] = [
    { label: "فاکتور جدید", icon: FilePlus2, onClick: openNewInvoice },
    { label: "خرید جدید", icon: ShoppingCart, onClick: openNewPurchase },
    { label: "کالای جدید", icon: PackagePlus, onClick: () => setScreen("products") },
    { label: "انبارگردانی", icon: ClipboardCheck, onClick: () => setScreen("warehouse") },
    { label: "گزارش‌ها", icon: BarChart3, onClick: () => setScreen("reports") },
    { label: "خروجی اکسل", icon: FileSpreadsheet, onClick: handleExcel },
  ];

  const hasAlerts = lowStock.length > 0 || overdueInvoices.length > 0 || backupStale;

  return (
    <div className="space-y-4">
      {/* کارت خوش‌آمد */}
      <section
        aria-label="خوش‌آمد و فروش امروز"
        className="rounded-2xl bg-gradient-to-b from-deep to-brand p-6 text-white"
      >
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="min-w-0">
            <h1 className="text-xl font-extrabold md:text-2xl">
              سلام، {profile.name.trim() || "کاربر"}
            </h1>
            <p className="mt-1 truncate text-sm text-white/80">
              {profile.businessName.trim() || "کسب‌وکار شما"}
            </p>
            <p className="mt-0.5 text-xs text-white/70">{faDateLong(now)}</p>
          </div>
          <div className="text-left">
            <p className="text-xs font-bold text-white/75">فروش امروز</p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums md:text-3xl">
              {fmtMoney(todayStats.total, currency)}
            </p>
            <p className="mt-1 text-xs text-white/80">{faNum(todayStats.count)} فاکتور امروز</p>
            {growth !== null && (
              <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-1 text-[11px] font-bold">
                {growth >= 0 ? (
                  <TrendingUp className="h-3.5 w-3.5" />
                ) : (
                  <TrendingDown className="h-3.5 w-3.5" />
                )}
                {growth >= 0 ? "+" : "−"}
                {faNum(Math.abs(growth))}٪ نسبت به دیروز
              </span>
            )}
          </div>
        </div>
      </section>

      {/* شبکه شاخص‌های کلیدی */}
      <section aria-label="شاخص‌های کلیدی" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="فروش این ماه"
          value={fmtMoney(monthStats.sales, currency)}
          hint={`${faNum(monthStats.count)} فاکتور فروش`}
          icon={Banknote}
          tone="brand"
          onClick={() => setScreen("invoices")}
        />
        <StatCard
          label="سود ناویژه این ماه"
          value={fmtMoney(monthStats.profit, currency)}
          hint="پس از کسر مرجوعی‌های ماه"
          icon={TrendingUp}
          tone="success"
          onClick={() => setScreen("reports")}
        />
        <StatCard
          label="مانده مطالبات مشتریان"
          value={fmtMoney(receivables, currency)}
          hint="جمع مانده فاکتورهای فروش"
          icon={Wallet}
          tone="warning"
          onClick={() => setScreen("customers")}
        />
        <StatCard
          label="موجودی صندوق و بانک"
          value={fmtMoney(cashBalance, currency)}
          hint="جمع تراکنش‌های همه حساب‌ها"
          icon={Landmark}
          tone="success"
          onClick={() => setScreen("accounting")}
        />
        <StatCard
          label="بدهی تأمین‌کنندگان"
          value={fmtMoney(supplierDebt, currency)}
          hint="جمع مانده فاکتورهای خرید"
          icon={Truck}
          tone="danger"
          onClick={() => setScreen("suppliers")}
        />
        <StatCard
          label="ارزش انبار به بهای خرید"
          value={fmtMoney(inventory.value, currency)}
          hint={`${faNum(inventory.goodsCount)} کالای انباری`}
          icon={Boxes}
          tone="brand"
          onClick={() => setScreen("warehouse")}
        />
        <StatCard
          label="تعداد کالاها"
          value={faNum(products.length)}
          hint={`${faNum(inventory.goodsCount)} کالا و ${faNum(inventory.serviceCount)} خدمت`}
          icon={Package}
          tone="neutral"
          onClick={() => setScreen("products")}
        />
        <StatCard
          label="مشتریان بدهکار"
          value={faNum(debtorCount)}
          hint={`از ${faNum(customers.length)} مشتری`}
          icon={Users}
          tone="warning"
          onClick={() => setScreen("customers")}
        />
      </section>

      {/* یادآورها */}
      <RemindersCard
        rows={reminderRows}
        currency={currency}
        onOpen={(kind) => {
          if (kind === "check" || kind === "installment") setScreen("checks");
          else if (kind === "debt") setScreen("invoices");
          else if (kind === "stock") setScreen("warehouse");
          else setScreen("settings");
        }}
      />

      {/* نمودارها */}
      <section aria-label="نمودارهای فروش" className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <SectionCard title="فروش ۶ ماه اخیر" icon={BarChart3}>
          <MiniBars data={monthly} height={120} formatValue={(v) => fmtMoney(v, currency)} />
        </SectionCard>
        <SectionCard title="روند ۳۰ روز اخیر" icon={TrendingUp}>
          <Sparkline data={daily} height={110} />
          <p className="mt-2 text-[11px] text-muted-foreground">
            بیشترین فروش روزانه:{" "}
            <span className="font-bold tabular-nums text-foreground">{fmtMoney(maxDaily, currency)}</span>
          </p>
        </SectionCard>
      </section>

      {/* کارت‌های هشدار */}
      {hasAlerts && (
        <section aria-label="هشدارها و یادآورها" className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {lowStock.length > 0 && (
            <div className="rounded-2xl border bg-card p-4">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-warning-soft">
                  <PackageX className="h-5 w-5 text-warning" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-extrabold">کمبود انبار</p>
                  <p className="text-[11px] text-muted-foreground">
                    {faNum(lowStock.length)} کالا به شارژ موجودی نیاز دارد
                  </p>
                </div>
              </div>
              <ul className="mt-3 space-y-1.5">
                {lowStock.slice(0, 4).map((it) => (
                  <li key={it.id} className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate">{it.name}</span>
                    <span
                      className={
                        it.status === "out" ? "font-bold text-danger-text" : "font-bold text-warning"
                      }
                    >
                      {STOCK_STATUS_LABEL[it.status]}
                    </span>
                  </li>
                ))}
                {lowStock.length > 4 && (
                  <li className="text-[11px] text-muted-foreground">
                    و {faNum(lowStock.length - 4)} مورد دیگر…
                  </li>
                )}
              </ul>
              <Button variant="outline" size="sm" className="mt-3 w-full" onClick={() => setScreen("warehouse")}>
                انبارداری
              </Button>
            </div>
          )}

          {overdueInvoices.length > 0 && (
            <div className="rounded-2xl border bg-card p-4">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-danger-soft">
                  <CalendarClock className="h-5 w-5 text-danger-text" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-extrabold">سررسیدگذشته</p>
                  <p className="text-[11px] text-muted-foreground">
                    {faNum(overdueInvoices.length)} فاکتور نسیه از موعد گذشته است
                  </p>
                </div>
              </div>
              <ul className="mt-3 space-y-1.5">
                {overdueInvoices.slice(0, 4).map((inv) => (
                  <li key={inv.id} className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold">فاکتور {faNum(Number(inv.number) || 0)}</span>
                    <span className="tabular-nums text-muted-foreground">
                      {fmtMoney(remainingOf(inv), currency)}
                    </span>
                  </li>
                ))}
                {overdueInvoices.length > 4 && (
                  <li className="text-[11px] text-muted-foreground">
                    و {faNum(overdueInvoices.length - 4)} فاکتور دیگر…
                  </li>
                )}
              </ul>
              <Button variant="outline" size="sm" className="mt-3 w-full" onClick={() => setScreen("invoices")}>
                فاکتورها
              </Button>
            </div>
          )}

          {backupStale && (
            <div className="rounded-2xl border bg-card p-4">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-tint">
                  <DatabaseBackup className="h-5 w-5 text-brand" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-extrabold">پشتیبان‌گیری</p>
                  <p className="text-[11px] text-muted-foreground">
                    {profile.lastBackupAt === null
                      ? "تاکنون نسخه پشتیبان تهیه نشده است"
                      : `آخرین پشتیبان‌گیری: ${faNum(backupAgeDays ?? 0)} روز پیش`}
                  </p>
                </div>
              </div>
              <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
                از اطلاعات کسب‌وکار خود محافظت کنید — فایل پشتیبان روی دستگاه خودتان ذخیره می‌شود.
              </p>
              <Button size="sm" className="mt-3 w-full" onClick={downloadProBackup}>
                پشتیبان‌گیری الآن
              </Button>
            </div>
          )}
        </section>
      )}

      {/* برترین‌ها */}
      <section aria-label="برترین‌ها" className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <SectionCard title="پرفروش‌ترین کالاها" icon={Package}>
          {bestProducts.length === 0 ? (
            <EmptyState
              title="فروشی ثبت نشده است"
              desc="پس از ثبت فاکتور فروش، پرفروش‌ترین کالاها اینجا نمایش داده می‌شوند."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-right">کالا</TableHead>
                  <TableHead className="text-center">تعداد</TableHead>
                  <TableHead>فروش</TableHead>
                  <TableHead>سود</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {bestProducts.map((r) => (
                  <TableRow key={r.productId}>
                    <TableCell className="max-w-[150px] truncate text-right font-bold">{r.name}</TableCell>
                    <TableCell className="text-center tabular-nums">{faNum(r.qty)}</TableCell>
                    <TableCell className="tabular-nums">{fmtMoney(r.revenue, currency)}</TableCell>
                    <TableCell className="font-bold tabular-nums text-success">
                      {fmtMoney(r.profit, currency)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </SectionCard>

        <SectionCard title="مشتریان برتر" icon={Users}>
          {bestCustomers.length === 0 ? (
            <EmptyState
              title="فروشی ثبت نشده است"
              desc="پس از ثبت فاکتور فروش، مشتریان برتر اینجا نمایش داده می‌شوند."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-right">مشتری</TableHead>
                  <TableHead className="text-center">تعداد فاکتور</TableHead>
                  <TableHead>جمع خرید</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {bestCustomers.map((r) => (
                  <TableRow key={r.customerId ?? "general"}>
                    <TableCell className="max-w-[180px] truncate text-right font-bold">{r.name}</TableCell>
                    <TableCell className="text-center tabular-nums">{faNum(r.count)}</TableCell>
                    <TableCell className="tabular-nums">{fmtMoney(r.revenue, currency)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </SectionCard>
      </section>

      {/* آخرین فاکتورها */}
      <SectionCard
        title="آخرین فاکتورها"
        icon={Receipt}
        actions={
          <Button variant="ghost" size="sm" className="text-xs" onClick={() => setScreen("invoices")}>
            همه فاکتورها
          </Button>
        }
      >
        {latestInvoices.length === 0 ? (
          <EmptyState
            title="هنوز فاکتوری ثبت نشده است"
            desc="با دکمه «فاکتور جدید» اولین فروش خود را ثبت کنید."
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-right">شماره</TableHead>
                <TableHead className="text-right">مشتری</TableHead>
                <TableHead className="text-right">تاریخ</TableHead>
                <TableHead>مبلغ</TableHead>
                <TableHead className="text-center">وضعیت</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {latestInvoices.map((inv) => (
                <TableRow
                  key={inv.id}
                  title="مشاهده در فاکتورها"
                  className="cursor-pointer"
                  onClick={() => setScreen("invoices")}
                >
                  <TableCell className="font-bold tabular-nums">{faNum(Number(inv.number) || 0)}</TableCell>
                  <TableCell className="max-w-[160px] truncate text-right">
                    {inv.customerName.trim() || "مشتری عمومی"}
                  </TableCell>
                  <TableCell className="tabular-nums text-muted-foreground">{faDate(inv.issueDate)}</TableCell>
                  <TableCell className="font-bold tabular-nums">
                    {fmtMoney(invoiceTotals(inv).total, currency)}
                  </TableCell>
                  <TableCell className="text-center">
                    <StatusBadge state={paymentStateOf(inv)} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </SectionCard>

      {/* دسترسی سریع */}
      <SectionCard title="دسترسی سریع" icon={Zap}>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-6">
          {quickActions.map((a) => {
            const Icon = a.icon;
            return (
              <button
                key={a.label}
                type="button"
                onClick={a.onClick}
                aria-label={a.label}
                className="flex min-h-[44px] flex-col items-center gap-2 rounded-2xl border bg-card p-4 text-xs font-bold transition-all hover:border-primary/40 hover:bg-muted/50 hover:shadow-sm active:scale-[0.98]"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-tint">
                  <Icon className="h-5 w-5 text-brand" />
                </span>
                {a.label}
              </button>
            );
          })}
        </div>
      </SectionCard>
    </div>
  );
}

/* ---------------- کارت یادآورها ---------------- */

const REMINDER_KIND_LABEL: Record<ReminderRow["kind"], string> = {
  check: "چک",
  installment: "قسط",
  debt: "بدهی",
  stock: "انبار",
  backup: "پشتیبان",
};

function RemindersCard({
  rows,
  currency,
  onOpen,
}: {
  rows: ReminderRow[];
  currency: "toman" | "rial";
  onOpen: (kind: ReminderRow["kind"]) => void;
}) {
  void currency;
  return (
    <SectionCard title="یادآورها و هشدارها" icon={BellRing}>
      {rows.length === 0 ? (
        <p className="py-2 text-center text-xs text-muted-foreground">
          یادآور فعالی وجود ندارد — همه چیز مرتب است.
        </p>
      ) : (
        <div className="grid gap-2">
          {rows.slice(0, 8).map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => onOpen(r.kind)}
              className="flex items-center justify-between gap-3 rounded-xl border p-3 text-right transition-colors hover:bg-muted/40"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={cn(
                      "inline-block h-2 w-2 shrink-0 rounded-full",
                      r.tone === "danger" ? "bg-destructive" : "bg-warning"
                    )}
                    aria-hidden
                  />
                  <span className="text-xs font-extrabold">{r.title}</span>
                  <Badge variant="secondary" className="border-transparent bg-muted text-[10px] text-muted-foreground">
                    {REMINDER_KIND_LABEL[r.kind]}
                  </Badge>
                </div>
                <p className="mt-1 truncate text-[11px] text-muted-foreground">{r.detail}</p>
              </div>
              {r.dueAt !== null && (
                <span className="shrink-0 text-[10px] tabular-nums text-muted-foreground">{faDate(r.dueAt)}</span>
              )}
            </button>
          ))}
          {rows.length > 8 && (
            <p className="text-center text-[10px] text-muted-foreground">
              و {faNum(rows.length - 8)} یادآور دیگر…
            </p>
          )}
        </div>
      )}
    </SectionCard>
  );
}
