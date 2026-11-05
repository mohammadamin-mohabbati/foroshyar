"use client";

/* فاکتورهای من — با فیلتر مشتری، وضعیت پرداخت جزئی و ثبت پرداخت */

import { useMemo, useState } from "react";
import {
  Banknote,
  CheckCircle2,
  Clock3,
  FileText,
  MoreVertical,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { faMoney, faNum } from "@/lib/persian";
import {
  invoiceTotals,
  paymentStateOf,
  useStore,
  type Invoice,
} from "@/lib/store";
import { EmptyState, FilterChip, MoneyInput, StatusBadge } from "./ui-bits";
import { toast } from "sonner";

type Filter = "all" | "paid" | "partial" | "pending";

export function InvoicesScreen({
  onNewInvoice,
  onOpenInvoice,
  onEditInvoice,
  customerFilter,
  onCustomerFilterChange,
}: {
  onNewInvoice: () => void;
  onOpenInvoice: (id: string) => void;
  onEditInvoice: (id: string) => void;
  customerFilter?: string;
  onCustomerFilterChange?: (v: string) => void;
}) {
  const invoices = useStore((s) => s.invoices);
  const currency = useStore((s) => s.profile.currency);
  const saveInvoice = useStore((s) => s.saveInvoice);
  const deleteInvoice = useStore((s) => s.deleteInvoice);

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [deleting, setDeleting] = useState<Invoice | null>(null);
  const [paying, setPaying] = useState<Invoice | null>(null);
  const [payAmount, setPayAmount] = useState(0);

  /* لیست مشتریان دارای فاکتور — برای فیلتر بر اساس مشتری */
  const customerNames = useMemo(() => {
    const set = new Set<string>();
    for (const i of invoices) {
      const n = (i.customerName || "").trim();
      if (n) set.add(n);
    }
    return [...set].sort((a, b) => a.localeCompare(b, "fa"));
  }, [invoices]);

  const list = useMemo(() => {
    const q = query.trim();
    const cf = (customerFilter ?? "").trim();
    return [...invoices]
      .filter((i) => {
        const state = paymentStateOf(i);
        const okFilter = filter === "all" || state === filter;
        const okCustomer = !cf || (i.customerName || "").trim() === cf;
        const okQuery =
          !q ||
          i.number.includes(q) ||
          (i.customerName || "").includes(q) ||
          (i.customerPhone || "").includes(q);
        return okFilter && okCustomer && okQuery;
      })
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [invoices, filter, query, customerFilter]);

  function toggleStatus(inv: Invoice) {
    const total = invoiceTotals(inv).total;
    if (inv.status === "paid") {
      saveInvoice({ ...inv, status: "pending", paidAmount: 0 });
      toast.success("به «در انتظار پرداخت» تغییر کرد");
    } else {
      saveInvoice({ ...inv, status: "paid", paidAmount: total });
      toast.success("تسویه کامل شد");
    }
  }

  function openPaying(inv: Invoice) {
    setPaying(inv);
    setPayAmount(
      Math.max(0, invoiceTotals(inv).total - Math.min(inv.paidAmount ?? 0, invoiceTotals(inv).total))
    );
  }

  function confirmPaying() {
    if (!paying) return;
    const total = invoiceTotals(paying).total;
    const newPaid = Math.max(0, Math.min(payAmount, total));
    if (newPaid <= 0) {
      toast.error("مبلغ پرداخت را وارد کنید");
      return;
    }
    const mergedPaid = Math.min(newPaid, total);
    saveInvoice({
      ...paying,
      paidAmount: mergedPaid,
      status: mergedPaid >= total ? "paid" : "pending",
    });
    toast.success(
      mergedPaid >= total
        ? "تسویه کامل ثبت شد"
        : `پرداخت ${faMoney(mergedPaid, currency)} ثبت شد`
    );
    setPaying(null);
  }

  const activeCustomerFilter = (customerFilter ?? "").trim();

  return (
    <div className="pb-32">
      <header className="flex items-center justify-between px-4 pb-3 pt-5">
        <h1 className="text-lg font-extrabold">فاکتورهای من</h1>
        <span className="rounded-full bg-tint px-2.5 py-1 text-[11px] font-bold text-brand">
          {faNum(invoices.length)} فاکتور
        </span>
      </header>

      <div className="space-y-3 px-4">
        <div className="relative">
          <Search className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="جستجو در فاکتورها..."
            className="h-11 rounded-2xl bg-card pr-9"
          />
        </div>

        {/* فیلتر مشتری + وضعیت */}
        <div className="flex gap-2">
          <Select
            value={activeCustomerFilter || "__all__"}
            onValueChange={(v) => onCustomerFilterChange?.(v === "__all__" ? "" : v)}
          >
            <SelectTrigger
              aria-label="فیلتر بر اساس مشتری"
              className="h-9 w-40 shrink-0 rounded-xl bg-card text-xs font-bold"
            >
              <SelectValue placeholder="همه مشتریان" />
            </SelectTrigger>
            <SelectContent className="max-h-64">
              <SelectItem value="__all__">همه مشتریان</SelectItem>
              {customerNames.map((n) => (
                <SelectItem key={n} value={n}>
                  {n}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <div className="flex flex-1 gap-2 overflow-x-auto no-scrollbar">
            <FilterChip active={filter === "all"} onClick={() => setFilter("all")}>
              همه
            </FilterChip>
            <FilterChip active={filter === "paid"} onClick={() => setFilter("paid")}>
              تسویه شده
            </FilterChip>
            <FilterChip active={filter === "partial"} onClick={() => setFilter("partial")}>
              نیمه‌تسویه
            </FilterChip>
            <FilterChip active={filter === "pending"} onClick={() => setFilter("pending")}>
              در انتظار
            </FilterChip>
          </div>
        </div>

        {activeCustomerFilter && (
          <button
            onClick={() => onCustomerFilterChange?.("")}
            className="flex items-center gap-1.5 rounded-full bg-tint px-3 py-1.5 text-[11px] font-bold text-brand"
          >
            فاکتورهای «{activeCustomerFilter}» — حذف فیلتر ✕
          </button>
        )}
      </div>

      <div className="mt-4 space-y-2.5 px-4">
        {list.length === 0 ? (
          <EmptyState
            icon={FileText}
            title={invoices.length === 0 ? "هنوز فاکتوری ثبت نشده" : "موردی یافت نشد"}
            subtitle={
              invoices.length === 0
                ? "اولین فاکتور خود را صادر کنید"
                : "عبارت دیگری را جستجو کنید یا فیلتر را تغییر دهید"
            }
            action={
              invoices.length === 0 ? (
                <button
                  onClick={onNewInvoice}
                  className="rounded-full bg-primary px-5 py-2.5 text-xs font-bold text-primary-foreground active:scale-95"
                >
                  صدور فاکتور
                </button>
              ) : undefined
            }
          />
        ) : (
          list.map((inv) => {
            const t = invoiceTotals(inv);
            const state = paymentStateOf(inv);
            const date = new Intl.DateTimeFormat("fa-IR", {
              year: "numeric",
              month: "2-digit",
              day: "2-digit",
            }).format(new Date(inv.createdAt));

            return (
              <div
                key={inv.id}
                className="flex items-center gap-3 rounded-2xl border bg-card p-3 transition-colors hover:border-primary/40"
              >
                <button
                  onClick={() => onOpenInvoice(inv.id)}
                  className="flex min-w-0 flex-1 items-center gap-3 text-right"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-tint">
                    <FileText className="h-5 w-5 text-brand" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold">
                      فاکتور #{inv.number ? faNum(inv.number) : "—"}
                    </span>
                    <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
                      {inv.customerName || "مشتری عمومی"}
                      <span className="mx-1">•</span>
                      <span dir="ltr">{date}</span>
                    </span>
                    {state === "partial" && (
                      <span className="mt-0.5 block text-[10.5px] font-bold text-[#B45309] dark:text-[#FCD34D]">
                        مانده: {faMoney(t.total - Math.min(inv.paidAmount ?? 0, t.total), currency)}
                      </span>
                    )}
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1">
                    <span className="text-sm font-extrabold tabular-nums text-brand">
                      {faMoney(t.total, currency)}
                    </span>
                    <StatusBadge
                      status={inv.status}
                      paidAmount={inv.paidAmount}
                      total={t.total}
                    />
                  </span>
                </button>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      aria-label="گزینه‌های فاکتور"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent"
                    >
                      <MoreVertical className="h-4 w-4" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-44">
                    <DropdownMenuItem onClick={() => onEditInvoice(inv.id)}>
                      <Pencil className="h-4 w-4" /> ویرایش
                    </DropdownMenuItem>
                    {state !== "paid" && (
                      <DropdownMenuItem onClick={() => openPaying(inv)}>
                        <Banknote className="h-4 w-4" /> ثبت پرداخت
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem onClick={() => toggleStatus(inv)}>
                      {inv.status === "paid" ? (
                        <>
                          <Clock3 className="h-4 w-4" /> در انتظار پرداخت
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="h-4 w-4" /> تسویه کامل
                        </>
                      )}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      className="text-destructive focus:text-destructive"
                      onClick={() => setDeleting(inv)}
                    >
                      <Trash2 className="h-4 w-4" /> حذف
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            );
          })
        )}
      </div>

      {/* دکمه شناور صدور */}
      <button
        onClick={onNewInvoice}
        className="fixed bottom-24 right-1/2 z-40 flex translate-x-[calc(min(28rem,100vw)/2-1.5rem)] items-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-bold text-primary-foreground shadow-xl shadow-primary/30 active:scale-95"
      >
        <Plus className="h-5 w-5" />
        صدور فاکتور
      </button>

      {/* دیالوگ ثبت پرداخت */}
      <Dialog open={!!paying} onOpenChange={(o) => !o && setPaying(null)}>
        <DialogContent aria-describedby={undefined} className="mx-auto max-w-sm rounded-3xl">
          <DialogHeader>
            <DialogTitle>
              ثبت پرداخت — فاکتور #{paying?.number ? faNum(paying.number) : ""}
            </DialogTitle>
          </DialogHeader>
          {paying && (
            <div className="space-y-4 pt-2">
              <div className="space-y-1 rounded-xl bg-muted/40 p-3 text-xs">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">مبلغ فاکتور</span>
                  <span className="font-bold tabular-nums">
                    {faMoney(invoiceTotals(paying).total, currency)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">پرداخت‌شده قبلی</span>
                  <span className="font-bold tabular-nums">
                    {faMoney(Math.min(paying.paidAmount ?? 0, invoiceTotals(paying).total), currency)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-dashed pt-1">
                  <span className="text-muted-foreground">مانده</span>
                  <span className="font-extrabold tabular-nums text-destructive">
                    {faMoney(
                      invoiceTotals(paying).total -
                        Math.min(paying.paidAmount ?? 0, invoiceTotals(paying).total),
                      currency
                    )}
                  </span>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pay-amount">مبلغ پرداخت جدید</Label>
                <MoneyInput
                  value={payAmount}
                  onChange={setPayAmount}
                  className="h-11 rounded-xl bg-muted/40"
                />
                <p className="text-[10.5px] text-muted-foreground">
                  مبلغ جایگزین مجموع پرداخت‌های قبلی می‌شود (نه اضافه‌شدن به آن)
                </p>
              </div>
              <Button onClick={confirmPaying} className="h-11 w-full rounded-xl font-bold">
                ثبت پرداخت
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent aria-describedby={undefined} className="mx-auto max-w-sm rounded-3xl">
          <AlertDialogHeader>
            <AlertDialogTitle>حذف فاکتور</AlertDialogTitle>
            <AlertDialogDescription>
              فاکتور شماره {deleting?.number ? faNum(deleting.number) : ""} حذف شود؟ این
              عملیات قابل بازگشت نیست.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>انصراف</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={() => {
                if (deleting) {
                  deleteInvoice(deleting.id);
                  toast.success("فاکتور حذف شد");
                }
                setDeleting(null);
              }}
            >
              حذف
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
