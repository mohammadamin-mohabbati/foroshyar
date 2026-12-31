"use client";

/* صفحه خانه — داشبورد */

import { useMemo } from "react";
import {
  BarChart3,
  Boxes,
  FileText,
  Package,
  Plus,
  RotateCcw,
  TrendingDown,
  TrendingUp,
  TriangleAlert,
  Users,
  Wallet,
} from "lucide-react";
import { faDate, faMoney, faNum, isSameDay } from "@/lib/persian";
import {
  invoiceTotals,
  stockStatuses,
  totalOutstanding,
  useStore,
  type Screen,
  type TabId,
} from "@/lib/store";
import { StatusBadge } from "./ui-bits";
import type { Invoice } from "@/lib/store";
import { cn } from "@/lib/utils";

export function HomeScreen({
  onTab,
  onNewInvoice,
  onOpenInvoice,
}: {
  onTab: (t: TabId | Screen) => void;
  onNewInvoice: () => void;
  onOpenInvoice: (id: string) => void;
}) {
  const profile = useStore((s) => s.profile);
  const invoices = useStore((s) => s.invoices);
  const products = useStore((s) => s.products);
  const stockMovements = useStore((s) => s.stockMovements);

  const now = new Date();
  const yesterday = new Date(now.getTime() - 86400000);

  const todayInvoices = invoices.filter((i) => isSameDay(new Date(i.createdAt), now));
  const yesterdayInvoices = invoices.filter((i) => isSameDay(new Date(i.createdAt), yesterday));

  const sumOf = (list: Invoice[]) =>
    list.reduce((acc, inv) => acc + invoiceTotals(inv).total, 0);

  const todaySum = sumOf(todayInvoices);
  const yesterdaySum = sumOf(yesterdayInvoices);
  const diffPercent =
    yesterdaySum > 0 ? Math.round(((todaySum - yesterdaySum) / yesterdaySum) * 100) : null;

  const recents = [...invoices]
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 3);

  /* مانده حساب مشتریان */
  const outstandingSum = totalOutstanding(invoices);
  const debtorCount = new Set(
    invoices.filter((i) => invoiceTotals(i).total - Math.min(i.paidAmount ?? 0, invoiceTotals(i).total) > 0)
      .map((i) => (i.customerName || "").trim() || "مشتری عمومی")
  ).size;

  /* هشدار کمبود موجودی انبار */
  const lowStock = useMemo(() => {
    const statuses = stockStatuses(products, stockMovements);
    return products.filter((p) => statuses.get(p.id)?.low);
  }, [products, stockMovements]);

  /* فروش ۶ ماه اخیر (شمسی)
     نکته: کلید ماه‌ها از خودِ امروز با تقویم شمسی ساخته می‌شود، نه از
     ابتدای ماه میلادی — چون اول هر ماه میلادی می‌تواند وسط یک ماه
     شمسی باشد و در آن صورت فاکتورهای «امروز» به هیچ ماهی نمی‌خوردند
     و نمودار ناپدید می‌شد (باگ مرزی تقویم، رفع شد). */
  const monthlyBars = useMemo(() => {
    const FA_MONTHS = [
      "فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور",
      "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند",
    ];
    const ymOf = (d: Date): { y: number; m: number } => {
      const parts = new Intl.DateTimeFormat("en-US-u-ca-persian-nu-latn", {
        year: "numeric",
        month: "2-digit",
      }).formatToParts(d);
      const get = (t: string) =>
        Number(parts.find((p) => p.type === t)?.value?.replace(/[^\d]/g, ""));
      return { y: get("year"), m: get("month") };
    };
    const keyOf = (y: number, m: number) => `${y}/${String(m).padStart(2, "0")}`;

    const { y: cy, m: cm } = ymOf(new Date());
    const months: { key: string; label: string; sum: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      let y2 = cy;
      let m2 = cm - i;
      while (m2 <= 0) {
        m2 += 12;
        y2 -= 1;
      }
      months.push({ key: keyOf(y2, m2), label: FA_MONTHS[m2 - 1], sum: 0 });
    }
    const byKey = new Map(months.map((m) => [m.key, m]));
    for (const inv of invoices) {
      const { y: iy, m: im } = ymOf(new Date(inv.createdAt));
      const m = byKey.get(keyOf(iy, im));
      if (m) m.sum += invoiceTotals(inv).total;
    }
    return months;
  }, [invoices]);
  const sixMonthSum = monthlyBars.reduce((s, m) => s + m.sum, 0);
  const monthlyMax = Math.max(...monthlyBars.map((m) => m.sum), 0);

  const initial = profile.name.trim() ? profile.name.trim()[0] : "ف";

  return (
    <div className="pb-28">
      {/* هدر گرادیانی */}
      <header className="rounded-b-[2rem] bg-gradient-to-b from-deep to-brand px-5 pb-14 pt-6 text-white">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-full border-2 border-white/40 bg-white/15">
            {profile.avatar ? (
              <img src={profile.avatar} alt="پروفایل" className="h-full w-full object-cover" />
            ) : (
              <span className="text-lg font-extrabold">{initial}</span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-base font-bold">سلام، {profile.name}</p>
            <p className="truncate text-xs text-white/75">{profile.businessName}</p>
          </div>
        </div>
      </header>

      {/* کارت آمار امروز */}
      <section aria-label="آمار امروز" className="-mt-10 px-4">
        <div className="flex items-center justify-between gap-2 rounded-2xl border bg-card p-4 shadow-lg shadow-black/5">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-tint">
              <FileText className="h-6 w-6 text-brand" />
            </span>
            <div>
              <p className="text-xs text-muted-foreground">فاکتور امروز</p>
              <p className="text-lg font-extrabold text-brand">
                {faMoney(todaySum, profile.currency)}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {faNum(todayInvoices.length)} فاکتور
              </p>
            </div>
          </div>
          {diffPercent !== null ? (
            <span
              className={cn(
                "flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold",
                diffPercent >= 0
                  ? "bg-success-soft text-success"
                  : "bg-danger-soft text-danger-text"
              )}
            >
              {diffPercent >= 0 ? (
                <TrendingUp className="h-3.5 w-3.5" />
              ) : (
                <TrendingDown className="h-3.5 w-3.5" />
              )}
              نسبت به دیروز {faNum(Math.abs(diffPercent))}٪
            </span>
          ) : (
            <span className="rounded-full bg-tint px-2.5 py-1 text-[11px] font-bold text-brand">
              {faNum(yesterdayInvoices.length)} فاکتور دیروز
            </span>
          )}
        </div>
      </section>

      {/* کارت مانده حساب مشتریان */}
      {outstandingSum > 0 && (
        <section aria-label="مانده حساب مشتریان" className="mt-3 px-4">
          <button
            onClick={() => onTab("balances")}
            className="flex w-full items-center gap-3 rounded-2xl border border-warning/40 bg-gradient-to-l from-warning-soft/60 to-warning-soft p-4 text-right transition-transform active:scale-[0.99]"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/70 shadow-sm dark:bg-white/10">
              <Wallet className="h-6 w-6 text-warning" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-bold text-warning-strong">
                مانده حساب مشتریان ({faNum(debtorCount)} مشتری)
              </span>
              <span className="mt-0.5 block text-lg font-extrabold tabular-nums text-warning">
                {faMoney(outstandingSum, profile.currency)}
              </span>
            </span>
            <span className="shrink-0 rounded-full bg-warning px-3 py-1.5 text-[10.5px] font-bold text-warning-contrast">
              مشاهده
            </span>
          </button>
        </section>
      )}

      {/* کارت هشدار کمبود موجودی انبار */}
      {lowStock.length > 0 && (
        <section aria-label="هشدار انبار" className="mt-3 px-4">
          <button
            onClick={() => onTab("warehouse")}
            className="flex w-full items-center gap-3 rounded-2xl border border-destructive/40 bg-gradient-to-l from-destructive/10 to-destructive/5 p-4 text-right transition-transform active:scale-[0.99]"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/70 shadow-sm dark:bg-white/10">
              <TriangleAlert className="h-6 w-6 text-destructive" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-bold text-destructive">
                هشدار انبار — {faNum(lowStock.length)} کالا رو به اتمام
              </span>
              <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
                {lowStock.slice(0, 3).map((p) => p.name).join("، ")}
                {lowStock.length > 3 ? " و ..." : ""}
              </span>
            </span>
            <span className="shrink-0 rounded-full bg-destructive px-3 py-1.5 text-[10.5px] font-bold text-white">
              انبارداری
            </span>
          </button>
        </section>
      )}

      {/* نمودار فروش ۶ ماه اخیر — فقط وقتی فروشی ثبت شده */}
      {sixMonthSum > 0 && (
        <section aria-label="فروش ماهانه" className="mt-3 px-4">
          <div className="rounded-2xl border bg-card p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 text-sm font-extrabold">
                <BarChart3 className="h-4 w-4 text-brand" />
                فروش ۶ ماه اخیر
              </h2>
              <span className="text-[10.5px] font-bold text-muted-foreground">
                جمع: {faMoney(sixMonthSum, profile.currency)}
              </span>
            </div>
            <div className="flex h-28 items-end gap-2">
              {monthlyBars.map((m) => {
                const h =
                  monthlyMax > 0
                    ? Math.max(4, Math.round((m.sum / monthlyMax) * 100))
                    : 4;
                return (
                  /* ستون با ارتفاع قطعی (h-full) تا ارتفاع درصدی میله واقعاً
                     محاسبه شود — قبلاً والد ارتفاع قطعی نداشت و میله‌ها
                     همیشه صفر پیکسل بودند و دیده نمی‌شدند */
                  <div key={m.key} className="flex h-full min-w-0 flex-1 flex-col items-center gap-1.5">
                    <div className="flex w-full flex-1 items-end justify-center">
                      <span
                        className="w-full max-w-7 rounded-t-lg bg-gradient-to-t from-brand to-[var(--brand)] transition-all"
                        style={{ height: `${h}%` }}
                        title={m.sum > 0 ? faMoney(m.sum, profile.currency) : "بدون فروش"}
                        aria-label={`${m.label}: ${faMoney(m.sum, profile.currency)}`}
                      />
                    </div>
                    <span className="truncate text-[9px] font-bold text-muted-foreground">
                      {m.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* میان‌برها */}
      <section aria-label="میان‌برها" className="mt-4 grid grid-cols-2 gap-3 px-4">
        <button
          onClick={onNewInvoice}
          className="flex h-24 flex-col items-center justify-center gap-2 rounded-2xl bg-primary text-primary-foreground shadow-md shadow-primary/25 transition-transform active:scale-[0.97]"
        >
          <Plus className="h-7 w-7 stroke-[2.5]" />
          <span className="text-sm font-bold">صدور فاکتور</span>
        </button>
        <QuickAction icon={FileText} label="فاکتورهای من" onClick={() => onTab("invoices")} />
        <QuickAction icon={Boxes} label="انبارداری" onClick={() => onTab("warehouse")} />
        <QuickAction icon={RotateCcw} label="مرجوعی‌ها" onClick={() => onTab("returns")} />
        <QuickAction icon={Users} label="مشتریان" onClick={() => onTab("customers")} />
        <QuickAction icon={Package} label="کالاها و خدمات" onClick={() => onTab("products")} />
      </section>

      {/* آخرین فاکتورها */}
      <section aria-label="آخرین فاکتورها" className="mt-6 px-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-extrabold">آخرین فاکتورها</h2>
          {invoices.length > 0 && (
            <button
              onClick={() => onTab("invoices")}
              className="text-xs font-bold text-brand hover:underline"
            >
              مشاهده همه
            </button>
          )}
        </div>

        {recents.length === 0 ? (
          <div className="rounded-2xl border border-dashed bg-card p-6 text-center">
            <FileText className="mx-auto h-8 w-8 text-muted-foreground/60" />
            <p className="mt-2 text-sm font-bold">هنوز فاکتوری ثبت نشده</p>
            <p className="mt-1 text-xs text-muted-foreground">
              اولین فاکتور خود را صادر کنید
            </p>
            <button
              onClick={onNewInvoice}
              className="mt-3 rounded-full bg-primary px-4 py-2 text-xs font-bold text-primary-foreground active:scale-95"
            >
              صدور فاکتور
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {recents.map((inv) => (
              <RecentCard key={inv.id} inv={inv} onOpen={() => onOpenInvoice(inv.id)} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function QuickAction({
  icon: Icon,
  label,
  onClick,
}: {
  icon: typeof FileText;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="flex h-24 flex-col items-center justify-center gap-2 rounded-2xl border bg-card transition-transform hover:border-primary/40 active:scale-[0.97]"
    >
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-tint">
        <Icon className="h-5 w-5 text-brand" />
      </span>
      <span className="text-sm font-bold">{label}</span>
    </button>
  );
}

function RecentCard({ inv, onOpen }: { inv: Invoice; onOpen: () => void }) {
  const currency = useStore((s) => s.profile.currency);
  const total = invoiceTotals(inv).total;
  const date = faDate(inv.createdAt);

  return (
    <button
      onClick={onOpen}
      className="flex w-full items-center gap-3 rounded-2xl border bg-card p-3 text-right transition-colors hover:border-primary/40 active:scale-[0.99]"
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-tint">
        <FileText className="h-5 w-5 text-brand" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-bold">
          فاکتور #{inv.number ? faNum(Number(inv.number)) : "—"}
        </span>
        <span className="mt-0.5 flex items-center gap-2 text-[11px] text-muted-foreground">
          <span className="truncate">{inv.customerName || "مشتری عمومی"}</span>
          <span dir="ltr">{date}</span>
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1">
        <span className="text-sm font-extrabold text-brand">{faMoney(total, currency)}</span>
        <StatusBadge status={inv.status} />
      </span>
    </button>
  );
}
