"use client";

/* فروش‌یار — ماژول خرید و فاکتور خرید
   ثبت فاکتور خرید، رسید انبار خودکار، پرداخت‌های صندوق و پیش‌نمایش چاپی */

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Ban,
  ChevronsUpDown,
  ClipboardList,
  Coins,
  Eye,
  FileText,
  HandCoins,
  MoreHorizontal,
  PackagePlus,
  Pencil,
  Plus,
  Printer,
  ShoppingCart,
  StickyNote,
  Trash2,
  Truck,
  UserPlus,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/pro/store";
import { docTotals, fmtMoney, paidTotal, type PaymentState } from "@/lib/pro/helpers";
import { PAY_METHOD_LABEL } from "@/lib/pro/types";
import type {
  DiscountType,
  PayMethod,
  Payment,
  Product,
  Purchase,
  PurchaseItem,
  Supplier,
} from "@/lib/pro/types";
import { faDate, faNum, moneyToPersianWords, toEnDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  Chip,
  ConfirmDialog,
  EmptyState,
  JalaliDatePicker,
  MoneyInput,
  PageHeader,
  PrintMount,
  QtyInput,
  SearchInput,
  SectionCard,
  StatCard,
  StatusBadge,
} from "@/components/pro/ui";

/* ---------------- محاسبه جمع اسناد خرید ----------------
   بهای واحد خرید (unitCost) در ساختار DocLike جای unitPrice می‌نشیند
   تا تخفیف/مالیات/مبلغ نهایی همه اسناد خرید دقیق محاسبه شود */

type PurchaseTotalsInput = Pick<
  Purchase,
  "items" | "discountType" | "discountValue" | "taxEnabled" | "taxRate" | "shipping"
>;

function purchaseDocTotals(p: PurchaseTotalsInput) {
  return docTotals({
    items: p.items.map((it) => ({ qty: it.qty, unitPrice: it.unitCost, total: it.total })),
    discountType: p.discountType,
    discountValue: p.discountValue,
    taxEnabled: p.taxEnabled,
    taxRate: p.taxRate,
    shipping: p.shipping,
  });
}

function purchaseRemainingOf(p: PurchaseTotalsInput & { payments: { amount: number }[] }) {
  return Math.max(0, purchaseDocTotals(p).total - paidTotal(p));
}

/* ---------------- کارت خلاصه عددی ---------------- */

function SummaryRow({
  label,
  value,
  tone,
  strong,
}: {
  label: string;
  value: string;
  tone?: "success" | "danger";
  strong?: boolean;
}) {
  return (
    <div className={cn("rounded-xl border px-3 py-2", strong && "border-transparent bg-tint")}>
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p
        className={cn(
          "mt-0.5 font-bold tabular-nums",
          tone === "success" && "text-success",
          tone === "danger" && "text-danger-text",
          strong && "text-base text-brand"
        )}
      >
        {value}
      </p>
    </div>
  );
}

/* ---------------- انتخابگر تأمین‌کننده ---------------- */

function SupplierPicker({
  suppliers,
  value,
  onChange,
  onQuickAdd,
}: {
  suppliers: Supplier[];
  value: Supplier | null;
  onChange: (s: Supplier | null) => void;
  onQuickAdd: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");

  const filtered = useMemo(() => {
    const s = q.trim();
    if (!s) return suppliers;
    const qd = toEnDigits(s);
    return suppliers.filter(
      (x) => x.name.includes(s) || x.phone.includes(s) || x.phone.includes(qd)
    );
  }, [suppliers, q]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-label="انتخاب تأمین‌کننده"
          className="h-10 w-full justify-between gap-2 font-normal"
        >
          <span className="truncate">{value ? value.name : "بدون تأمین‌کننده"}</span>
          <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72 p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput value={q} onValueChange={setQ} placeholder="جستجو با نام یا شماره تماس..." />
          <CommandList className="max-h-64">
            {filtered.length === 0 ? (
              <p className="px-3 py-5 text-center text-xs text-muted-foreground">تأمین‌کننده‌ای یافت نشد</p>
            ) : (
              <CommandGroup>
                {filtered.map((s) => (
                  <CommandItem
                    key={s.id}
                    value={`${s.name} ${s.phone}`}
                    onSelect={() => {
                      onChange(s);
                      setOpen(false);
                    }}
                  >
                    <Truck className="ml-1 h-4 w-4 shrink-0 text-brand" />
                    <span className="truncate">{s.name}</span>
                    {s.phone && (
                      <span dir="ltr" className="mr-auto shrink-0 text-[10px] tabular-nums text-muted-foreground">
                        {s.phone}
                      </span>
                    )}
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            <CommandGroup>
              <CommandItem
                value="__none__"
                onSelect={() => {
                  onChange(null);
                  setOpen(false);
                }}
              >
                <Ban className="ml-1 h-4 w-4 shrink-0 text-muted-foreground" />
                بدون تأمین‌کننده
              </CommandItem>
              <CommandItem
                value="__new__"
                className="text-brand"
                onSelect={() => {
                  setOpen(false);
                  onQuickAdd();
                }}
              >
                <UserPlus className="ml-1 h-4 w-4 shrink-0" />
                تأمین‌کننده جدید...
              </CommandItem>
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

/* ---------------- انتخابگر کالا ---------------- */

function ProductPicker({
  products,
  label,
  onSelect,
}: {
  products: Product[];
  label: string;
  onSelect: (p: Product) => void;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return products;
    return products.filter(
      (p) => p.name.toLowerCase().includes(s) || p.code.toLowerCase().includes(s)
    );
  }, [products, q]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-label="انتخاب کالا"
          className="h-9 w-full justify-between gap-2 font-normal"
        >
          <span className={cn("truncate text-xs", !label && "text-muted-foreground")}>
            {label || "انتخاب کالا..."}
          </span>
          <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72 p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput value={q} onValueChange={setQ} placeholder="جستجو با نام یا بارکد..." />
          <CommandList className="max-h-64">
            {filtered.length === 0 ? (
              <p className="px-3 py-5 text-center text-xs text-muted-foreground">کالایی یافت نشد</p>
            ) : (
              <CommandGroup>
                {filtered.map((p) => (
                  <CommandItem
                    key={p.id}
                    value={`${p.name} ${p.code}`}
                    onSelect={() => {
                      onSelect(p);
                      setOpen(false);
                    }}
                  >
                    <PackagePlus className="ml-1 h-4 w-4 shrink-0 text-brand" />
                    <span className="truncate">{p.name}</span>
                    <span className="mr-auto shrink-0 text-[10px] tabular-nums text-muted-foreground">
                      {faNum(p.purchasePrice)}
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

/* ---------------- صفحه اصلی خرید ---------------- */

export function PurchasesScreen() {
  const purchases = useStore((s) => s.purchases);
  const warehouses = useStore((s) => s.warehouses);
  const profile = useStore((s) => s.profile);
  const newPurchaseOpen = useStore((s) => s.newPurchaseOpen);
  const consumeNewPurchase = useStore((s) => s.consumeNewPurchase);
  const deletePurchase = useStore((s) => s.deletePurchase);
  const currency = profile.currency;

  const [query, setQuery] = useState("");
  const [chip, setChip] = useState<"all" | "debt" | "settled">("all");
  const [editorOpen, setEditorOpen] = useState(false);
  const [draft, setDraft] = useState<Purchase | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [paymentTargetId, setPaymentTargetId] = useState<string | null>(null);
  const [previewTargetId, setPreviewTargetId] = useState<string | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  /* ابطال سند خرید */
  const voidPurchase = useStore((s) => s.voidPurchase);
  const savePurchaseStore = useStore((s) => s.savePurchase);
  const purchaseStart = useStore((s) => s.profile.purchaseStart);
  const [voidTargetId, setVoidTargetId] = useState<string | null>(null);
  const [voidReason, setVoidReason] = useState("");
  const voidTarget = purchases.find((p) => p.id === voidTargetId) ?? null;

  const paymentTarget = useMemo(
    () => purchases.find((p) => p.id === paymentTargetId) ?? null,
    [purchases, paymentTargetId]
  );
  const previewTarget = useMemo(
    () => purchases.find((p) => p.id === previewTargetId) ?? null,
    [purchases, previewTargetId]
  );
  const deleteTarget = useMemo(
    () => purchases.find((p) => p.id === deleteTargetId) ?? null,
    [purchases, deleteTargetId]
  );

  /* شماره بعدی فاکتور خرید — همیشه بزرگ‌تر از شماره‌های موجود و purchaseStart */
  const nextNumber = useMemo(() => {
    const nums = purchases.map((p) => parseInt(p.number, 10)).filter((n) => !Number.isNaN(n));
    const candidate = Math.max(0, ...nums) + 1;
    return candidate < (profile.purchaseStart || 1)
      ? String(profile.purchaseStart || 1)
      : String(candidate);
  }, [purchases, profile.purchaseStart]);

  const makeDraft = useCallback((): Purchase => {
    return {
      id: crypto.randomUUID(),
      number: nextNumber,
      supplierId: null,
      supplierName: "",
      supplierPhone: "",
      warehouseId: warehouses.find((w) => w.isDefault)?.id ?? warehouses[0]?.id ?? "",
      items: [],
      discountType: "amount",
      discountValue: 0,
      taxEnabled: false,
      taxRate: profile.taxRate,
      shipping: 0,
      payments: [],
      issueDate: new Date().setHours(0, 0, 0, 0),
      dueDate: null,
      note: "",
      updateCost: true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
  }, [nextNumber, warehouses, profile.taxRate]);

  /* کلید میان‌بر «خرید جدید» از داشبورد یا ناوبری */
  useEffect(() => {
    if (!newPurchaseOpen) return;
    consumeNewPurchase();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- ریست فرم هنگام باز شدن دیالوگ/واکنش به فلگ فروشگاه
    setEditingId(null);
    setDraft(makeDraft());
    setEditorOpen(true);
  }, [newPurchaseOpen, consumeNewPurchase, makeDraft]);

  const openNew = () => {
    setEditingId(null);
    setDraft(makeDraft());
    setEditorOpen(true);
  };

  const openEdit = (p: Purchase) => {
    setEditingId(p.id);
    setDraft({
      ...p,
      items: p.items.map((it) => ({ ...it })),
      payments: p.payments.map((pay) => ({ ...pay })),
    });
    setEditorOpen(true);
  };

  const updateDraft = useCallback((fn: (d: Purchase) => Purchase) => {
    setDraft((d) => (d ? fn(d) : d));
  }, []);

  const stats = useMemo(() => {
    let total = 0;
    let paid = 0;
    let debt = 0;
    let debtCount = 0;
    for (const p of purchases) {
      total += purchaseDocTotals(p).total;
      paid += paidTotal(p);
      const rem = purchaseRemainingOf(p);
      debt += rem;
      if (rem > 0) debtCount += 1;
    }
    return { count: purchases.length, total, paid, debt, debtCount };
  }, [purchases]);

  const filtered = useMemo(() => {
    const q = query.trim();
    const qd = toEnDigits(q);
    return [...purchases]
      .filter((p) => {
        const rem = purchaseRemainingOf(p);
        if (chip === "debt" && rem <= 0) return false;
        if (chip === "settled" && rem > 0) return false;
        if (!q) return true;
        return p.number.includes(qd) || p.supplierName.includes(q);
      })
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [purchases, query, chip]);

  return (
    <div>
      <PageHeader
        title="خرید و فاکتور خرید"
        icon={ShoppingCart}
        actions={
          <Button onClick={openNew} className="gap-1.5">
            <Plus className="h-4 w-4" />
            فاکتور خرید جدید
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="تعداد خرید"
          value={faNum(stats.count)}
          hint="همه فاکتورهای خرید ثبت‌شده"
          icon={FileText}
          tone="brand"
        />
        <StatCard label="جمع کل خرید" value={fmtMoney(stats.total, currency)} icon={Coins} tone="brand" />
        <StatCard label="پرداخت‌شده" value={fmtMoney(stats.paid, currency)} icon={HandCoins} tone="success" />
        <StatCard
          label="مانده بدهی به تأمین‌کنندگان"
          value={fmtMoney(stats.debt, currency)}
          icon={Wallet}
          tone={stats.debt > 0 ? "danger" : "neutral"}
        />
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="جستجوی شماره یا تأمین‌کننده..."
          className="w-full sm:w-72"
        />
        <div className="flex flex-wrap items-center gap-2">
          <Chip active={chip === "all"} onClick={() => setChip("all")} count={purchases.length}>
            همه
          </Chip>
          <Chip active={chip === "debt"} onClick={() => setChip("debt")} count={stats.debtCount}>
            بدهکار
          </Chip>
          <Chip
            active={chip === "settled"}
            onClick={() => setChip("settled")}
            count={purchases.length - stats.debtCount}
          >
            تسویه شده
          </Chip>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="mt-5">
          {purchases.length === 0 ? (
            <EmptyState
              icon={ShoppingCart}
              title="هنوز خریدی ثبت نشده است"
              desc="اولین فاکتور خرید را ثبت کنید؛ رسید انبار و تراکنش‌های صندوق به‌صورت خودکار مدیریت می‌شوند."
              action={
                <Button onClick={openNew} className="gap-1.5">
                  <Plus className="h-4 w-4" />
                  ثبت اولین خرید
                </Button>
              }
            />
          ) : (
            <EmptyState title="موردی یافت نشد" desc="عبارت جستجو یا فیلتر را تغییر دهید." />
          )}
        </div>
      ) : (
        <div className="mt-5 overflow-x-auto rounded-2xl border bg-card">
          <Table className="min-w-[980px]">
            <TableHeader>
              <TableRow className="bg-muted/50 hover:bg-muted/50">
                <TableHead>شماره</TableHead>
                <TableHead>تاریخ</TableHead>
                <TableHead>تأمین‌کننده</TableHead>
                <TableHead>انبار</TableHead>
                <TableHead>اقلام</TableHead>
                <TableHead className="text-left">مبلغ نهایی</TableHead>
                <TableHead className="text-left">پرداخت‌شده</TableHead>
                <TableHead className="text-left">مانده</TableHead>
                <TableHead>وضعیت</TableHead>
                <TableHead className="text-left">عملیات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((p) => {
                const total = purchaseDocTotals(p).total;
                const paid = paidTotal(p);
                const rem = purchaseRemainingOf(p);
                const state: PaymentState = rem <= 0 ? "paid" : paid > 0 ? "partial" : "pending";
                const summary = p.items.map((it) => `${it.name} ×${faNum(it.qty)}`).join(" | ");
                const whName = warehouses.find((w) => w.id === p.warehouseId)?.name ?? "—";
                return (
                  <TableRow key={p.id} className={cn(p.status === "voided" && "opacity-55")}>
                    <TableCell className="whitespace-nowrap font-extrabold tabular-nums">
                      <div className="flex items-center gap-1.5">
                        {faNum(parseInt(p.number, 10) || 0)}
                        {p.status === "voided" && (
                          <Badge variant="secondary" className="border border-destructive/30 bg-destructive/10 text-[10px] font-bold text-destructive">
                            ابطال‌شده
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap tabular-nums">{faDate(p.issueDate)}</TableCell>
                    <TableCell className="max-w-[160px]">
                      <span className="block truncate font-bold">
                        {p.supplierName.trim() || "بدون تأمین‌کننده"}
                      </span>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">{whName}</TableCell>
                    <TableCell className="max-w-[220px]">
                      <span className="block truncate text-xs text-muted-foreground" title={summary}>
                        {summary || "—"}
                      </span>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-left font-bold tabular-nums">
                      {fmtMoney(total, currency)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-left tabular-nums text-success">
                      {fmtMoney(paid, currency)}
                    </TableCell>
                    <TableCell
                      className={cn(
                        "whitespace-nowrap text-left font-bold tabular-nums",
                        rem > 0 ? "text-danger-text" : "text-muted-foreground"
                      )}
                    >
                      {fmtMoney(rem, currency)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge state={state} />
                    </TableCell>
                    <TableCell className="text-left">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`عملیات خرید ${p.number}`}
                            className="h-8 w-8"
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start" className="w-44">
                          <DropdownMenuItem className="gap-2" onClick={() => setPreviewTargetId(p.id)}>
                            <Eye className="h-4 w-4" />
                            مشاهده و چاپ
                          </DropdownMenuItem>
                          {p.status !== "voided" && (
                            <>
                              <DropdownMenuItem className="gap-2" onClick={() => openEdit(p)}>
                                <Pencil className="h-4 w-4" />
                                ویرایش
                              </DropdownMenuItem>
                              <DropdownMenuItem className="gap-2" onClick={() => setPaymentTargetId(p.id)}>
                                <Wallet className="h-4 w-4" />
                                ثبت پرداخت
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                className="gap-2 text-danger-text focus:text-danger-text"
                                onClick={() => {
                                  setVoidTargetId(p.id);
                                  setVoidReason("");
                                }}
                              >
                                <Ban className="h-4 w-4" />
                                ابطال سند…
                              </DropdownMenuItem>
                            </>
                          )}
                          {p.status === "voided" && (
                            <>
                              <DropdownMenuItem
                                className="gap-2 text-danger-text focus:text-danger-text"
                                onClick={() => setDeleteTargetId(p.id)}
                              >
                                <Trash2 className="h-4 w-4" />
                                حذف نهایی سند ابطالی
                              </DropdownMenuItem>
                            </>
                          )}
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

      {draft && (
        <PurchaseEditorDialog
          open={editorOpen}
          draft={draft}
          editingId={editingId}
          updateDraft={updateDraft}
          onClose={() => {
            setEditorOpen(false);
            setDraft(null);
          }}
        />
      )}

      {paymentTarget && (
        <PurchasePaymentDialog
          purchase={paymentTarget}
          onClose={() => setPaymentTargetId(null)}
        />
      )}

      {previewTarget && (
        <PurchasePreviewDialog purchase={previewTarget} onClose={() => setPreviewTargetId(null)} />
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(o) => {
          if (!o) setDeleteTargetId(null);
        }}
        title={`حذف نهایی سند ابطالی ${deleteTarget?.number ?? ""}`}
        message="این سند قبلاً ابطال شده و اثر مالی ندارد؛ سند ابطالی از فهرست خریدها حذف می‌شود. سندهای فعال قابل حذف نیستند."
        onConfirm={() => {
          if (!deleteTarget) return;
          const res = deletePurchase(deleteTarget.id);
          if (res.ok) {
            toast.success(`سند ابطالی خرید ${deleteTarget.number} حذف شد`);
          } else {
            toast.error(res.error ?? "حذف ممکن نشد");
          }
          setDeleteTargetId(null);
        }}
      />

      {/* دیالوگ ابطال سند خرید */}
      <Dialog open={voidTargetId !== null} onOpenChange={(o) => { if (!o) { setVoidTargetId(null); setVoidReason(""); } }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <Ban className="h-5 w-5" />
              ابطال فاکتور خرید {voidTarget ? voidTarget.number : ""}
            </DialogTitle>
            <DialogDescription>
              با ابطال خرید، کالاهای دریافت‌شده از انبار برداشت می‌شوند و تراکنش‌های پرداخت با سند معکوس لغو می‌شوند. خود سند با نشان «ابطال‌شده» بایگانی می‌ماند.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="void-purchase-reason">دلیل ابطال</Label>
            <Input
              id="void-purchase-reason"
              value={voidReason}
              onChange={(e) => setVoidReason(e.target.value)}
              placeholder="مثلاً: مغایرت با فاکتور تأمین‌کننده"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setVoidTargetId(null); setVoidReason(""); }}>
              انصراف
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (!voidTarget) return;
                const res = voidPurchase(voidTarget.id, voidReason);
                if (res.ok) {
                  toast.success(`خرید ${voidTarget.number} ابطال شد`);
                } else {
                  toast.error(res.error ?? "ابطال ممکن نشد");
                }
                setVoidTargetId(null);
                setVoidReason("");
              }}
            >
              ابطال سند
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ---------------- دیالوگ ویرایش/ثبت خرید ---------------- */

function PurchaseEditorDialog({
  open,
  draft,
  editingId,
  updateDraft,
  onClose,
}: {
  open: boolean;
  draft: Purchase;
  editingId: string | null;
  updateDraft: (fn: (d: Purchase) => Purchase) => void;
  onClose: () => void;
}) {
  const suppliers = useStore((s) => s.suppliers);
  const products = useStore((s) => s.products);
  const warehouses = useStore((s) => s.warehouses);
  const accounts = useStore((s) => s.accounts);
  const purchases = useStore((s) => s.purchases);
  const profile = useStore((s) => s.profile);
  const addSupplier = useStore((s) => s.addSupplier);
  const savePurchase = useStore((s) => s.savePurchase);
  const currency = profile.currency;

  const [quickSupplierOpen, setQuickSupplierOpen] = useState(false);
  const [qName, setQName] = useState("");
  const [qPhone, setQPhone] = useState("");

  const patch = useCallback(
    (p: Partial<Purchase>) => updateDraft((d) => ({ ...d, ...p })),
    [updateDraft]
  );

  const patchItem = useCallback(
    (id: string, p: Partial<PurchaseItem>) =>
      updateDraft((d) => ({
        ...d,
        items: d.items.map((it) => (it.id === id ? { ...it, ...p } : it)),
      })),
    [updateDraft]
  );

  const removeItem = useCallback(
    (id: string) => updateDraft((d) => ({ ...d, items: d.items.filter((it) => it.id !== id) })),
    [updateDraft]
  );

  const addProductRow = useCallback(
    () =>
      updateDraft((d) => ({
        ...d,
        items: [
          ...d.items,
          { id: crypto.randomUUID(), productId: "", name: "", qty: 1, unit: "عدد", unitCost: 0, total: 0 },
        ],
      })),
    [updateDraft]
  );

  const addManualRow = useCallback(
    () =>
      updateDraft((d) => ({
        ...d,
        items: [
          ...d.items,
          { id: crypto.randomUUID(), productId: null, name: "", qty: 1, unit: "عدد", unitCost: 0, total: 0 },
        ],
      })),
    [updateDraft]
  );

  const patchPayment = useCallback(
    (id: string, p: Partial<Payment>) =>
      updateDraft((d) => ({
        ...d,
        payments: d.payments.map((pay) => (pay.id === id ? { ...pay, ...p } : pay)),
      })),
    [updateDraft]
  );

  const removePayment = useCallback(
    (id: string) => updateDraft((d) => ({ ...d, payments: d.payments.filter((pay) => pay.id !== id) })),
    [updateDraft]
  );

  const addPaymentRow = useCallback(
    () =>
      updateDraft((d) => ({
        ...d,
        payments: [
          ...d.payments,
          {
            id: crypto.randomUUID(),
            method: "cash" as PayMethod,
            amount: 0,
            accountId: null,
            date: new Date().setHours(0, 0, 0, 0),
            note: "",
          },
        ],
      })),
    [updateDraft]
  );

  const selectSupplier = useCallback(
    (s: Supplier | null) =>
      updateDraft((d) => ({
        ...d,
        supplierId: s?.id ?? null,
        supplierName: s?.name ?? "",
        supplierPhone: s?.phone ?? "",
      })),
    [updateDraft]
  );

  const quickAddSupplier = () => {
    if (qName.trim().length < 2) {
      toast.error("نام تأمین‌کننده باید حداقل ۲ نویسه باشد");
      return;
    }
    addSupplier({ name: qName.trim(), phone: qPhone.trim(), address: "", sheba: "", note: "" });
    const created =
      useStore
        .getState()
        .suppliers.find((s) => s.name === qName.trim() && s.phone === qPhone.trim()) ?? null;
    selectSupplier(created);
    setQuickSupplierOpen(false);
    setQName("");
    setQPhone("");
    toast.success("تأمین‌کننده جدید ثبت و انتخاب شد");
  };

  const sortedProducts = useMemo(
    () => [...products].sort((a, b) => a.name.localeCompare(b.name, "fa")),
    [products]
  );

  /* شماره پیشنهادی بعدی — فقط برای placeholder و کنترل تکراری بودن */
  const nextNumber = useMemo(() => {
    const nums = purchases.map((p) => parseInt(p.number, 10)).filter((n) => !Number.isNaN(n));
    const candidate = Math.max(0, ...nums) + 1;
    return candidate < (profile.purchaseStart || 1)
      ? String(profile.purchaseStart || 1)
      : String(candidate);
  }, [purchases, profile.purchaseStart]);

  const totals = purchaseDocTotals(draft);
  const paid = paidTotal(draft);
  const remaining = Math.max(0, totals.total - paid);
  const selectedSupplier =
    draft.supplierId ? suppliers.find((s) => s.id === draft.supplierId) ?? null : null;
  const duplicateNumber = purchases.some(
    (p) => p.id !== editingId && p.number === draft.number.trim()
  );

  const payFull = () => {
    if (remaining <= 0) {
      toast.error("مبلغی برای پرداخت باقی نمانده است");
      return;
    }
    updateDraft((d) => ({
      ...d,
      payments: [
        ...d.payments,
        {
          id: crypto.randomUUID(),
          method: "cash" as PayMethod,
          amount: remaining,
          accountId: null,
          date: new Date().setHours(0, 0, 0, 0),
          note: "پرداخت کامل",
        },
      ],
    }));
  };

  const save = () => {
    if (!draft.number.trim()) {
      toast.error("شماره فاکتور خرید را وارد کنید");
      return;
    }
    if (duplicateNumber) {
      toast.error("این شماره فاکتور قبلاً برای خرید دیگری استفاده شده است");
      return;
    }
    if (draft.items.length === 0) {
      toast.error("حداقل یک قلم کالا به خرید اضافه کنید");
      return;
    }
    const invalid = draft.items.find((it) => !it.name.trim() || it.qty <= 0);
    if (invalid) {
      toast.error("نام و مقدار همه اقلام باید کامل و بزرگ‌تر از صفر باشد");
      return;
    }
    const doc: Purchase = {
      ...draft,
      number: draft.number.trim(),
      supplierName: draft.supplierName.trim(),
      supplierPhone: draft.supplierPhone.trim(),
      items: draft.items.map((it) => ({
        ...it,
        name: it.name.trim(),
        total: Math.max(0, Math.round(it.qty * it.unitCost)),
      })),
      payments: draft.payments.filter((pay) => pay.amount > 0),
      note: draft.note.trim(),
      updatedAt: Date.now(),
    };
    savePurchase(doc);
    toast.success(`خرید ${doc.number} ذخیره شد — رسید انبار خودکار ثبت شد`);
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>
            {editingId ? `ویرایش فاکتور خرید ${draft.number}` : "فاکتور خرید جدید"}
          </DialogTitle>
          <DialogDescription>
            با ذخیره سند، رسید ورود کالا به انبار و تراکنش‌های پرداخت صندوق به‌صورت خودکار ثبت می‌شود.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* مشخصات سند */}
          <SectionCard title="مشخصات سند" icon={FileText}>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="purchase-number">شماره فاکتور</Label>
                <Input
                  id="purchase-number"
                  dir="ltr"
                  value={draft.number}
                  onChange={(e) => patch({ number: toEnDigits(e.target.value).replace(/\D/g, "") })}
                  className="text-left tabular-nums"
                  placeholder={nextNumber}
                />
                {draft.number.trim() && duplicateNumber && (
                  <p className="text-[11px] font-bold text-danger-text">
                    این شماره قبلاً برای فاکتور دیگری استفاده شده است
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label>تأمین‌کننده</Label>
                <SupplierPicker
                  suppliers={suppliers}
                  value={selectedSupplier}
                  onChange={selectSupplier}
                  onQuickAdd={() => setQuickSupplierOpen(true)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>انبار</Label>
                <Select value={draft.warehouseId} onValueChange={(v) => patch({ warehouseId: v })}>
                  <SelectTrigger className="h-10">
                    <SelectValue placeholder="انتخاب انبار" />
                  </SelectTrigger>
                  <SelectContent>
                    {warehouses.map((w) => (
                      <SelectItem key={w.id} value={w.id}>
                        {w.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>تاریخ خرید</Label>
                  <JalaliDatePicker
                    value={draft.issueDate}
                    onChange={(v) => {
                      if (v !== null) patch({ issueDate: v });
                    }}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>سررسید</Label>
                  <JalaliDatePicker
                    value={draft.dueDate}
                    clearable
                    placeholder="بدون سررسید"
                    onChange={(v) => patch({ dueDate: v })}
                  />
                </div>
              </div>
            </div>
          </SectionCard>

          {/* اقلام خرید */}
          <SectionCard
            title="اقلام خرید"
            icon={PackagePlus}
            actions={
              <div className="flex gap-2">
                <Button size="sm" variant="outline" className="h-8 gap-1 text-xs" onClick={addProductRow}>
                  <Plus className="h-3.5 w-3.5" />
                  افزودن کالا
                </Button>
                <Button size="sm" variant="outline" className="h-8 gap-1 text-xs" onClick={addManualRow}>
                  <Plus className="h-3.5 w-3.5" />
                  آیتم دستی
                </Button>
              </div>
            }
          >
            {draft.items.length === 0 ? (
              <p className="rounded-xl border border-dashed p-4 text-center text-xs text-muted-foreground">
                هنوز قلمی اضافه نشده است — با دکمه‌های بالا کالا انتخاب کنید یا آیتم دستی بسازید.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-xl border">
                <Table className="min-w-[760px]">
                  <TableHeader>
                    <TableRow className="bg-muted/50 hover:bg-muted/50">
                      <TableHead>کالا</TableHead>
                      <TableHead className="w-20 text-center">مقدار</TableHead>
                      <TableHead className="w-20 text-center">واحد</TableHead>
                      <TableHead className="w-40 text-left">بهای واحد</TableHead>
                      <TableHead className="w-40 text-left">جمع</TableHead>
                      <TableHead className="w-10" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {draft.items.map((it) => {
                      const rowTotal = Math.max(0, Math.round(it.qty * it.unitCost));
                      return (
                        <TableRow key={it.id}>
                          <TableCell>
                            {it.productId === null ? (
                              <Input
                                value={it.name}
                                onChange={(e) => patchItem(it.id, { name: e.target.value })}
                                placeholder="نام آیتم دستی"
                                aria-label="نام آیتم دستی"
                                className="h-9"
                              />
                            ) : (
                              <ProductPicker
                                products={sortedProducts}
                                label={it.name}
                                onSelect={(p) =>
                                  patchItem(it.id, {
                                    productId: p.id,
                                    name: p.name,
                                    unit: p.unit,
                                    unitCost: p.purchasePrice,
                                  })
                                }
                              />
                            )}
                          </TableCell>
                          <TableCell className="text-center">
                            <QtyInput
                              value={it.qty}
                              onChange={(n) => patchItem(it.id, { qty: n })}
                              className="h-9"
                            />
                          </TableCell>
                          <TableCell className="text-center text-xs text-muted-foreground">
                            {it.unit}
                          </TableCell>
                          <TableCell>
                            <MoneyInput
                              value={it.unitCost}
                              onChange={(n) => patchItem(it.id, { unitCost: n })}
                              className="h-9"
                            />
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-left font-bold tabular-nums">
                            {fmtMoney(rowTotal, currency)}
                          </TableCell>
                          <TableCell>
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`حذف قلم ${it.name || "بدون نام"}`}
                              onClick={() => removeItem(it.id)}
                              className="h-8 w-8 text-danger-text hover:text-danger-text"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </SectionCard>

          {/* تخفیف، مالیات و ارسال */}
          <SectionCard title="تخفیف، مالیات و ارسال" icon={Coins}>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div className="space-y-1.5">
                <Label>تخفیف کل</Label>
                <div className="flex gap-2">
                  <Select
                    value={draft.discountType}
                    onValueChange={(v) => patch({ discountType: v as DiscountType })}
                  >
                    <SelectTrigger className="h-10 w-24 shrink-0">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="amount">مبلغ</SelectItem>
                      <SelectItem value="percent">درصد</SelectItem>
                    </SelectContent>
                  </Select>
                  <MoneyInput
                    value={draft.discountValue}
                    onChange={(n) => patch({ discountValue: n })}
                    className="flex-1"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="purchase-tax-switch">مالیات</Label>
                <div className="flex h-10 items-center gap-2 rounded-md border bg-background px-3">
                  <Switch
                    id="purchase-tax-switch"
                    checked={draft.taxEnabled}
                    onCheckedChange={(v) => patch({ taxEnabled: v })}
                  />
                  <span className="text-xs text-muted-foreground">
                    {draft.taxEnabled ? "فعال" : "غیرفعال"}
                  </span>
                  {draft.taxEnabled && (
                    <div className="mr-auto flex items-center gap-1">
                      <MoneyInput
                        value={draft.taxRate}
                        onChange={(n) => patch({ taxRate: n })}
                        className="h-8 w-24"
                      />
                      <span className="text-xs text-muted-foreground">٪</span>
                    </div>
                  )}
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>هزینه ارسال</Label>
                <MoneyInput value={draft.shipping} onChange={(n) => patch({ shipping: n })} />
              </div>
            </div>
            <Separator className="my-4" />
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold">به‌روزرسانی قیمت خرید کالاها با این خرید</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  بهای واحد اقلام، به‌عنوان قیمت خرید جدید کالا در پایگاه کالا ثبت می‌شود.
                </p>
              </div>
              <Switch
                checked={draft.updateCost}
                onCheckedChange={(v) => patch({ updateCost: v })}
                aria-label="به‌روزرسانی قیمت خرید کالاها"
              />
            </div>
          </SectionCard>

          {/* خلاصه زنده */}
          <SectionCard title="خلاصه سند" icon={ClipboardList}>
            <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
              <SummaryRow label="جمع اقلام" value={fmtMoney(totals.itemsGross, currency)} />
              <SummaryRow label="تخفیف" value={fmtMoney(totals.invoiceDiscount, currency)} />
              <SummaryRow label="مالیات" value={fmtMoney(totals.tax, currency)} />
              <SummaryRow label="هزینه ارسال" value={fmtMoney(totals.shipping, currency)} />
              <SummaryRow label="مبلغ نهایی" value={fmtMoney(totals.total, currency)} strong />
              <SummaryRow label="پرداخت‌شده" value={fmtMoney(paid, currency)} tone="success" />
              <SummaryRow
                label="مانده"
                value={fmtMoney(remaining, currency)}
                tone={remaining > 0 ? "danger" : "success"}
              />
              <SummaryRow label="تعداد اقلام" value={`${faNum(draft.items.length)} قلم`} />
            </div>
          </SectionCard>

          {/* پرداخت‌ها */}
          <SectionCard
            title="پرداخت‌ها"
            icon={Wallet}
            actions={
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" className="h-8 gap-1 text-xs" onClick={payFull}>
                  <HandCoins className="h-3.5 w-3.5" />
                  پرداخت کامل
                </Button>
                <Button size="sm" variant="outline" className="h-8 gap-1 text-xs" onClick={addPaymentRow}>
                  <Plus className="h-3.5 w-3.5" />
                  افزودن پرداخت
                </Button>
              </div>
            }
          >
            {draft.payments.length === 0 ? (
              <p className="rounded-xl border border-dashed p-3 text-center text-xs text-muted-foreground">
                پرداختی ثبت نشده است — مانده این خرید پس از ذخیره، بدهی به تأمین‌کننده محاسبه می‌شود.
              </p>
            ) : (
              <div className="space-y-2">
                {draft.payments.map((pay) => (
                  <div key={pay.id} className="rounded-xl border p-3">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                      <div className="space-y-1">
                        <Label className="text-[11px] text-muted-foreground">روش پرداخت</Label>
                        <Select
                          value={pay.method}
                          onValueChange={(v) => patchPayment(pay.id, { method: v as PayMethod })}
                        >
                          <SelectTrigger className="h-9">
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
                      <div className="space-y-1">
                        <Label className="text-[11px] text-muted-foreground">مبلغ</Label>
                        <MoneyInput
                          value={pay.amount}
                          onChange={(n) => patchPayment(pay.id, { amount: n })}
                          className="h-9"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[11px] text-muted-foreground">تاریخ</Label>
                        <JalaliDatePicker
                          value={pay.date}
                          onChange={(v) => patchPayment(pay.id, { date: v ?? Date.now() })}
                          className="h-9"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[11px] text-muted-foreground">حساب</Label>
                        <Select
                          value={pay.accountId ?? "none"}
                          onValueChange={(v) => patchPayment(pay.id, { accountId: v === "none" ? null : v })}
                        >
                          <SelectTrigger className="h-9">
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
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <Input
                        value={pay.note}
                        onChange={(e) => patchPayment(pay.id, { note: e.target.value })}
                        placeholder="توضیح پرداخت (اختیاری)"
                        aria-label="توضیح پرداخت"
                        className="h-9"
                      />
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="حذف پرداخت"
                        onClick={() => removePayment(pay.id)}
                        className="h-9 w-9 shrink-0 text-danger-text hover:text-danger-text"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>

          {/* توضیحات */}
          <SectionCard title="توضیحات" icon={StickyNote}>
            <Textarea
              value={draft.note}
              onChange={(e) => patch({ note: e.target.value })}
              rows={3}
              placeholder="یادداشت داخلی برای این خرید..."
              aria-label="توضیحات خرید"
            />
          </SectionCard>
        </div>

        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="outline" onClick={onClose}>
            انصراف
          </Button>
          <Button onClick={save} className="gap-1.5">
            <PackagePlus className="h-4 w-4" />
            {editingId ? "ذخیره تغییرات" : "ذخیره خرید"}
          </Button>
        </DialogFooter>

        {/* دیالوگ سریع افزودن تأمین‌کننده */}
        <Dialog open={quickSupplierOpen} onOpenChange={setQuickSupplierOpen}>
          <DialogContent className="sm:max-w-sm">
            <DialogHeader>
              <DialogTitle>تأمین‌کننده جدید</DialogTitle>
              <DialogDescription>
                پس از ثبت، تأمین‌کننده به‌صورت خودکار روی این فاکتور انتخاب می‌شود.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="quick-supplier-name">نام تأمین‌کننده</Label>
                <Input
                  id="quick-supplier-name"
                  value={qName}
                  onChange={(e) => setQName(e.target.value)}
                  placeholder="مثلاً پخش پارس"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="quick-supplier-phone">شماره تماس</Label>
                <Input
                  id="quick-supplier-phone"
                  dir="ltr"
                  value={qPhone}
                  onChange={(e) => setQPhone(e.target.value)}
                  placeholder="09123456789"
                  className="text-left tabular-nums"
                />
              </div>
            </div>
            <DialogFooter className="gap-2 sm:gap-2">
              <Button variant="outline" onClick={() => setQuickSupplierOpen(false)}>
                انصراف
              </Button>
              <Button onClick={quickAddSupplier}>ثبت و انتخاب</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </DialogContent>
    </Dialog>
  );
}

/* ---------------- دیالوگ پرداخت‌های خرید ---------------- */

function PurchasePaymentDialog({ purchase, onClose }: { purchase: Purchase; onClose: () => void }) {
  const savePurchase = useStore((s) => s.savePurchase);
  const accounts = useStore((s) => s.accounts);
  const currency = useStore((s) => s.profile.currency);

  const [method, setMethod] = useState<PayMethod>("cash");
  const [amount, setAmount] = useState(0);
  const [date, setDate] = useState<number>(() => new Date().setHours(0, 0, 0, 0));
  const [accountId, setAccountId] = useState<string | null>(null);
  const [note, setNote] = useState("");

  const totals = purchaseDocTotals(purchase);
  const paid = paidTotal(purchase);
  const remaining = Math.max(0, totals.total - paid);

  const commit = (payments: Payment[], msg: string) => {
    savePurchase({ ...purchase, payments, updatedAt: Date.now() });
    toast.success(msg);
  };

  const addPayment = () => {
    if (amount <= 0) {
      toast.error("مبلغ پرداخت را وارد کنید");
      return;
    }
    commit(
      [
        ...purchase.payments,
        { id: crypto.randomUUID(), method, amount, accountId, date, note: note.trim() },
      ],
      "پرداخت ثبت شد و در صندوق ثبت گردید"
    );
    setMethod("cash");
    setAmount(0);
    setAccountId(null);
    setNote("");
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>پرداخت‌های خرید {purchase.number}</DialogTitle>
          <DialogDescription>
            پرداخت‌های این خرید به‌صورت خودکار با تراکنش‌های صندوق همگام می‌شوند.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <SummaryRow label="مبلغ نهایی" value={fmtMoney(totals.total, currency)} />
          <SummaryRow label="پرداخت‌شده" value={fmtMoney(paid, currency)} tone="success" />
          <SummaryRow
            label="مانده"
            value={fmtMoney(remaining, currency)}
            tone={remaining > 0 ? "danger" : "success"}
          />
        </div>

        <div className="space-y-2">
          {purchase.payments.length === 0 ? (
            <p className="rounded-xl border border-dashed p-3 text-center text-xs text-muted-foreground">
              هنوز پرداختی برای این خرید ثبت نشده است.
            </p>
          ) : (
            purchase.payments.map((pay) => (
              <div
                key={pay.id}
                className="flex items-center justify-between gap-3 rounded-xl border px-3 py-2"
              >
                <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                  <Badge variant="secondary" className="border-transparent bg-tint font-bold text-brand">
                    {PAY_METHOD_LABEL[pay.method]}
                  </Badge>
                  <span className="font-bold tabular-nums">{fmtMoney(pay.amount, currency)}</span>
                  <span className="tabular-nums text-muted-foreground">{faDate(pay.date)}</span>
                  <span className="text-muted-foreground">
                    {accounts.find((a) => a.id === pay.accountId)?.name ?? "بدون حساب"}
                  </span>
                  {pay.note && <span className="truncate text-muted-foreground">({pay.note})</span>}
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="حذف پرداخت"
                  onClick={() => commit(
                    purchase.payments.filter((x) => x.id !== pay.id),
                    "پرداخت حذف شد"
                  )}
                  className="h-8 w-8 shrink-0 text-danger-text hover:text-danger-text"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))
          )}
        </div>

        <Separator />

        <div className="space-y-3">
          <p className="text-sm font-extrabold">ثبت پرداخت جدید</p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>روش پرداخت</Label>
              <Select value={method} onValueChange={(v) => setMethod(v as PayMethod)}>
                <SelectTrigger className="h-10">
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
              <Label>مبلغ</Label>
              <MoneyInput value={amount} onChange={setAmount} />
            </div>
            <div className="space-y-1.5">
              <Label>تاریخ</Label>
              <JalaliDatePicker value={date} onChange={(v) => setDate(v ?? Date.now())} />
            </div>
            <div className="space-y-1.5">
              <Label>حساب</Label>
              <Select value={accountId ?? "none"} onValueChange={(v) => setAccountId(v === "none" ? null : v)}>
                <SelectTrigger className="h-10">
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
          </div>
          <div className="space-y-1.5">
            <Label>توضیح</Label>
            <Input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="توضیح پرداخت (اختیاری)"
            />
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="outline" onClick={onClose}>
            بستن
          </Button>
          <Button onClick={addPayment} className="gap-1.5">
            <HandCoins className="h-4 w-4" />
            ثبت پرداخت
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ---------------- برگه چاپی فاکتور خرید ---------------- */

function PaperRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between rounded-md border border-neutral-200 px-3 py-1.5 text-xs">
      <span className="text-neutral-600">{label}</span>
      <span className="font-bold tabular-nums">{value}</span>
    </div>
  );
}

function PurchasePaper({ purchase }: { purchase: Purchase }) {
  const profile = useStore((s) => s.profile);
  const warehouses = useStore((s) => s.warehouses);
  const currency = profile.currency;
  const totals = purchaseDocTotals(purchase);
  const paid = paidTotal(purchase);
  const remaining = purchaseRemainingOf(purchase);
  const whName = warehouses.find((w) => w.id === purchase.warehouseId)?.name ?? "—";

  return (
    <div id="purchase-paper" className="mx-auto max-w-[820px]">
      <div id="invoice-paper" className="rounded-xl bg-white p-6 text-black md:p-8">
        {/* سربرگ */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-neutral-200 pb-4">
          <div>
            <p className="text-lg font-black">{profile.businessName || profile.name || "فروشگاه من"}</p>
            <p className="mt-1 text-[11px] text-neutral-500">
              {[profile.businessPhone, profile.businessAddress].filter(Boolean).join(" — ") || "—"}
            </p>
          </div>
          <div className="text-left text-[11px] leading-5 text-neutral-600">
            <p>
              شماره: <span className="font-bold tabular-nums">{faNum(parseInt(purchase.number, 10) || 0)}</span>
            </p>
            <p>
              تاریخ: <span className="font-bold">{faDate(purchase.issueDate)}</span>
            </p>
          </div>
        </div>

        {/* نوار عنوان */}
        <div className="mt-4 rounded-lg bg-[#0F8A6B] px-4 py-2 text-center text-sm font-extrabold text-white">
          فاکتور خرید کالا
        </div>

        {/* اطلاعات تأمین‌کننده و سند */}
        <div className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
          <div className="rounded-lg border border-neutral-200 p-3">
            <p className="mb-1 font-bold text-neutral-500">تأمین‌کننده</p>
            <p className="font-bold">{purchase.supplierName.trim() || "بدون تأمین‌کننده"}</p>
            {purchase.supplierPhone && (
              <p dir="ltr" className="mt-0.5 text-neutral-600">
                {purchase.supplierPhone}
              </p>
            )}
          </div>
          <div className="rounded-lg border border-neutral-200 p-3 text-[11px] leading-6">
            <p>
              انبار: <span className="font-bold">{whName}</span>
            </p>
            <p>
              سررسید: <span className="font-bold">{purchase.dueDate ? faDate(purchase.dueDate) : "—"}</span>
            </p>
          </div>
        </div>

        {/* جدول اقلام */}
        <table className="mt-4 w-full border-collapse text-[11px]">
          <thead>
            <tr className="bg-neutral-100">
              <th className="w-10 border border-neutral-300 px-2 py-1.5 font-bold">ردیف</th>
              <th className="border border-neutral-300 px-2 py-1.5 text-right font-bold">شرح کالا</th>
              <th className="w-16 border border-neutral-300 px-2 py-1.5 text-center font-bold">مقدار</th>
              <th className="w-20 border border-neutral-300 px-2 py-1.5 text-center font-bold">واحد</th>
              <th className="w-28 border border-neutral-300 px-2 py-1.5 text-center font-bold">بهای واحد</th>
              <th className="w-28 border border-neutral-300 px-2 py-1.5 text-center font-bold">مبلغ کل</th>
            </tr>
          </thead>
          <tbody>
            {purchase.items.map((it, i) => (
              <tr key={it.id}>
                <td className="border border-neutral-300 px-2 py-1.5 text-center tabular-nums">
                  {faNum(i + 1)}
                </td>
                <td className="border border-neutral-300 px-2 py-1.5">{it.name}</td>
                <td className="border border-neutral-300 px-2 py-1.5 text-center tabular-nums">
                  {faNum(it.qty)}
                </td>
                <td className="border border-neutral-300 px-2 py-1.5 text-center">{it.unit}</td>
                <td className="border border-neutral-300 px-2 py-1.5 text-center tabular-nums">
                  {faNum(it.unitCost)}
                </td>
                <td className="border border-neutral-300 px-2 py-1.5 text-center font-bold tabular-nums">
                  {faNum(it.total)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* مبلغ به حروف و توضیحات — سمت راست، جمع‌ها سمت چپ */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-neutral-200 p-3 text-[11px] leading-6">
            <p className="font-bold text-neutral-500">مبلغ به حروف</p>
            <p className="mt-1">{moneyToPersianWords(totals.total, currency)} تمام</p>
            {purchase.note && (
              <>
                <p className="mt-3 font-bold text-neutral-500">توضیحات</p>
                <p className="mt-1 whitespace-pre-wrap">{purchase.note}</p>
              </>
            )}
          </div>
          <div className="space-y-1.5">
            <PaperRow label="جمع اقلام" value={fmtMoney(totals.itemsGross, currency)} />
            <PaperRow label="تخفیف" value={fmtMoney(totals.invoiceDiscount, currency)} />
            <PaperRow label="مالیات" value={fmtMoney(totals.tax, currency)} />
            <PaperRow label="هزینه ارسال" value={fmtMoney(totals.shipping, currency)} />
            <div className="flex items-center justify-between rounded-md bg-[#0F8A6B] px-3 py-2 text-white">
              <span className="text-xs font-bold">مبلغ نهایی</span>
              <span className="text-sm font-black tabular-nums">{fmtMoney(totals.total, currency)}</span>
            </div>
            <PaperRow label="پرداخت‌شده" value={fmtMoney(paid, currency)} />
            <PaperRow label="مانده" value={fmtMoney(remaining, currency)} />
          </div>
        </div>

        {/* پرداخت‌ها */}
        {purchase.payments.length > 0 && (
          <div className="mt-4">
            <p className="mb-1.5 text-[11px] font-bold text-neutral-500">پرداخت‌ها</p>
            <table className="w-full border-collapse text-[11px]">
              <thead>
                <tr className="bg-neutral-100">
                  <th className="border border-neutral-300 px-2 py-1 font-bold">روش</th>
                  <th className="border border-neutral-300 px-2 py-1 font-bold">مبلغ</th>
                  <th className="border border-neutral-300 px-2 py-1 font-bold">تاریخ</th>
                </tr>
              </thead>
              <tbody>
                {purchase.payments.map((pay) => (
                  <tr key={pay.id}>
                    <td className="border border-neutral-300 px-2 py-1 text-center">
                      {PAY_METHOD_LABEL[pay.method]}
                    </td>
                    <td className="border border-neutral-300 px-2 py-1 text-center tabular-nums">
                      {fmtMoney(pay.amount, currency)}
                    </td>
                    <td className="border border-neutral-300 px-2 py-1 text-center tabular-nums">
                      {faDate(pay.date)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* پانویس */}
        <div className="mt-6 border-t border-neutral-200 pt-3 text-center text-[11px] text-neutral-500">
          {profile.footerThanks || "با تشکر از اعتماد شما"}
        </div>
      </div>
    </div>
  );
}

/* ---------------- دیالوگ پیش‌نمایش و چاپ ---------------- */

function PurchasePreviewDialog({ purchase, onClose }: { purchase: Purchase; onClose: () => void }) {
  return (
    <>
      <Dialog open onOpenChange={(o) => !o && onClose()}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>پیش‌نمایش فاکتور خرید {purchase.number}</DialogTitle>
            <DialogDescription className="sr-only">پیش‌نمایش برگه سند</DialogDescription>
          </DialogHeader>
          <PurchasePaper purchase={purchase} />
          <DialogFooter className="gap-2 sm:gap-2">
            <Button variant="outline" onClick={onClose}>
              بستن
            </Button>
            <Button onClick={() => window.print()} className="gap-1.5">
              <Printer className="h-4 w-4" />
              چاپ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* نسخه چاپی — همان برگه پیش‌نمایش، مستقیم زیر body */}
      <PrintMount>
        <div className="fy-print-sheet">
          <PurchasePaper purchase={purchase} />
        </div>
      </PrintMount>
    </>
  );
}
