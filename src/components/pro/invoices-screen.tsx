"use client";

/* فروش‌یار پرو — صفحه فاکتورهای فروش و پیش‌فاکتورها (لیست، فیلتر، عملیات، پرداخت) */

import { useEffect, useMemo, useState } from "react";
import {
  ClipboardList,
  Coins,
  Eye,
  FileText,
  MoreVertical,
  Pencil,
  Plus,
  RefreshCcw,
  ReceiptText,
  Search,
  Trash2,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { useStore, defaultWarehouseOf } from "@/lib/pro/store";
import {
  PAY_METHOD_LABEL,
  type DocType,
  type Invoice,
  type PayMethod,
  type Payment,
} from "@/lib/pro/types";
import {
  fmtMoney,
  invoiceTotals,
  paidTotal,
  paymentStateOf,
  remainingOf,
  type PaymentState,
} from "@/lib/pro/helpers";
import { faDate, faNum, toEnDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Chip,
  ConfirmDialog,
  EmptyState,
  JalaliDatePicker,
  MoneyInput,
  PageHeader,
  SearchInput,
  StatCard,
  StatusBadge,
} from "@/components/pro/ui";
import { InvoiceEditor } from "./invoice-editor";
import { InvoicePreviewDialog } from "./invoice-preview";

/* ---------------- ابزارهای محلی ---------------- */

function uid(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function showNumber(n: string): string {
  return /^\d+$/.test(n) ? faNum(parseInt(n, 10)) : n;
}

function nextNumberOf(list: Invoice[], type: DocType, start: number): string {
  const nums = list
    .filter((i) => i.type === type)
    .map((i) => parseInt(i.number, 10))
    .filter((n) => !Number.isNaN(n));
  const maxN = Math.max(0, ...nums);
  return String(Math.max(maxN + 1, start || 1));
}

type PayFilter = "all" | Exclude<PaymentState, "quotation">;

const PAY_FILTERS: { id: PayFilter; label: string }[] = [
  { id: "all", label: "همه" },
  { id: "paid", label: "تسویه شده" },
  { id: "partial", label: "نیمه‌تسویه" },
  { id: "pending", label: "در انتظار" },
];

/* ---------------- دیالوگ پرداخت‌های فاکتور ---------------- */

function PaymentsDialog({
  invoice,
  open,
  onOpenChange,
}: {
  invoice: Invoice | null;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const liveInvoice = useStore((s) =>
    invoice ? s.invoices.find((i) => i.id === invoice.id) ?? null : null
  );
  const accounts = useStore((s) => s.accounts);
  const currency = useStore((s) => s.profile.currency);
  const saveInvoice = useStore((s) => s.saveInvoice);
  const inv = liveInvoice ?? invoice;

  const [method, setMethod] = useState<PayMethod>("cash");
  const [amount, setAmount] = useState(0);
  const [date, setDate] = useState<number | null>(new Date().setHours(0, 0, 0, 0));
  const [accountId, setAccountId] = useState<string>("none");
  const [note, setNote] = useState("");

  useEffect(() => {
    if (open) {
      setMethod("cash");
      setAmount(0);
      setDate(new Date().setHours(0, 0, 0, 0));
      setAccountId(useStore.getState().accounts[0]?.id ?? "none");
      setNote("");
    }
  }, [open]);

  if (!inv) return null;

  const totals = invoiceTotals(inv);
  const paid = paidTotal(inv);
  const remaining = Math.max(0, totals.total - paid);

  const commitPayments = (payments: Payment[], msg: string) => {
    saveInvoice({ ...inv, payments, updatedAt: Date.now() });
    toast.success(msg);
  };

  const addPayment = (amt: number) => {
    if (!(amt > 0)) {
      toast.error("مبلغ پرداخت باید بیشتر از صفر باشد");
      return;
    }
    const p: Payment = {
      id: uid(),
      method,
      amount: Math.round(amt),
      accountId: accountId === "none" ? null : accountId,
      date: date ?? new Date().setHours(0, 0, 0, 0),
      note: note.trim(),
    };
    commitPayments([...inv.payments, p], "پرداخت ثبت شد و در صندوق ثبت گردید");
    setAmount(0);
    setNote("");
  };

  const removePayment = (id: string) => {
    commitPayments(
      inv.payments.filter((p) => p.id !== id),
      "پرداخت حذف شد و تراکنش صندوق به‌روز گردید"
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="grid gap-0 p-0 sm:max-w-xl">
        <div className="fy-scrollbar max-h-[85vh] overflow-y-auto p-6">
          <DialogHeader className="mb-4 text-right">
            <DialogTitle>پرداخت‌های فاکتور {showNumber(inv.number)}</DialogTitle>
            <DialogDescription>
              هر پرداخت به‌صورت خودکار به‌عنوان دریافت در صندوق ثبت می‌شود.
            </DialogDescription>
          </DialogHeader>

          {/* خلاصه وضعیت */}
          <div className="mb-4 grid grid-cols-3 gap-2 rounded-2xl border bg-muted/50 p-3 text-center">
            <div>
              <p className="text-[11px] text-muted-foreground">مبلغ نهایی</p>
              <p className="mt-1 text-xs font-extrabold tabular-nums">{fmtMoney(totals.total, currency)}</p>
            </div>
            <div>
              <p className="text-[11px] text-muted-foreground">پرداخت‌شده</p>
              <p className="mt-1 text-xs font-extrabold tabular-nums text-success">{fmtMoney(paid, currency)}</p>
            </div>
            <div>
              <p className="text-[11px] text-muted-foreground">مانده</p>
              <p
                className={cn(
                  "mt-1 text-xs font-extrabold tabular-nums",
                  remaining > 0 ? "text-warning" : "text-success"
                )}
              >
                {fmtMoney(remaining, currency)}
              </p>
            </div>
          </div>

          {/* فهرست پرداخت‌ها */}
          <div className="mb-4 space-y-2">
            {inv.payments.length === 0 && (
              <p className="rounded-xl border border-dashed p-3 text-center text-xs text-muted-foreground">
                هنوز پرداختی برای این فاکتور ثبت نشده است
              </p>
            )}
            {inv.payments.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between gap-2 rounded-xl border bg-card px-3 py-2 transition-colors hover:border-primary/40"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <Badge variant="secondary" className="border-transparent bg-tint text-brand">
                    {PAY_METHOD_LABEL[p.method]}
                  </Badge>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold tabular-nums">{fmtMoney(p.amount, currency)}</p>
                    <p className="truncate text-[10px] text-muted-foreground">
                      {faDate(p.date)}
                      {p.accountId && accounts.find((a) => a.id === p.accountId)
                        ? ` — ${accounts.find((a) => a.id === p.accountId)?.name}`
                        : " — بدون حساب"}
                      {p.note ? ` — ${p.note}` : ""}
                    </p>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 shrink-0 text-danger-text hover:text-danger-text"
                  aria-label="حذف پرداخت"
                  onClick={() => removePayment(p.id)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>

          {/* افزودن پرداخت */}
          <div className="space-y-3 rounded-2xl border bg-card p-4">
            <p className="text-xs font-extrabold">افزودن پرداخت</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs">روش پرداخت</Label>
                <Select value={method} onValueChange={(v) => setMethod(v as PayMethod)}>
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(PAY_METHOD_LABEL) as PayMethod[]).map((m) => (
                      <SelectItem key={m} value={m}>
                        {PAY_METHOD_LABEL[m]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">حساب صندوق</Label>
                <Select value={accountId} onValueChange={setAccountId}>
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">بدون حساب</SelectItem>
                    {accounts.map((a) => (
                      <SelectItem key={a.id} value={a.id}>
                        {a.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">مبلغ</Label>
                <MoneyInput value={amount} onChange={setAmount} className="h-9 text-xs" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">تاریخ</Label>
                <JalaliDatePicker value={date} onChange={setDate} className="h-9 text-xs" />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label className="text-xs">توضیح</Label>
                <Input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="مثلاً قسط اول"
                  className="h-9 text-xs"
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" className="h-9 gap-1.5 text-xs" onClick={() => addPayment(amount)}>
                <Plus className="h-4 w-4" />
                افزودن پرداخت
              </Button>
              <Button
                size="sm"
                variant="secondary"
                className="h-9 gap-1.5 text-xs"
                disabled={remaining <= 0}
                onClick={() => addPayment(remaining)}
              >
                تسویه کامل ({fmtMoney(remaining, currency)})
              </Button>
            </div>
          </div>

          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              بستن
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ---------------- صفحه اصلی فاکتورها ---------------- */

export function InvoicesScreen() {
  const invoices = useStore((s) => s.invoices);
  const customers = useStore((s) => s.customers);
  const warehouses = useStore((s) => s.warehouses);
  const profile = useStore((s) => s.profile);
  const currency = profile.currency;
  const deleteInvoice = useStore((s) => s.deleteInvoice);
  const convertQuotation = useStore((s) => s.convertQuotation);
  const newInvoiceOpen = useStore((s) => s.newInvoiceOpen);
  const consumeNewInvoice = useStore((s) => s.consumeNewInvoice);

  const [tab, setTab] = useState<DocType>("sale");
  const [search, setSearch] = useState("");
  const [stateFilter, setStateFilter] = useState<PayFilter>("all");
  const [customerFilter, setCustomerFilter] = useState<string>("all");

  const [editorInvoice, setEditorInvoice] = useState<Invoice | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [previewInvoice, setPreviewInvoice] = useState<Invoice | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [payInvoice, setPayInvoice] = useState<Invoice | null>(null);
  const [payOpen, setPayOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Invoice | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);

  /* مصرف کلید میان‌بر «فاکتور جدید» از داشبورد/ناوبری */
  useEffect(() => {
    if (newInvoiceOpen) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- ریست فرم هنگام باز شدن دیالوگ/واکنش به فلگ فروشگاه
      setTab("sale");
      setEditorInvoice(null);
      setEditorOpen(true);
      consumeNewInvoice();
    }
  }, [newInvoiceOpen, consumeNewInvoice]);

  const typeDocs = useMemo(() => {
    const list = invoices.filter((i) => i.type === tab);
    return list.sort((a, b) => b.issueDate - a.issueDate || b.createdAt - a.createdAt);
  }, [invoices, tab]);

  const customerOptions = useMemo(() => {
    const ids = new Set(
      typeDocs.map((i) => i.customerId).filter((x): x is string => Boolean(x))
    );
    return customers.filter((c) => ids.has(c.id));
  }, [typeDocs, customers]);

  const visible = useMemo(() => {
    const q = toEnDigits(search).trim();
    let list = typeDocs;
    if (customerFilter !== "all") list = list.filter((i) => i.customerId === customerFilter);
    if (tab === "sale" && stateFilter !== "all") {
      list = list.filter((i) => paymentStateOf(i) === stateFilter);
    }
    if (q) {
      list = list.filter(
        (i) =>
          i.number.includes(q) ||
          (i.customerName ?? "").includes(q) ||
          toEnDigits(i.customerPhone ?? "").includes(q)
      );
    }
    return list;
  }, [typeDocs, search, stateFilter, customerFilter, tab]);

  const stats = useMemo(() => {
    let total = 0;
    let itemsSum = 0;
    let remaining = 0;
    for (const inv of typeDocs) {
      total += invoiceTotals(inv).total;
      itemsSum += invoiceTotals(inv).itemsGross;
      remaining += remainingOf(inv);
    }
    return { total, itemsSum, remaining };
  }, [typeDocs]);

  const filterCounts = useMemo(() => {
    const c: Record<PayFilter, number> = { all: typeDocs.length, paid: 0, partial: 0, pending: 0 };
    for (const inv of typeDocs) {
      const st = paymentStateOf(inv);
      if (st !== "quotation") c[st] += 1;
    }
    return c;
  }, [typeDocs]);

  const openNew = (type: DocType) => {
    if (type === "sale") {
      setEditorInvoice(null);
    } else {
      /* پوسته خالی پیش‌فاکتور — شماره و انبار خودکار */
      setEditorInvoice({
        id: "",
        number: nextNumberOf(invoices, "quotation", profile.invoiceStart),
        type: "quotation",
        customerId: null,
        customerName: "",
        customerPhone: "",
        customerAddress: "",
        customerPostalCode: "",
        customerSheba: "",
        warehouseId: defaultWarehouseOf(warehouses)?.id ?? "",
        items: [],
        discountType: "amount",
        discountValue: 0,
        taxEnabled: profile.taxEnabled,
        taxRate: profile.taxRate,
        shipping: 0,
        payments: [],
        issueDate: new Date().setHours(0, 0, 0, 0),
        dueDate: null,
        note: "",
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
    }
    setEditorOpen(true);
  };

  const handleConvert = (inv: Invoice) => {
    const sale = convertQuotation(inv.id);
    if (sale) {
      toast.success("تبدیل انجام شد");
      setTab("sale");
    } else {
      toast.error("تبدیل پیش‌فاکتور ممکن نشد");
    }
  };

  const todayStart = new Date().setHours(0, 0, 0, 0);

  return (
    <div>
      <PageHeader
        title="فاکتورهای فروش"
        subtitle="صدور فاکتور فروش و پیش‌فاکتور، ثبت پرداخت و پیگیری تسویه"
        icon={FileText}
        actions={
          <>
            <Button className="gap-1.5" onClick={() => openNew("sale")}>
              <Plus className="h-4 w-4" />
              فاکتور فروش جدید
            </Button>
            <Button variant="outline" className="gap-1.5" onClick={() => openNew("quotation")}>
              <ClipboardList className="h-4 w-4" />
              پیش‌فاکتور جدید
            </Button>
          </>
        }
      />

      {/* تب نوع سند */}
      <Tabs value={tab} onValueChange={(v) => { setTab(v as DocType); setStateFilter("all"); setCustomerFilter("all"); }}>
        <TabsList className="mb-4 grid h-10 w-full grid-cols-2 sm:w-80">
          <TabsTrigger value="sale" className="text-xs font-bold">فاکتورهای فروش</TabsTrigger>
          <TabsTrigger value="quotation" className="text-xs font-bold">پیش‌فاکتورها</TabsTrigger>
        </TabsList>
      </Tabs>

      {/* کارت‌های آماری */}
      <div className="mb-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        <StatCard label="تعداد اسناد" value={faNum(typeDocs.length)} icon={FileText} tone="brand" />
        <StatCard
          label={tab === "sale" ? "جمع کل فاکتورها" : "جمع کل پیش‌فاکتورها"}
          value={fmtMoney(stats.total, currency)}
          icon={ReceiptText}
          tone="success"
        />
        {tab === "sale" ? (
          <StatCard label="جمع مانده‌ها" value={fmtMoney(stats.remaining, currency)} icon={Wallet} tone="warning" />
        ) : (
          <StatCard label="جمع اقلام" value={fmtMoney(stats.itemsSum, currency)} icon={Coins} tone="neutral" />
        )}
      </div>

      {/* نوار ابزار */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="جستجوی شماره، نام یا تلفن مشتری..."
          className="w-full sm:w-72"
        />
        {tab === "sale" && (
          <div className="flex flex-wrap items-center gap-1.5">
            {PAY_FILTERS.map((f) => (
              <Chip key={f.id} active={stateFilter === f.id} onClick={() => setStateFilter(f.id)} count={filterCounts[f.id]}>
                {f.label}
              </Chip>
            ))}
          </div>
        )}
        <Select value={customerFilter} onValueChange={setCustomerFilter}>
          <SelectTrigger className="h-10 w-full text-xs sm:w-52">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">همه مشتریان</SelectItem>
            {customerOptions.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* جدول اسناد */}
      {typeDocs.length === 0 ? (
        <EmptyState
          icon={FileText}
          title={tab === "sale" ? "هنوز فاکتور فروشی ثبت نشده است" : "هنوز پیش‌فاکتوری ثبت نشده است"}
          desc="برای شروع، اولین سند خود را صادر کنید؛ موجودی انبار و صندوق به‌صورت خودکار به‌روز می‌شود."
          action={
            <Button onClick={() => openNew(tab)} className="gap-1.5">
              <Plus className="h-4 w-4" />
              {tab === "sale" ? "فاکتور فروش جدید" : "پیش‌فاکتور جدید"}
            </Button>
          }
        />
      ) : visible.length === 0 ? (
        <EmptyState
          icon={Search}
          title="نتیجه‌ای یافت نشد"
          desc="عبارت جستجو یا فیلترها را تغییر دهید."
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border bg-card">
          <Table className="min-w-[1000px]">
            <TableHeader>
              <TableRow className="bg-muted/50 hover:bg-muted/50">
                <TableHead className="text-right">شماره</TableHead>
                <TableHead className="text-right">تاریخ</TableHead>
                <TableHead className="text-right">مشتری</TableHead>
                <TableHead className="text-right">جمع اقلام</TableHead>
                <TableHead className="text-right">مبلغ نهایی</TableHead>
                <TableHead className="text-right">پرداخت‌شده</TableHead>
                <TableHead className="text-right">مانده</TableHead>
                <TableHead className="text-right">وضعیت</TableHead>
                <TableHead className="text-right">سررسید</TableHead>
                <TableHead className="text-center">عملیات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((inv) => {
                const t = invoiceTotals(inv);
                const isSale = inv.type === "sale";
                const paid = paidTotal(inv);
                const rem = remainingOf(inv);
                const overdue = isSale && inv.dueDate !== null && inv.dueDate < todayStart && rem > 0;
                return (
                  <TableRow key={inv.id} className="transition-colors hover:bg-muted/40">
                    <TableCell className="font-extrabold text-brand">{showNumber(inv.number)}</TableCell>
                    <TableCell className="text-xs tabular-nums">{faDate(inv.issueDate)}</TableCell>
                    <TableCell>
                      <p className="max-w-40 truncate text-xs font-bold">
                        {inv.customerName?.trim() || "مشتری عمومی"}
                      </p>
                      {inv.customerPhone && (
                        <p dir="ltr" className="max-w-40 truncate text-right text-[10px] text-muted-foreground">
                          {inv.customerPhone}
                        </p>
                      )}
                    </TableCell>
                    <TableCell className="text-xs tabular-nums">{fmtMoney(t.itemsGross, currency)}</TableCell>
                    <TableCell className="text-xs font-extrabold tabular-nums">{fmtMoney(t.total, currency)}</TableCell>
                    <TableCell className="text-xs tabular-nums">
                      {isSale ? fmtMoney(paid, currency) : <span className="text-muted-foreground">—</span>}
                    </TableCell>
                    <TableCell className="text-xs font-bold tabular-nums">
                      {isSale ? (
                        <span className={rem > 0 ? "text-warning" : "text-success"}>{fmtMoney(rem, currency)}</span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <StatusBadge state={paymentStateOf(inv)} />
                    </TableCell>
                    <TableCell>
                      {inv.dueDate !== null ? (
                        <div>
                          <p className="text-xs tabular-nums">{faDate(inv.dueDate)}</p>
                          {overdue && (
                            <span className="mt-1 inline-block rounded-full bg-danger-soft px-2 py-0.5 text-[10px] font-bold text-danger-text">
                              سررسید گذشته
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-center">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            aria-label={`عملیات فاکتور ${showNumber(inv.number)}`}
                          >
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start" className="w-44 text-xs">
                          <DropdownMenuItem
                            onClick={() => {
                              setPreviewInvoice(inv);
                              setPreviewOpen(true);
                            }}
                          >
                            <Eye className="h-4 w-4" />
                            مشاهده و چاپ
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => {
                              setEditorInvoice(inv);
                              setEditorOpen(true);
                            }}
                          >
                            <Pencil className="h-4 w-4" />
                            ویرایش
                          </DropdownMenuItem>
                          {inv.type === "sale" && (
                            <DropdownMenuItem
                              onClick={() => {
                                setPayInvoice(inv);
                                setPayOpen(true);
                              }}
                            >
                              <Wallet className="h-4 w-4" />
                              ثبت پرداخت
                            </DropdownMenuItem>
                          )}
                          {inv.type === "quotation" && (
                            <DropdownMenuItem onClick={() => handleConvert(inv)}>
                              <RefreshCcw className="h-4 w-4" />
                              تبدیل به فاکتور فروش
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            variant="destructive"
                            onClick={() => {
                              setDeleteTarget(inv);
                              setDeleteOpen(true);
                            }}
                          >
                            <Trash2 className="h-4 w-4" />
                            حذف
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {/* ویرایشگر سند */}
      <InvoiceEditor
        invoice={editorInvoice}
        open={editorOpen}
        onOpenChange={(o) => {
          setEditorOpen(o);
          if (!o) setEditorInvoice(null);
        }}
      />

      {/* پیش‌نمایش و چاپ */}
      <InvoicePreviewDialog invoice={previewInvoice} open={previewOpen} onOpenChange={setPreviewOpen} />

      {/* پرداخت‌ها */}
      <PaymentsDialog invoice={payInvoice} open={payOpen} onOpenChange={setPayOpen} />

      {/* تأیید حذف */}
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={`حذف فاکتور ${deleteTarget ? showNumber(deleteTarget.number) : ""}`}
        message="با حذف فاکتور، گردش‌های انبار و تراکنش‌های صندوق آن نیز حذف می‌شود."
        onConfirm={() => {
          if (!deleteTarget) return;
          deleteInvoice(deleteTarget.id);
          toast.success(`فاکتور ${showNumber(deleteTarget.number)} حذف شد`);
        }}
      />
    </div>
  );
}
