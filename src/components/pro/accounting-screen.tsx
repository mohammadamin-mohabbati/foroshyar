"use client";

/* فروش‌یار — ماژول حسابداری و صندوق
   تب‌ها: حساب‌ها، تراکنش‌ها، هزینه‌ها، خلاصه مالی — کاملاً کلاینت-محلی */

import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  Boxes,
  Download,
  FileSpreadsheet,
  Landmark,
  MoreHorizontal,
  Pencil,
  PieChart,
  Plus,
  Receipt,
  Trash2,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useStore } from "@/lib/pro/store";
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  type AccountType,
  type CashAccount,
  type CashTransaction,
  type Purchase,
  type StockMovement,
  type TxRefType,
  type TxType,
} from "@/lib/pro/types";
import {
  accountBalance,
  docTotals,
  fmtMoney,
  invoiceProfit,
  invoiceTotals,
  monthlySeries,
  purchaseRemaining,
  remainingOf,
  stockOf,
  totalCashBalance,
} from "@/lib/pro/helpers";
import { jalaliToDate, toJalali } from "@/lib/pro/jalali";
import { faDate, faNum } from "@/lib/persian";
import { digitsOnly, formatCardNumber } from "@/lib/format";
import { downloadProBackup } from "@/lib/pro/backup";
import { exportProExcel } from "@/lib/pro/excel";
import {
  Chip,
  ConfirmDialog,
  EmptyState,
  JalaliDatePicker,
  MiniBars,
  MoneyInput,
  PageHeader,
  SearchInput,
  SectionCard,
  StatCard,
} from "@/components/pro/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

type AccountingTab = "accounts" | "transactions" | "expenses" | "summary";
type TypeFilter = "all" | TxType;

const REF_LABEL: Record<TxRefType, string> = {
  invoice: "فاکتور",
  purchase: "خرید",
  return: "مرجوعی",
  manual: "دستی",
  void: "ابطال سند",
  check: "چک",
  installment: "قسط",
};

/* گردش‌های انبار — فیلد استور به‌صورت اختیاری خوانده می‌شود تا در همه حالت‌ها امن باشد */
const NO_MOVEMENTS: StockMovement[] = [];

/* ---------------- ابزارهای تاریخ ---------------- */

function startOfJalaliMonth(d: Date): number {
  const j = toJalali(d);
  return jalaliToDate(j.jy, j.jm, 1).getTime();
}

function endOfJalaliMonth(d: Date): number {
  const j = toJalali(d);
  const ny = j.jm === 12 ? j.jy + 1 : j.jy;
  const nm = j.jm === 12 ? 1 : j.jm + 1;
  return jalaliToDate(ny, nm, 1).getTime();
}

function endOfDay(ts: number): number {
  const d = new Date(ts);
  d.setHours(23, 59, 59, 999);
  return d.getTime();
}

/** جمع نهایی فاکتور خرید — اقلام خرید به ساختار DocLike نگاشت می‌شود */
function purchaseDocTotal(p: Purchase): number {
  return invoiceTotals({
    items: p.items.map((it) => ({ qty: it.qty, unitPrice: it.unitCost, total: it.total })),
    discountType: p.discountType,
    discountValue: p.discountValue,
    taxEnabled: p.taxEnabled,
    taxRate: p.taxRate,
    shipping: p.shipping,
  }).total;
}

/* کارت با پوشش میانی مخفی */
function maskCard(card: string): string {
  const d = digitsOnly(card);
  if (d.length < 8) return formatCardNumber(d);
  return `${d.slice(0, 4)} •••• •••• ${d.slice(-4)}`;
}

/* ---------------- صفحه اصلی حسابداری ---------------- */

export function AccountingScreen() {
  const accounts = useStore((s) => s.accounts);
  const transactions = useStore((s) => s.transactions);
  const invoices = useStore((s) => s.invoices);
  const purchases = useStore((s) => s.purchases);
  const returns = useStore((s) => s.returns);
  const products = useStore((s) => s.products);
  const currency = useStore((s) => s.profile.currency);
  const movements = useStore((s) => (s as { stockMovements?: StockMovement[] }).stockMovements ?? NO_MOVEMENTS);

  const [tab, setTab] = useState<AccountingTab>("accounts");
  const [accOpen, setAccOpen] = useState(false);
  const [editingAcc, setEditingAcc] = useState<CashAccount | null>(null);
  const [deleteAcc, setDeleteAcc] = useState<CashAccount | null>(null);
  const [txOpen, setTxOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<CashTransaction | null>(null);
  const [deleteTx, setDeleteTx] = useState<CashTransaction | null>(null);

  /* آمار ماه جاری */
  const nowDate = new Date();
  const monthStart = startOfJalaliMonth(nowDate);
  const monthEnd = endOfJalaliMonth(nowDate);
  const monthIn = transactions.reduce((s, t) => (t.type === "in" && t.date >= monthStart && t.date < monthEnd ? s + t.amount : s), 0);
  const monthOut = transactions.reduce((s, t) => (t.type === "out" && t.date >= monthStart && t.date < monthEnd ? s + t.amount : s), 0);
  const cashTotal = totalCashBalance(transactions);

  /* خلاصه مالی */
  const fin = useMemo(() => {
    const sales = invoices.filter((i) => i.type === "sale");
    const receivables = sales.reduce((s, i) => s + remainingOf(i), 0);
    const payables = purchases.reduce((s, p) => s + purchaseRemaining(p), 0);
    const stockValue = products.reduce(
      (s, p) => (p.type === "goods" ? s + stockOf(p.id, null, movements) * p.purchasePrice : s),
      0
    );
    const grossProfit = sales.reduce((s, i) => s + invoiceProfit(i, products), 0);
    const returnsTotal = returns.reduce((s, r) => s + r.total, 0);
    const totalIn = transactions.reduce((s, t) => (t.type === "in" ? s + t.amount : s), 0);
    const totalOut = transactions.reduce((s, t) => (t.type === "out" ? s + t.amount : s), 0);
    const salesTax = sales.filter((i) => i.taxEnabled).reduce((s, i) => s + docTotals(i).tax, 0);
    const salesSeries = monthlySeries(
      sales.map((i) => ({ issueDate: i.issueDate, total: invoiceTotals(i).total })),
      new Date(),
      6
    );
    const purchaseSeries = monthlySeries(
      purchases.map((p) => ({ issueDate: p.issueDate, total: purchaseDocTotal(p) })),
      new Date(),
      6
    );
    return { receivables, payables, stockValue, grossProfit, returnsTotal, netProfit: grossProfit - returnsTotal, totalIn, totalOut, salesTax, salesSeries, purchaseSeries };
  }, [invoices, purchases, products, movements, returns, transactions]);

  const handleExcel = () => {
    const id = toast.loading("در حال ساخت فایل اکسل...");
    exportProExcel()
      .then(() => toast.success("خروجی اکسل آماده و دانلود شد", { id }))
      .catch(() => toast.error("ساخت خروجی اکسل انجام نشد", { id }));
  };

  return (
    <div>
      <PageHeader
        title="حسابداری و صندوق"
        subtitle="مدیریت صندوق، بانک، تراکنش‌های دستی و خلاصه مالی کسب‌وکار"
        icon={Wallet}
      />

      <Tabs value={tab} onValueChange={(v) => setTab(v as AccountingTab)} className="gap-4">
        <TabsList className="grid h-auto w-full grid-cols-2 gap-1 rounded-xl p-1 sm:grid-cols-4">
          <TabsTrigger value="accounts" className="gap-1.5 py-2 text-xs sm:text-sm">
            <Landmark className="h-4 w-4" />
            حساب‌ها
          </TabsTrigger>
          <TabsTrigger value="transactions" className="gap-1.5 py-2 text-xs sm:text-sm">
            <Receipt className="h-4 w-4" />
            تراکنش‌ها
          </TabsTrigger>
          <TabsTrigger value="expenses" className="gap-1.5 py-2 text-xs sm:text-sm">
            <PieChart className="h-4 w-4" />
            هزینه‌ها
          </TabsTrigger>
          <TabsTrigger value="summary" className="gap-1.5 py-2 text-xs sm:text-sm">
            <BarChart3 className="h-4 w-4" />
            خلاصه مالی
          </TabsTrigger>
        </TabsList>

        {/* ---------------- حساب‌ها ---------------- */}
        <TabsContent value="accounts" className="mt-0 flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard
              label="موجودی صندوق کل"
              value={fmtMoney(cashTotal, currency)}
              icon={Wallet}
              tone={cashTotal < 0 ? "danger" : "brand"}
            />
            <StatCard label="تعداد حساب‌ها" value={faNum(accounts.length)} icon={Landmark} tone="neutral" />
            <StatCard label="دریافت‌های ماه جاری" value={fmtMoney(monthIn, currency)} icon={ArrowDownLeft} tone="success" />
            <StatCard label="پرداخت‌های ماه جاری" value={fmtMoney(monthOut, currency)} icon={ArrowUpRight} tone="danger" />
          </div>

          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold">حساب‌های صندوق و بانک</h2>
            <Button
              size="sm"
              onClick={() => {
                setEditingAcc(null);
                setAccOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              حساب جدید
            </Button>
          </div>

          {accounts.length === 0 ? (
            <EmptyState
              icon={Wallet}
              title="هنوز حسابی ثبت نشده است"
              desc="برای شروع ثبت گردش مالی، یک صندوق نقدی یا حساب بانکی بسازید. پرداخت‌های فاکتور و خرید به‌صورت خودکار در حساب پیش‌فرض ثبت می‌شوند."
              action={
                <Button
                  onClick={() => {
                    setEditingAcc(null);
                    setAccOpen(true);
                  }}
                >
                  <Plus className="h-4 w-4" />
                  حساب جدید
                </Button>
              }
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {accounts.map((acc) => {
                const bal = accountBalance(acc.id, transactions);
                return (
                  <div
                    key={acc.id}
                    className="rounded-2xl border bg-card p-4 transition-colors hover:border-primary/40"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-tint">
                        {acc.type === "bank" ? (
                          <Landmark className="h-5 w-5 text-brand" />
                        ) : (
                          <Wallet className="h-5 w-5 text-brand" />
                        )}
                      </span>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`عملیات حساب ${acc.name}`}>
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start" className="w-40">
                          <DropdownMenuItem
                            onClick={() => {
                              setEditingAcc(acc);
                              setAccOpen(true);
                            }}
                          >
                            <Pencil className="h-4 w-4" />
                            ویرایش
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="text-danger-text focus:text-danger-text"
                            onClick={() => setDeleteAcc(acc)}
                          >
                            <Trash2 className="h-4 w-4" />
                            حذف
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                    <p className="mt-3 truncate font-extrabold">{acc.name}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {acc.type === "bank" ? "حساب بانکی" : "صندوق نقدی"}
                    </p>
                    {acc.type === "bank" && (acc.bankName || acc.cardNumber) && (
                      <div className="mt-2 flex flex-col gap-0.5 text-[11px] text-muted-foreground">
                        {acc.bankName && <span className="truncate">{acc.bankName}</span>}
                        {acc.cardNumber && (
                          <span dir="ltr" className="text-right tabular-nums">
                            {maskCard(acc.cardNumber)}
                          </span>
                        )}
                      </div>
                    )}
                    <p
                      className={cn(
                        "mt-3 text-xl font-extrabold tabular-nums",
                        bal > 0 ? "text-success" : bal < 0 ? "text-danger-text" : "text-muted-foreground"
                      )}
                    >
                      {fmtMoney(bal, currency)}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* ---------------- تراکنش‌ها ---------------- */}
        <TabsContent value="transactions" className="mt-0 flex flex-col gap-4">
          <TransactionsTab
            onAdd={() => {
              setEditingTx(null);
              setTxOpen(true);
            }}
            onEdit={(t) => {
              setEditingTx(t);
              setTxOpen(true);
            }}
            onDelete={(t) => setDeleteTx(t)}
          />
        </TabsContent>

        {/* ---------------- هزینه‌ها ---------------- */}
        <TabsContent value="expenses" className="mt-0 flex flex-col gap-4">
          <ExpensesTab />
        </TabsContent>

        {/* ---------------- خلاصه مالی ---------------- */}
        <TabsContent value="summary" className="mt-0 flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard label="موجودی صندوق" value={fmtMoney(cashTotal, currency)} icon={Wallet} tone="brand" />
            <StatCard label="مطالبات مشتریان" value={fmtMoney(fin.receivables, currency)} icon={ArrowDownLeft} tone="success" />
            <StatCard label="بدهی تأمین‌کنندگان" value={fmtMoney(fin.payables, currency)} icon={ArrowUpRight} tone="warning" />
            <StatCard label="ارزش انبار" value={fmtMoney(fin.stockValue, currency)} icon={Boxes} tone="neutral" />
            <StatCard
              label="سود خالص تقریبی"
              value={fmtMoney(fin.netProfit, currency)}
              hint={`سود ناویژه ${fmtMoney(fin.grossProfit, currency)} − مرجوعی ${fmtMoney(fin.returnsTotal, currency)}`}
              icon={TrendingUp}
              tone={fin.netProfit < 0 ? "danger" : "success"}
            />
            <StatCard label="جمع دریافت‌ها" value={fmtMoney(fin.totalIn, currency)} icon={ArrowDownLeft} tone="success" />
            <StatCard label="جمع پرداخت‌ها" value={fmtMoney(fin.totalOut, currency)} icon={ArrowUpRight} tone="danger" />
            <StatCard label="جمع مالیات فروش‌ها" value={fmtMoney(fin.salesTax, currency)} icon={Receipt} tone="neutral" />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <SectionCard title="روند فروش — ۶ ماه اخیر" icon={BarChart3}>
              <MiniBars data={fin.salesSeries} height={140} formatValue={(v) => fmtMoney(v, currency)} />
            </SectionCard>
            <SectionCard title="روند خرید — ۶ ماه اخیر" icon={BarChart3}>
              <MiniBars data={fin.purchaseSeries} height={140} formatValue={(v) => fmtMoney(v, currency)} />
            </SectionCard>
          </div>

          <SectionCard title="دسترسی سریع" icon={Wallet}>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => setTab("accounts")}>
                <Landmark className="h-4 w-4" />
                تنظیم صندوق
              </Button>
              <Button variant="outline" onClick={handleExcel}>
                <FileSpreadsheet className="h-4 w-4" />
                خروجی اکسل
              </Button>
              <Button variant="outline" onClick={() => downloadProBackup()}>
                <Download className="h-4 w-4" />
                پشتیبان‌گیری
              </Button>
            </div>
          </SectionCard>
        </TabsContent>
      </Tabs>

      {/* دیالوگ‌های مشترک */}
      <AccountDialog open={accOpen} onOpenChange={setAccOpen} editing={editingAcc} />
      <TxDialog open={txOpen} onOpenChange={setTxOpen} editing={editingTx} />

      <ConfirmDialog
        open={deleteAcc !== null}
        onOpenChange={(o) => {
          if (!o) setDeleteAcc(null);
        }}
        title="حذف حساب"
        message={`حساب «${deleteAcc?.name ?? ""}» حذف شود؟ اگر تراکنشی روی این حساب ثبت شده باشد، حذف انجام نمی‌شود.`}
        confirmLabel="حذف"
        onConfirm={() => {
          if (!deleteAcc) return;
          const r = useStore.getState().deleteAccount(deleteAcc.id);
          if (r.ok) toast.success("حساب حذف شد");
          else toast.error(r.error ?? "برای این حساب تراکنش ثبت شده و قابل حذف نیست");
          setDeleteAcc(null);
        }}
      />

      <ConfirmDialog
        open={deleteTx !== null}
        onOpenChange={(o) => {
          if (!o) setDeleteTx(null);
        }}
        title="حذف تراکنش"
        message={`تراکنش «${deleteTx?.description || deleteTx?.category || ""}» به مبلغ ${
          deleteTx ? fmtMoney(deleteTx.amount, currency) : ""
        } حذف شود؟`}
        confirmLabel="حذف"
        onConfirm={() => {
          if (!deleteTx) return;
          const r = useStore.getState().deleteTransaction(deleteTx.id);
          if (r.ok) toast.success("تراکنش حذف شد");
          else toast.error(r.error ?? "حذف تراکنش ممکن نیست");
          setDeleteTx(null);
        }}
      />
    </div>
  );
}

/* ---------------- تب تراکنش‌ها ---------------- */

function TransactionsTab({
  onAdd,
  onEdit,
  onDelete,
}: {
  onAdd: () => void;
  onEdit: (t: CashTransaction) => void;
  onDelete: (t: CashTransaction) => void;
}) {
  const accounts = useStore((s) => s.accounts);
  const transactions = useStore((s) => s.transactions);
  const currency = useStore((s) => s.profile.currency);

  const [fAccount, setFAccount] = useState("all");
  const [fType, setFType] = useState<TypeFilter>("all");
  const [fCategory, setFCategory] = useState("all");
  const [fQuery, setFQuery] = useState("");
  const [fFrom, setFFrom] = useState<number | null>(null);
  const [fTo, setFTo] = useState<number | null>(null);

  const txCategories = useMemo(() => [...new Set(transactions.map((t) => t.category))], [transactions]);

  const filtered = useMemo(() => {
    const from = fFrom ?? 0;
    const to = fTo !== null ? endOfDay(fTo) : Number.MAX_SAFE_INTEGER;
    const q = fQuery.trim();
    return transactions
      .filter(
        (t) =>
          (fAccount === "all" || t.accountId === fAccount) &&
          (fType === "all" || t.type === fType) &&
          (fCategory === "all" || t.category === fCategory) &&
          (q === "" || t.description.includes(q)) &&
          t.date >= from &&
          t.date <= to
      )
      .sort((a, b) => b.date - a.date);
  }, [transactions, fAccount, fType, fCategory, fQuery, fFrom, fTo]);

  const shown = filtered.slice(0, 300);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 rounded-2xl border bg-card p-4">
        <div className="flex flex-wrap items-end gap-2">
          <div className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-muted-foreground">حساب</span>
            <Select value={fAccount} onValueChange={setFAccount}>
              <SelectTrigger className="h-10 w-44" aria-label="فیلتر حساب">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">همه حساب‌ها</SelectItem>
                {accounts.map((a) => (
                  <SelectItem key={a.id} value={a.id}>
                    {a.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-muted-foreground">دسته</span>
            <Select value={fCategory} onValueChange={setFCategory}>
              <SelectTrigger className="h-10 w-40" aria-label="فیلتر دسته">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="max-h-64">
                <SelectItem value="all">همه دسته‌ها</SelectItem>
                {txCategories.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-muted-foreground">جستجو در شرح</span>
            <SearchInput value={fQuery} onChange={setFQuery} placeholder="جستجوی شرح..." className="w-full sm:w-56" />
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-muted-foreground">از تاریخ</span>
            <JalaliDatePicker value={fFrom} onChange={setFFrom} clearable placeholder="از ابتدا" className="w-40" />
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-muted-foreground">تا تاریخ</span>
            <JalaliDatePicker value={fTo} onChange={setFTo} clearable placeholder="تا امروز" className="w-40" />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Chip active={fType === "all"} onClick={() => setFType("all")}>
              همه
            </Chip>
            <Chip active={fType === "in"} onClick={() => setFType("in")}>
              دریافت
            </Chip>
            <Chip active={fType === "out"} onClick={() => setFType("out")}>
              پرداخت
            </Chip>
          </div>
          <Button onClick={onAdd}>
            <Plus className="h-4 w-4" />
            ثبت تراکنش دستی
          </Button>
        </div>
      </div>

      {shown.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title="تراکنشی یافت نشد"
          desc="اولین تراکنش دستی را ثبت کنید یا فیلترها را تغییر دهید. تراکنش‌های فاکتور و خرید به‌صورت خودکار از روی سند اصلی ثبت می‌شوند."
          action={
            <Button onClick={onAdd}>
              <Plus className="h-4 w-4" />
              ثبت تراکنش دستی
            </Button>
          }
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50 hover:bg-muted/50">
                <TableHead className="text-right">تاریخ</TableHead>
                <TableHead className="text-right">حساب</TableHead>
                <TableHead className="text-right">نوع</TableHead>
                <TableHead className="text-right">دسته</TableHead>
                <TableHead className="text-right">شرح</TableHead>
                <TableHead className="text-right">مبلغ</TableHead>
                <TableHead className="text-right">منبع</TableHead>
                <TableHead className="text-center">عملیات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((t) => (
                <TableRow key={t.id}>
                  <TableCell className="tabular-nums">{faDate(t.date)}</TableCell>
                  <TableCell className="max-w-36">
                    <span className="block truncate">{accounts.find((a) => a.id === t.accountId)?.name ?? "—"}</span>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant="secondary"
                      className={cn(
                        "border-transparent font-bold",
                        t.type === "in" ? "bg-success-soft text-success" : "bg-danger-soft text-danger-text"
                      )}
                    >
                      {t.type === "in" ? "دریافت" : "پرداخت"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <span className="block truncate">{t.category}</span>
                  </TableCell>
                  <TableCell className="max-w-52">
                    <span className="block truncate text-muted-foreground">{t.description || "—"}</span>
                  </TableCell>
                  <TableCell
                    className={cn(
                      "text-left font-extrabold tabular-nums",
                      t.type === "in" ? "text-success" : "text-danger-text"
                    )}
                  >
                    {fmtMoney(t.amount, currency)}
                  </TableCell>
                  <TableCell>
                    {t.refType === "manual" ? (
                      <Badge variant="secondary" className="border-transparent bg-tint font-bold text-brand">
                        دستی
                      </Badge>
                    ) : (
                      <Badge variant="secondary" className="border-transparent bg-muted font-bold text-muted-foreground">
                        {REF_LABEL[t.refType]}
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    {t.refType === "manual" ? (
                      <div className="flex items-center justify-center gap-0.5">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          aria-label="ویرایش تراکنش"
                          onClick={() => onEdit(t)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-danger-text hover:bg-danger-soft hover:text-danger-text"
                          aria-label="حذف تراکنش"
                          onClick={() => onDelete(t)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    ) : (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span className="inline-flex items-center justify-center gap-0.5" aria-label="از روی سند اصلی مدیریت می‌شود">
                            <Button variant="ghost" size="icon" className="h-8 w-8" disabled aria-hidden tabIndex={-1}>
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-8 w-8" disabled aria-hidden tabIndex={-1}>
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </span>
                        </TooltipTrigger>
                        <TooltipContent>از روی سند اصلی مدیریت می‌شود</TooltipContent>
                      </Tooltip>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {filtered.length > 300 && (
            <p className="border-t bg-muted/40 px-4 py-2 text-center text-xs text-muted-foreground">
              نمایش {faNum(300)} تراکنش اخیر از {faNum(filtered.length)} مورد — برای دیدن بیشتر، فیلترها را محدودتر کنید
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------------- تب هزینه‌ها ---------------- */

function ExpensesTab() {
  const transactions = useStore((s) => s.transactions);
  const currency = useStore((s) => s.profile.currency);

  const jNow = toJalali(new Date());
  const [exFrom, setExFrom] = useState<number | null>(jalaliToDate(jNow.jy, jNow.jm, 1).getTime());
  const [exTo, setExTo] = useState<number | null>(new Date().setHours(0, 0, 0, 0));

  const rows = useMemo(() => {
    const from = exFrom ?? 0;
    const to = exTo !== null ? endOfDay(exTo) : Number.MAX_SAFE_INTEGER;
    return EXPENSE_CATEGORIES.map((cat) => {
      const txs = transactions.filter(
        (t) => t.type === "out" && t.category === cat && t.date >= from && t.date <= to
      );
      return { cat, count: txs.length, sum: txs.reduce((s, t) => s + t.amount, 0) };
    })
      .filter((r) => r.count > 0)
      .sort((a, b) => b.sum - a.sum);
  }, [transactions, exFrom, exTo]);

  const total = rows.reduce((s, r) => s + r.sum, 0);
  const top = rows[0];
  const fromTs = exFrom ?? 0;
  const toTs = exTo !== null ? endOfDay(exTo) : Date.now();
  const days = Math.max(1, Math.round((toTs - fromTs) / 86_400_000) + 1);
  const avg = total / days;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-2 rounded-2xl border bg-card p-4">
        <div className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-muted-foreground">از تاریخ</span>
          <JalaliDatePicker value={exFrom} onChange={setExFrom} clearable className="w-40" />
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-muted-foreground">تا تاریخ</span>
          <JalaliDatePicker value={exTo} onChange={setExTo} clearable className="w-40" />
        </div>
        <p className="pb-2 text-[11px] text-muted-foreground">هزینه‌ها بر اساس دسته‌های از پیش تعریف‌شده تفکیک می‌شوند.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="جمع هزینه دوره" value={fmtMoney(total, currency)} icon={Receipt} tone="danger" />
        <StatCard
          label="بیشترین دسته هزینه"
          value={top ? top.cat : "—"}
          hint={top ? fmtMoney(top.sum, currency) : undefined}
          icon={PieChart}
          tone="warning"
        />
        <StatCard label="میانگین روزانه" value={fmtMoney(avg, currency)} hint={`در ${faNum(days)} روز`} icon={TrendingUp} tone="brand" />
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={PieChart}
          title="هزینه‌ای در این دوره ثبت نشده است"
          desc="هزینه‌های اجاره، حقوق، آب و برق و سایر دسته‌ها را از تب «تراکنش‌ها» با نوع پرداخت ثبت کنید."
        />
      ) : (
        <>
          <SectionCard title="ترکیب هزینه‌ها — ۸ دسته برتر" icon={PieChart}>
            <MiniBars
              data={rows.slice(0, 8).map((r) => ({ label: r.cat, value: r.sum }))}
              height={140}
              formatValue={(v) => fmtMoney(v, currency)}
            />
          </SectionCard>

          <div className="overflow-hidden rounded-2xl border bg-card">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50 hover:bg-muted/50">
                  <TableHead className="text-right">دسته</TableHead>
                  <TableHead className="text-right">تعداد تراکنش</TableHead>
                  <TableHead className="text-right">جمع</TableHead>
                  <TableHead className="text-right">درصد از کل</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => {
                  const pct = total > 0 ? Math.round((r.sum / total) * 100) : 0;
                  return (
                    <TableRow key={r.cat}>
                      <TableCell className="font-bold">{r.cat}</TableCell>
                      <TableCell className="tabular-nums">{faNum(r.count)}</TableCell>
                      <TableCell className="font-extrabold tabular-nums text-danger-text">{fmtMoney(r.sum, currency)}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className="h-2 w-28 overflow-hidden rounded-full bg-tint">
                            <div
                              className="h-full rounded-full bg-gradient-to-l from-deep to-brand"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="text-xs font-bold tabular-nums text-muted-foreground">{faNum(pct)}٪</span>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </>
      )}
    </div>
  );
}

/* ---------------- دیالوگ حساب جدید / ویرایش ---------------- */

function AccountDialog({
  open,
  onOpenChange,
  editing,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  editing: CashAccount | null;
}) {
  const addAccount = useStore((s) => s.addAccount);
  const updateAccount = useStore((s) => s.updateAccount);
  const [name, setName] = useState("");
  const [type, setType] = useState<AccountType>("cash");
  const [bankName, setBankName] = useState("");
  const [card, setCard] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [sheba, setSheba] = useState("");
  const [note, setNote] = useState("");
  const [cardFocused, setCardFocused] = useState(false);

  useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- ریست فرم هنگام باز شدن دیالوگ/واکنش به فلگ فروشگاه
    setName(editing?.name ?? "");
    setType(editing?.type ?? "cash");
    setBankName(editing?.bankName ?? "");
    setCard(editing?.cardNumber ?? "");
    setAccountNumber(editing?.accountNumber ?? "");
    setSheba(editing?.sheba ?? "");
    setNote(editing?.note ?? "");
    setCardFocused(false);
  }, [open, editing]);

  const save = () => {
    const n = name.trim();
    if (!n) {
      toast.error("نام حساب را وارد کنید");
      return;
    }
    const data = {
      name: n,
      type,
      bankName: bankName.trim(),
      cardNumber: digitsOnly(card).slice(0, 16),
      accountNumber: digitsOnly(accountNumber),
      sheba: digitsOnly(sheba).slice(0, 24),
      note: note.trim(),
    };
    if (editing) {
      updateAccount(editing.id, data);
      toast.success("حساب ویرایش شد");
    } else {
      addAccount(data);
      toast.success("حساب جدید ثبت شد");
    }
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{editing ? "ویرایش حساب" : "حساب جدید"}</DialogTitle>
          <DialogDescription>حساب صندوق نقدی یا حساب بانکی برای ثبت گردش مالی</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor="acc-name">نام حساب</Label>
            <Input
              id="acc-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="مثلاً صندوق فروشگاه یا بانک ملت"
            />
          </div>
          <div className="grid gap-1.5">
            <Label>نوع حساب</Label>
            <Select value={type} onValueChange={(v) => setType(v === "bank" ? "bank" : "cash")}>
              <SelectTrigger className="h-10" aria-label="نوع حساب">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="cash">صندوق نقدی</SelectItem>
                <SelectItem value="bank">حساب بانکی</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {type === "bank" && (
            <>
              <div className="grid gap-1.5">
                <Label htmlFor="acc-bank">نام بانک</Label>
                <Input id="acc-bank" value={bankName} onChange={(e) => setBankName(e.target.value)} placeholder="بانک ملی، بانک ملت و..." />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="acc-card">شماره کارت</Label>
                <Input
                  id="acc-card"
                  dir="ltr"
                  inputMode="numeric"
                  value={cardFocused ? digitsOnly(card) : formatCardNumber(card)}
                  onFocus={() => setCardFocused(true)}
                  onBlur={() => setCardFocused(false)}
                  onChange={(e) => setCard(digitsOnly(e.target.value).slice(0, 16))}
                  placeholder="0000 0000 0000 0000"
                  className="text-left tabular-nums"
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="acc-accnum">شماره حساب</Label>
                <Input
                  id="acc-accnum"
                  dir="ltr"
                  inputMode="numeric"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(digitsOnly(e.target.value))}
                  className="text-left tabular-nums"
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="acc-sheba">شماره شبا</Label>
                <div
                  dir="ltr"
                  className="flex h-10 items-center gap-2 rounded-md border border-input bg-transparent px-3 focus-within:border-ring"
                >
                  <span className="select-none text-xs font-bold text-muted-foreground">IR</span>
                  <Input
                    id="acc-sheba"
                    inputMode="numeric"
                    value={sheba}
                    onChange={(e) => setSheba(digitsOnly(e.target.value).slice(0, 24))}
                    className="h-8 border-0 bg-transparent p-0 text-left tabular-nums shadow-none focus-visible:ring-0"
                  />
                </div>
              </div>
            </>
          )}
          <div className="grid gap-1.5">
            <Label htmlFor="acc-note">توضیحات</Label>
            <Textarea id="acc-note" value={note} onChange={(e) => setNote(e.target.value)} rows={2} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            انصراف
          </Button>
          <Button onClick={save}>{editing ? "ذخیره تغییرات" : "ثبت حساب"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ---------------- دیالوگ ثبت / ویرایش تراکنش دستی ---------------- */

function TxDialog({
  open,
  onOpenChange,
  editing,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  editing: CashTransaction | null;
}) {
  const accounts = useStore((s) => s.accounts);
  const addTransaction = useStore((s) => s.addTransaction);
  const updateTransaction = useStore((s) => s.updateTransaction);
  const [accountId, setAccountId] = useState("");
  const [type, setType] = useState<TxType>("in");
  const [amount, setAmount] = useState(0);
  const [category, setCategory] = useState(INCOME_CATEGORIES[0]);
  const [description, setDescription] = useState("");
  const [date, setDate] = useState<number | null>(Date.now());

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setAccountId(editing.accountId);
      setType(editing.type);
      setAmount(editing.amount);
      setCategory(editing.category);
      setDescription(editing.description);
      setDate(editing.date);
    } else {
      setAccountId("");
      setType("in");
      setAmount(0);
      setCategory(INCOME_CATEGORIES[0]);
      setDescription("");
      setDate(Date.now());
    }
  }, [open, editing]);

  const catOptions = useMemo(() => {
    const base = type === "in" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    return category && !base.includes(category) ? [...base, category] : base;
  }, [type, category]);

  const switchType = (t: TxType) => {
    setType(t);
    setCategory(t === "in" ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]);
  };

  const save = () => {
    if (!accountId) {
      toast.error("حساب را انتخاب کنید");
      return;
    }
    if (amount <= 0) {
      toast.error("مبلغ باید بیشتر از صفر باشد");
      return;
    }
    const payload = {
      accountId,
      type,
      amount: Math.round(amount),
      category,
      description: description.trim(),
      date: date ?? Date.now(),
    };
    if (editing) {
      const r = updateTransaction(editing.id, payload);
      if (r.ok) toast.success("تراکنش ویرایش شد");
      else toast.error(r.error ?? "ویرایش تراکنش ممکن نیست");
    } else {
      addTransaction(payload);
      toast.success("تراکنش ثبت شد");
    }
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{editing ? "ویرایش تراکنش دستی" : "ثبت تراکنش دستی"}</DialogTitle>
          <DialogDescription>دریافت و پرداخت‌های خارج از فاکتور و خرید را ثبت کنید</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="grid gap-1.5">
            <Label>حساب</Label>
            <Select value={accountId} onValueChange={setAccountId}>
              <SelectTrigger className="h-10" aria-label="حساب تراکنش">
                <SelectValue placeholder="انتخاب حساب" />
              </SelectTrigger>
              <SelectContent>
                {accounts.map((a) => (
                  <SelectItem key={a.id} value={a.id}>
                    {a.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {accounts.length === 0 && (
              <p className="text-[11px] text-warning">ابتدا از تب «حساب‌ها» یک صندوق یا حساب بانکی بسازید.</p>
            )}
          </div>
          <div className="grid gap-1.5">
            <Label>نوع تراکنش</Label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => switchType("in")}
                aria-pressed={type === "in"}
                className={cn(
                  "flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-bold transition-colors",
                  type === "in"
                    ? "border-transparent bg-success-soft text-success"
                    : "bg-card text-muted-foreground hover:border-primary/40"
                )}
              >
                <ArrowDownLeft className="h-4 w-4" />
                دریافت
              </button>
              <button
                type="button"
                onClick={() => switchType("out")}
                aria-pressed={type === "out"}
                className={cn(
                  "flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-bold transition-colors",
                  type === "out"
                    ? "border-transparent bg-danger-soft text-danger-text"
                    : "bg-card text-muted-foreground hover:border-primary/40"
                )}
              >
                <ArrowUpRight className="h-4 w-4" />
                پرداخت
              </button>
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="tx-amount">مبلغ</Label>
            <MoneyInput id="tx-amount" value={amount} onChange={setAmount} className="text-base font-bold" />
          </div>
          <div className="grid gap-1.5">
            <Label>دسته</Label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger className="h-10" aria-label="دسته تراکنش">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="max-h-64">
                {catOptions.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="tx-desc">شرح</Label>
            <Input
              id="tx-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="مثلاً اجاره ماهانه مغازه"
            />
          </div>
          <div className="grid gap-1.5">
            <Label>تاریخ</Label>
            <JalaliDatePicker value={date} onChange={setDate} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            انصراف
          </Button>
          <Button onClick={save}>{editing ? "ذخیره تغییرات" : "ثبت تراکنش"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

