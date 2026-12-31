"use client";

/* فروش‌یار — ویرایشگر فاکتور فروش / پیش‌فاکتور
   اقلام با انتخاب از پایگاه کالا یا ثبت دستی، تخفیف و مالیات، پرداخت و خلاصه سند */

import { useEffect, useMemo, useState } from "react";
import {
  Award,
  BookUser,
  CheckCircle2,
  ChevronDown,
  FileText,
  Package,
  PackageSearch,
  Percent,
  Plus,
  Save,
  ScrollText,
  StickyNote,
  Trash2,
  TriangleAlert,
  UserPlus,
  Wallet,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useStore, defaultWarehouseOf } from "@/lib/pro/store";
import {
  PAY_METHOD_LABEL,
  type Customer,
  type DiscountType,
  type DocType,
  type Invoice,
  type InvoiceItem,
  type PayMethod,
  type Payment,
  type Product,
  type Profile,
  type StockMovement,
  type Warehouse,
} from "@/lib/pro/types";
import { moduleEnabled } from "@/lib/pro/types";
import {
  customerStats,
  docTotals,
  fmtMoney,
  itemTotal,
  paidTotal,
  remainingOf,
  stockOf,
} from "@/lib/pro/helpers";
import { faNum, toEnDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { JalaliDatePicker, MoneyInput, QtyInput, SectionCard, parseDigits } from "@/components/pro/ui";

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

/* گردش انبار — با دسترسی ایمن (در نسخه‌های قدیمی استور ممکن است تعریف نشده باشد) */
const EMPTY_MOVEMENTS: StockMovement[] = [];
function useStockMovements(): StockMovement[] {
  return useStore((s) => {
    const arr = (s as unknown as { stockMovements?: StockMovement[] }).stockMovements;
    return Array.isArray(arr) ? arr : EMPTY_MOVEMENTS;
  });
}

interface Draft {
  type: DocType;
  number: string;
  customerId: string | null;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  customerPostalCode: string;
  customerSheba: string;
  warehouseId: string;
  items: InvoiceItem[];
  discountType: DiscountType;
  discountValue: number;
  taxEnabled: boolean;
  taxRate: number;
  shipping: number;
  payments: Payment[];
  issueDate: number;
  dueDate: number | null;
  note: string;
  /* مصرف امتیاز باشگاه */
  redeemedPoints: number;
  pointsValue: number;
  correctsId?: string;
  status?: "active" | "voided";
  voidedAt?: number;
  voidReason?: string;
}

function newDraft(type: DocType, invoices: Invoice[], profile: Profile, warehouses: Warehouse[]): Draft {
  return {
    type,
    number: nextNumberOf(invoices, type, profile.invoiceStart),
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
    redeemedPoints: 0,
    pointsValue: 0,
    issueDate: new Date().setHours(0, 0, 0, 0),
    dueDate: null,
    note: "",
  };
}

function emptyRow(): InvoiceItem {
  return { id: uid(), productId: null, name: "", qty: 1, unit: "", unitPrice: 0, discountType: "amount", discountValue: 0, total: 0 };
}

type RowDiscountKind = "none" | DiscountType;
const rowDiscountKind = (it: InvoiceItem): RowDiscountKind => (it.discountValue > 0 ? it.discountType : "none");

const DISCOUNT_KIND_LABEL: Record<RowDiscountKind, string> = {
  none: "بدون",
  percent: "درصد",
  amount: "مبلغ",
};

/* ---------------- ویرایشگر سند ---------------- */

export function InvoiceEditor({
  invoice,
  open,
  onOpenChange,
}: {
  invoice: Invoice | null;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const invoices = useStore((s) => s.invoices);
  const products = useStore((s) => s.products);
  const customers = useStore((s) => s.customers);
  const warehouses = useStore((s) => s.warehouses);
  const returns = useStore((s) => s.returns);
  const accounts = useStore((s) => s.accounts);
  const profile = useStore((s) => s.profile);
  const currency = profile.currency;
  const addCustomer = useStore((s) => s.addCustomer);
  const saveInvoice = useStore((s) => s.saveInvoice);
  const movements = useStockMovements();

  const isNew = !invoice?.id;

  const [draft, setDraft] = useState<Draft | null>(null);
  const [numberTouched, setNumberTouched] = useState(false);
  const [pickerOpenId, setPickerOpenId] = useState<string | null>(null);
  const [customerPickerOpen, setCustomerPickerOpen] = useState(false);
  const [newCustOpen, setNewCustOpen] = useState(false);
  const [newCustName, setNewCustName] = useState("");
  const [newCustPhone, setNewCustPhone] = useState("");
  const [payMethod, setPayMethod] = useState<PayMethod>("cash");
  const [payAmount, setPayAmount] = useState(0);
  const [payDate, setPayDate] = useState<number | null>(new Date().setHours(0, 0, 0, 0));
  const [payAccount, setPayAccount] = useState<string>("none");
  const [payNote, setPayNote] = useState("");

  /* ساخت پیش‌نویس هنگام باز شدن */
  useEffect(() => {
    if (open) {
      const st = useStore.getState();
      if (invoice) {
        const wh =
          st.warehouses.find((w) => w.id === invoice.warehouseId) ?? defaultWarehouseOf(st.warehouses);
        // eslint-disable-next-line react-hooks/set-state-in-effect -- ریست فرم هنگام باز شدن دیالوگ/واکنش به فلگ فروشگاه
        setDraft({
          ...invoice,
          redeemedPoints: invoice.redeemedPoints ?? 0,
          pointsValue: invoice.pointsValue ?? 0,
          warehouseId: wh?.id ?? "",
          items: invoice.items.map((i) => ({ ...i })),
          payments: invoice.payments.map((p) => ({ ...p })),
        });
      } else {
        setDraft(newDraft("sale", st.invoices, st.profile, st.warehouses));
      }
      setNumberTouched(false);
      setPickerOpenId(null);
      setCustomerPickerOpen(false);
      setPayMethod("cash");
      setPayAmount(0);
      setPayDate(new Date().setHours(0, 0, 0, 0));
      setPayAccount(st.accounts[0]?.id ?? "none");
      setPayNote("");
    } else {
      setDraft(null);
    }
  }, [open, invoice]);

  const activeProducts = useMemo(() => products.filter((p) => p.active), [products]);

  const stats = useMemo(
    () => customerStats(customers, invoices, returns, profile),
    [customers, invoices, returns, profile]
  );

  const selectedCustomer = draft?.customerId
    ? (customers.find((c) => c.id === draft.customerId) ?? null)
    : null;

  const draftTotalNow = draft ? docTotals(draft).total : 0;

  const numberDup = useMemo(() => {
    if (!draft) return false;
    const n = draft.number.trim();
    if (!n) return false;
    const selfId = invoice?.id || "";
    return invoices.some((i) => i.type === draft.type && i.number === n && i.id !== selfId);
  }, [draft, invoices, invoice]);

  /* هشدار سقف اعتبار — فقط برای فاکتور فروش با مشتری دارای سقف */
  const creditWarning = useMemo(() => {
    if (!draft || draft.type !== "sale" || !draft.customerId) return null;
    const st = stats.get(draft.customerId);
    const cust = customers.find((c) => c.id === draft.customerId);
    if (!st || !cust || cust.creditLimit <= 0) return null;
    /* اگر همین فاکتور قبلاً در مانده مشتری محاسبه شده، از مانده فعلی کسر می‌شود */
    const already =
      invoice && invoice.id && invoice.type === "sale" && invoice.customerId === draft.customerId
        ? remainingOf(invoice)
        : 0;
    const outstanding = Math.max(0, st.outstanding - already);
    const docTotal = draftTotalNow;
    if (outstanding + docTotal > cust.creditLimit) {
      return { outstanding, docTotal, limit: cust.creditLimit };
    }
    return null;
  }, [draft, draftTotalNow, stats, customers, invoice]);

  if (!draft) return null;

  const patch = (p: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...p } : d));

  const totals = docTotals(draft);
  const paid = paidTotal(draft);
  const remaining = Math.max(0, totals.total - paid);

  /* ---------- امتیاز باشگاه ---------- */
  const clubOn = moduleEnabled(profile.modules, "club");
  const perPoint = Math.max(1, profile.loyaltyPointValue);
  const custStat = draft.customerId ? stats.get(draft.customerId) : undefined;
  const availPoints = draft.type === "sale" && clubOn && custStat ? custStat.availablePoints : 0;
  const baseBeforePoints = Math.max(0, totals.subtotal - totals.invoiceDiscount);
  const maxPoints = Math.min(availPoints, Math.floor(baseBeforePoints / perPoint));
  const setPoints = (n: number) => {
    const capped = Math.max(0, Math.min(maxPoints, Math.round(n)));
    patch({ redeemedPoints: capped, pointsValue: capped * perPoint });
  };

  const changeType = (v: DocType) => {
    const st = useStore.getState();
    setDraft((d) => {
      if (!d || d.type === v) return d;
      return {
        ...d,
        type: v,
        payments: v === "sale" ? d.payments : [],
        dueDate: v === "sale" ? d.dueDate : null,
        number: numberTouched ? d.number : nextNumberOf(st.invoices, v, st.profile.invoiceStart),
      };
    });
  };

  /* ---------- اقلام ---------- */

  const updateItem = (id: string, p: Partial<InvoiceItem>) => {
    setDraft((d) =>
      d
        ? {
            ...d,
            items: d.items.map((it) => {
              if (it.id !== id) return it;
              const next = { ...it, ...p };
              return { ...next, total: itemTotal(next) };
            }),
          }
        : d
    );
  };

  const removeItem = (id: string) => {
    setDraft((d) => (d ? { ...d, items: d.items.filter((it) => it.id !== id) } : d));
  };

  const addItem = (withPicker: boolean) => {
    const row = emptyRow();
    setDraft((d) => (d ? { ...d, items: [...d.items, row] } : d));
    if (withPicker) setPickerOpenId(row.id);
  };

  const pickProduct = (rowId: string, p: Product) => {
    setDraft((d) => {
      if (!d) return d;
      const existing = d.items.find((it) => it.id !== rowId && it.productId === p.id);
      if (existing) {
        /* کالای تکراری — به‌جای ردیف جدید، تعداد ردیف موجود زیاد می‌شود */
        const cur = d.items.find((it) => it.id === rowId);
        const curEmpty = Boolean(cur && !cur.productId && !cur.name && cur.unitPrice === 0);
        return {
          ...d,
          items: d.items
            .map((it) => {
              if (it.id !== existing.id) return it;
              const next = { ...it, qty: it.qty + 1 };
              return { ...next, total: itemTotal(next) };
            })
            .filter((it) => !(it.id === rowId && curEmpty)),
        };
      }
      return {
        ...d,
        items: d.items.map((it) => {
          if (it.id !== rowId) return it;
          const next: InvoiceItem = { ...it, productId: p.id, name: p.name, unit: p.unit, unitPrice: p.salePrice };
          return { ...next, total: itemTotal(next) };
        }),
      };
    });
    setPickerOpenId(null);
  };

  const stockOfRow = (it: InvoiceItem): number | null => {
    if (!it.productId) return null;
    const p = products.find((x) => x.id === it.productId);
    if (!p || p.type !== "goods") return null;
    return stockOf(it.productId, draft.warehouseId, movements);
  };

  /* ---------- مشتری ---------- */

  const pickCustomer = (c: Customer) => {
    patch({
      customerId: c.id,
      customerName: c.name,
      customerPhone: c.phone,
      customerAddress: c.address,
      customerPostalCode: c.postalCode,
      customerSheba: c.sheba,
    });
    setCustomerPickerOpen(false);
  };

  const clearCustomer = () => {
    patch({
      customerId: null,
      customerName: "",
      customerPhone: "",
      customerAddress: "",
      customerPostalCode: "",
      customerSheba: "",
    });
  };

  const submitNewCustomer = () => {
    const name = newCustName.trim();
    if (!name) {
      toast.error("نام مشتری را وارد کنید");
      return;
    }
    const c = addCustomer({
      name,
      phone: newCustPhone.trim(),
      address: "",
      postalCode: "",
      sheba: "",
      nationalId: "",
      creditLimit: 0,
      redeemedPoints: 0,
      note: "",
    });
    patch({
      customerId: c.id,
      customerName: c.name,
      customerPhone: c.phone,
      customerAddress: "",
      customerPostalCode: "",
      customerSheba: "",
    });
    setNewCustOpen(false);
    setNewCustName("");
    setNewCustPhone("");
    toast.success(`مشتری ${c.name} ثبت و انتخاب شد`);
  };

  /* ---------- پرداخت ---------- */

  const addPayment = () => {
    if (!(payAmount > 0)) {
      toast.error("مبلغ پرداخت باید بیشتر از صفر باشد");
      return;
    }
    const p: Payment = {
      id: uid(),
      method: payMethod,
      amount: Math.round(payAmount),
      accountId: payAccount === "none" ? null : payAccount,
      date: payDate ?? new Date().setHours(0, 0, 0, 0),
      note: payNote.trim(),
    };
    patch({ payments: [...draft.payments, p] });
    setPayAmount(0);
    setPayNote("");
  };

  const quickSettle = () => {
    const rem = Math.max(0, totals.total - paidTotal(draft));
    if (rem <= 0) {
      toast.error("مانده‌ای برای تسویه وجود ندارد");
      return;
    }
    patch({
      payments: [
        {
          id: uid(),
          method: "cash",
          amount: rem,
          accountId: accounts[0]?.id ?? null,
          date: new Date().setHours(0, 0, 0, 0),
          note: "تسویه کامل",
        },
      ],
    });
  };

  /* ---------- ذخیره ---------- */

  const handleSave = () => {
    if (draft.items.length === 0) {
      toast.error("حداقل یک قلم برای سند لازم است");
      return;
    }
    if (draft.items.some((it) => !it.name.trim())) {
      toast.error("نام همه اقلام را وارد کنید");
      return;
    }
    const n = draft.number.trim();
    if (!n) {
      toast.error("شماره سند را وارد کنید");
      return;
    }
    const selfId = invoice?.id || "";
    if (invoices.some((i) => i.type === draft.type && i.number === n && i.id !== selfId)) {
      toast.error(`شماره سند ${showNumber(n)} قبلاً استفاده شده است`);
      return;
    }
    const inv: Invoice = {
      ...draft,
      id: selfId || uid(),
      number: n,
      createdAt: invoice?.createdAt || Date.now(),
      updatedAt: Date.now(),
      payments: draft.type === "sale" ? draft.payments : [],
      redeemedPoints: draft.type === "sale" ? draft.redeemedPoints : 0,
      pointsValue: draft.type === "sale" ? draft.pointsValue : 0,
    };
    /* مصرف امتیاز نباید از موجودی مشتری بیشتر باشد */
    if (draft.type === "sale" && draft.redeemedPoints > 0) {
      const avail = draft.customerId ? (stats.get(draft.customerId)?.availablePoints ?? 0) : 0;
      const already = invoice && invoice.id && invoice.redeemedPoints ? invoice.redeemedPoints : 0;
      if (draft.redeemedPoints > avail + already) {
        toast.error("امتیاز مصرفی از امتیاز موجود مشتری بیشتر است");
        return;
      }
    }
    saveInvoice(inv);
    toast.success(
      draft.type === "sale"
        ? `سند ${showNumber(n)} ذخیره شد — گردش انبار خودکار ثبت شد`
        : `پیش‌فاکتور ${showNumber(n)} ذخیره شد`
    );
    onOpenChange(false);
  };

  /* ---------- رندر ---------- */

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="grid gap-0 p-0 sm:max-w-4xl">
          <div className="fy-scrollbar max-h-[85vh] overflow-y-auto p-6">
            <DialogHeader className="mb-4 text-right">
              <DialogTitle>
                {isNew ? "صدور سند جدید" : `ویرایش سند ${showNumber(invoice?.number ?? "")}`}
              </DialogTitle>
              <DialogDescription>
                پس از ذخیره، گردش انبار و تراکنش‌های صندوق خودکار به‌روز می‌شود.
              </DialogDescription>
            </DialogHeader>

              <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_290px] xl:items-start">
                {/* ستون اصلی */}
                <div className="min-w-0 space-y-4">
                  {/* ۱ — مشخصات سند */}
                  <SectionCard title="مشخصات سند" icon={FileText}>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      <div className="space-y-1.5">
                        <Label className="text-xs">نوع سند</Label>
                        <Select value={draft.type} onValueChange={(v) => changeType(v as DocType)} disabled={!isNew}>
                          <SelectTrigger className="h-9 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="sale">فاکتور فروش</SelectItem>
                            <SelectItem value="quotation">پیش‌فاکتور</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs">شماره سند</Label>
                        <Input
                          dir="ltr"
                          inputMode="numeric"
                          value={draft.number}
                          onChange={(e) => {
                            setNumberTouched(true);
                            patch({ number: toEnDigits(e.target.value).replace(/[^\d]/g, "") });
                          }}
                          className="h-9 text-left text-xs tabular-nums"
                        />
                        {numberDup && (
                          <p className="text-[11px] font-bold text-danger-text">این شماره قبلاً استفاده شده</p>
                        )}
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs">انبار</Label>
                        <Select value={draft.warehouseId} onValueChange={(v) => patch({ warehouseId: v })}>
                          <SelectTrigger className="h-9 text-xs">
                            <SelectValue />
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
                      <div className="space-y-1.5">
                        <Label className="text-xs">تاریخ صدور</Label>
                        <JalaliDatePicker
                          value={draft.issueDate}
                          onChange={(v) => patch({ issueDate: v ?? new Date().setHours(0, 0, 0, 0) })}
                          className="h-9 text-xs"
                        />
                      </div>
                      {draft.type === "sale" && (
                        <div className="space-y-1.5">
                          <Label className="text-xs">سررسید (نسیه)</Label>
                          <JalaliDatePicker
                            value={draft.dueDate}
                            onChange={(v) => patch({ dueDate: v })}
                            clearable
                            placeholder="بدون سررسید"
                            className="h-9 text-xs"
                          />
                        </div>
                      )}
                    </div>
                  </SectionCard>

                  {/* ۲ — مشتری */}
                  <SectionCard title="مشتری" icon={BookUser}>
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <Popover open={customerPickerOpen} onOpenChange={setCustomerPickerOpen}>
                          <PopoverTrigger asChild>
                            <Button variant="outline" className="h-9 min-w-0 flex-1 justify-between gap-2 font-normal text-xs">
                              <span className="flex min-w-0 items-center gap-2">
                                <BookUser className="h-4 w-4 shrink-0 text-muted-foreground" />
                                <span className="truncate">
                                  {selectedCustomer ? selectedCustomer.name : "مشتری عمومی (انتخاب نشده)"}
                                </span>
                              </span>
                              <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-50" />
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent className="w-80 p-0" align="start">
                            <Command>
                              <CommandInput placeholder="جستجو با نام یا شماره تلفن..." />
                              <CommandList className="max-h-64">
                                <CommandEmpty>مشتری‌ای یافت نشد</CommandEmpty>
                                <CommandGroup>
                                  {customers.map((c) => {
                                    const st = stats.get(c.id);
                                    const out = st?.outstanding ?? 0;
                                    return (
                                      <CommandItem
                                        key={c.id}
                                        value={`${c.name} ${c.phone}`}
                                        onSelect={() => pickCustomer(c)}
                                        className="flex items-center justify-between gap-2"
                                      >
                                        <span className="flex min-w-0 flex-col">
                                          <span className="truncate text-xs font-bold">{c.name}</span>
                                          <span dir="ltr" className="text-[11px] text-muted-foreground">
                                            {c.phone || "—"}
                                          </span>
                                        </span>
                                        <span
                                          className={cn(
                                            "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold",
                                            out > 0 ? "bg-warning-soft text-warning" : "bg-success-soft text-success"
                                          )}
                                        >
                                          مانده: {fmtMoney(out, currency)}
                                        </span>
                                      </CommandItem>
                                    );
                                  })}
                                </CommandGroup>
                              </CommandList>
                            </Command>
                          </PopoverContent>
                        </Popover>
                        {draft.customerId && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-9 w-9 shrink-0"
                            aria-label="پاک‌کردن مشتری"
                            onClick={clearCustomer}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        )}
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-9 shrink-0 gap-1.5 text-xs"
                          onClick={() => setNewCustOpen(true)}
                        >
                          <UserPlus className="h-4 w-4" />
                          ثبت مشتری جدید
                        </Button>
                      </div>

                      {selectedCustomer && (
                        <div className="flex flex-wrap gap-1.5">
                          <Badge variant="secondary" className="border-transparent bg-tint font-bold text-brand">
                            {selectedCustomer.name}
                          </Badge>
                          {selectedCustomer.phone && (
                            <Badge variant="secondary" className="border-transparent bg-muted">
                              <span dir="ltr">{selectedCustomer.phone}</span>
                            </Badge>
                          )}
                          {selectedCustomer.address && (
                            <Badge variant="secondary" className="max-w-56 border-transparent bg-muted">
                              <span className="truncate">{selectedCustomer.address}</span>
                            </Badge>
                          )}
                          {selectedCustomer.creditLimit > 0 && (
                            <Badge variant="secondary" className="border-transparent bg-warning-soft font-bold text-warning">
                              سقف اعتبار: {fmtMoney(selectedCustomer.creditLimit, currency)}
                            </Badge>
                          )}
                        </div>
                      )}

                      {creditWarning && (
                        <div className="flex items-start gap-2 rounded-xl border border-warning/40 bg-warning-soft p-3 text-[11px] font-bold leading-relaxed text-warning">
                          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
                          <span>
                            سقف اعتبار نقض می‌شود (مانده فعلی {fmtMoney(creditWarning.outstanding, currency)} + این سند{" "}
                            {fmtMoney(creditWarning.docTotal, currency)} &gt; سقف {fmtMoney(creditWarning.limit, currency)})
                          </span>
                        </div>
                      )}

                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="space-y-1.5">
                          <Label className="text-xs">تلفن</Label>
                          <Input
                            dir="ltr"
                            value={draft.customerPhone}
                            onChange={(e) => patch({ customerPhone: toEnDigits(e.target.value) })}
                            placeholder="بدون مشتری — اختیاری"
                            className="h-9 text-left text-xs"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs">کد پستی</Label>
                          <Input
                            dir="ltr"
                            value={draft.customerPostalCode}
                            onChange={(e) => patch({ customerPostalCode: toEnDigits(e.target.value) })}
                            className="h-9 text-left text-xs"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs">شبا</Label>
                          <Input
                            dir="ltr"
                            value={draft.customerSheba}
                            onChange={(e) => patch({ customerSheba: toEnDigits(e.target.value) })}
                            className="h-9 text-left text-xs"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs">آدرس</Label>
                          <Input
                            value={draft.customerAddress}
                            onChange={(e) => patch({ customerAddress: e.target.value })}
                            className="h-9 text-xs"
                          />
                        </div>
                      </div>
                    </div>
                  </SectionCard>

                  {/* ۳ — اقلام سند */}
                  <SectionCard
                    title="اقلام سند"
                    icon={Package}
                    actions={
                      <div className="flex gap-1.5">
                        <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs" onClick={() => addItem(true)}>
                          <PackageSearch className="h-3.5 w-3.5" />
                          افزودن کالا از فهرست
                        </Button>
                        <Button variant="ghost" size="sm" className="h-8 gap-1.5 text-xs" onClick={() => addItem(false)}>
                          <Plus className="h-3.5 w-3.5" />
                          افزودن آیتم دستی
                        </Button>
                      </div>
                    }
                  >
                    {draft.items.length === 0 ? (
                      <p className="rounded-xl border border-dashed p-4 text-center text-xs text-muted-foreground">
                        هنوز قلمی افزوده نشده است — از دکمه‌های بالا کالا انتخاب کنید یا آیتم دستی بیفزایید.
                      </p>
                    ) : (
                      <div className="overflow-x-auto rounded-xl border">
                        <table className="w-full min-w-[860px] text-xs">
                          <thead>
                            <tr className="bg-muted/60 text-[11px] text-muted-foreground">
                              <th className="min-w-52 px-2 py-2 text-right font-bold">کالا</th>
                              <th className="w-20 px-2 py-2 text-center font-bold">تعداد</th>
                              <th className="w-16 px-2 py-2 text-center font-bold">واحد</th>
                              <th className="w-32 px-2 py-2 text-center font-bold">قیمت واحد</th>
                              <th className="w-36 px-2 py-2 text-center font-bold">تخفیف قلم</th>
                              <th className="w-32 px-2 py-2 text-center font-bold">جمع</th>
                              <th className="w-10 px-1 py-2" />
                            </tr>
                          </thead>
                          <tbody>
                            {draft.items.map((it) => {
                              const kind = rowDiscountKind(it);
                              const stock = stockOfRow(it);
                              const overStock = stock !== null && it.qty > stock;
                              const rowProduct = it.productId ? products.find((p) => p.id === it.productId) ?? null : null;
                              return (
                                <tr key={it.id} className="border-t transition-colors hover:bg-muted/30">
                                  <td className="px-2 py-2">
                                    {it.productId ? (
                                      <Popover
                                        open={pickerOpenId === it.id}
                                        onOpenChange={(o) => setPickerOpenId(o ? it.id : null)}
                                      >
                                        <PopoverTrigger asChild>
                                          <Button variant="outline" className="h-9 w-full justify-between gap-1.5 font-normal text-xs">
                                            <span className="truncate">{it.name}</span>
                                            <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-50" />
                                          </Button>
                                        </PopoverTrigger>
                                        <PopoverContent className="w-80 p-0" align="start">
                                          <ProductPicker
                                            products={activeProducts}
                                            warehouseId={draft.warehouseId}
                                            movements={movements}
                                            currency={currency}
                                            onPick={(p) => pickProduct(it.id, p)}
                                          />
                                        </PopoverContent>
                                      </Popover>
                                    ) : (
                                      <div className="flex items-center gap-1">
                                        <Input
                                          value={it.name}
                                          onChange={(e) => updateItem(it.id, { name: e.target.value })}
                                          placeholder="نام کالا / خدمت..."
                                          className="h-9 min-w-0 flex-1 text-xs"
                                          aria-label="نام آیتم دستی"
                                        />
                                        <Popover
                                          open={pickerOpenId === it.id}
                                          onOpenChange={(o) => setPickerOpenId(o ? it.id : null)}
                                        >
                                          <PopoverTrigger asChild>
                                            <Button
                                              variant="ghost"
                                              size="icon"
                                              className="h-9 w-9 shrink-0"
                                              aria-label="انتخاب کالا از فهرست"
                                            >
                                              <PackageSearch className="h-4 w-4 text-muted-foreground" />
                                            </Button>
                                          </PopoverTrigger>
                                          <PopoverContent className="w-80 p-0" align="start">
                                            <ProductPicker
                                              products={activeProducts}
                                              warehouseId={draft.warehouseId}
                                              movements={movements}
                                              currency={currency}
                                              onPick={(p) => pickProduct(it.id, p)}
                                            />
                                          </PopoverContent>
                                        </Popover>
                                      </div>
                                    )}
                                    {overStock && (
                                      <p className="mt-1 text-[10px] font-bold text-warning">
                                        موجودی: {faNum(stock ?? 0)} — بیشتر از موجودی
                                      </p>
                                    )}
                                    {rowProduct?.code && (
                                      <p className="mt-1 text-[10px] text-muted-foreground">
                                        کد: <span dir="ltr">{rowProduct.code}</span>
                                      </p>
                                    )}
                                  </td>
                                  <td className="px-2 py-2">
                                    <QtyInput
                                      value={it.qty}
                                      onChange={(n) => updateItem(it.id, { qty: n })}
                                      min={1}
                                      className="h-9 w-full text-xs"
                                    />
                                  </td>
                                  <td className="px-2 py-2 text-center">
                                    <span className="text-[11px] text-muted-foreground">{it.unit || "—"}</span>
                                  </td>
                                  <td className="px-2 py-2">
                                    <MoneyInput
                                      value={it.unitPrice}
                                      onChange={(n) => updateItem(it.id, { unitPrice: n })}
                                      className="h-9 w-full text-xs"
                                    />
                                  </td>
                                  <td className="px-2 py-2">
                                    <div className="flex flex-col gap-1">
                                      <Select
                                        value={kind}
                                        onValueChange={(v) => {
                                          if (v === "none") updateItem(it.id, { discountValue: 0 });
                                          else if (v === "percent") updateItem(it.id, { discountType: "percent" });
                                          else updateItem(it.id, { discountType: "amount" });
                                        }}
                                      >
                                        <SelectTrigger className="h-9 w-full text-[11px]">
                                          <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                          {(Object.keys(DISCOUNT_KIND_LABEL) as RowDiscountKind[]).map((k) => (
                                            <SelectItem key={k} value={k}>
                                              {DISCOUNT_KIND_LABEL[k]}
                                            </SelectItem>
                                          ))}
                                        </SelectContent>
                                      </Select>
                                      {kind !== "none" && (
                                        <MoneyInput
                                          value={it.discountValue}
                                          onChange={(n) => updateItem(it.id, { discountValue: n })}
                                          placeholder={kind === "percent" ? "۰٪" : "۰"}
                                          className="h-9 w-full text-xs"
                                        />
                                      )}
                                    </div>
                                  </td>
                                  <td className="px-2 py-2 text-center font-extrabold tabular-nums">
                                    {fmtMoney(itemTotal(it), currency)}
                                  </td>
                                  <td className="px-1 py-2 text-center">
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-8 w-8 text-danger-text hover:text-danger-text"
                                      aria-label={`حذف قلم ${it.name || "دستی"}`}
                                      onClick={() => removeItem(it.id)}
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </Button>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </SectionCard>

                  {/* ۴ — تخفیف و مالیات و ارسال */}
                  <SectionCard title="تخفیف و مالیات و ارسال" icon={Percent}>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <div className="space-y-1.5">
                        <Label className="text-xs">تخفیف کل</Label>
                        <div className="flex gap-1.5">
                          <Select
                            value={draft.discountType}
                            onValueChange={(v) => patch({ discountType: v as DiscountType })}
                          >
                            <SelectTrigger className="h-9 w-24 shrink-0 text-xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="percent">درصد</SelectItem>
                              <SelectItem value="amount">مبلغ</SelectItem>
                            </SelectContent>
                          </Select>
                          <MoneyInput
                            value={draft.discountValue}
                            onChange={(n) => patch({ discountValue: n })}
                            className="h-9 min-w-0 flex-1 text-xs"
                          />
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <Label htmlFor="tax-switch" className="text-xs">مالیات بر ارزش افزوده</Label>
                          <Switch
                            id="tax-switch"
                            checked={draft.taxEnabled}
                            onCheckedChange={(v) => patch({ taxEnabled: v })}
                          />
                        </div>
                        <div className="relative">
                          <Input
                            dir="ltr"
                            inputMode="numeric"
                            disabled={!draft.taxEnabled}
                            value={draft.taxRate > 0 ? String(draft.taxRate) : ""}
                            onChange={(e) =>
                              patch({ taxRate: Math.min(100, Math.max(0, parseDigits(e.target.value))) })
                            }
                            placeholder="نرخ"
                            className="h-9 pl-7 text-left text-xs tabular-nums"
                          />
                          <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                            ٪
                          </span>
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs">هزینه ارسال</Label>
                        <MoneyInput
                          value={draft.shipping}
                          onChange={(n) => patch({ shipping: n })}
                          className="h-9 text-xs"
                        />
                      </div>
                    </div>
                  </SectionCard>

                  {/* ۶ — پرداخت (فقط فروش) */}
                  {draft.type === "sale" && (
                    <SectionCard
                      title="پرداخت"
                      icon={Wallet}
                      actions={
                        <div className="flex gap-1.5">
                          <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs" onClick={quickSettle}>
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            تسویه کامل
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 gap-1.5 text-xs"
                            onClick={() => patch({ payments: [] })}
                          >
                            <X className="h-3.5 w-3.5" />
                            بدون پرداخت (نسیه)
                          </Button>
                        </div>
                      }
                    >
                      <div className="space-y-3">
                        {draft.payments.length > 0 && (
                          <div className="space-y-2">
                            {draft.payments.map((p) => (
                              <div
                                key={p.id}
                                className="flex items-center justify-between gap-2 rounded-lg border bg-muted/40 px-3 py-2"
                              >
                                <div className="flex min-w-0 items-center gap-2">
                                  <Badge variant="secondary" className="border-transparent bg-tint text-brand">
                                    {PAY_METHOD_LABEL[p.method]}
                                  </Badge>
                                  <span className="truncate text-[11px] text-muted-foreground">
                                    {p.accountId
                                      ? accounts.find((a) => a.id === p.accountId)?.name ?? "بدون حساب"
                                      : "بدون حساب"}
                                    {p.note ? ` — ${p.note}` : ""}
                                  </span>
                                </div>
                                <div className="flex shrink-0 items-center gap-2">
                                  <span className="text-xs font-extrabold tabular-nums">{fmtMoney(p.amount, currency)}</span>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-7 w-7 text-danger-text hover:text-danger-text"
                                    aria-label="حذف پرداخت"
                                    onClick={() => patch({ payments: draft.payments.filter((x) => x.id !== p.id) })}
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </Button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                        <div className="grid gap-2 rounded-xl border bg-muted/30 p-3 sm:grid-cols-2">
                          <div className="space-y-1">
                            <Label className="text-[11px]">روش</Label>
                            <Select value={payMethod} onValueChange={(v) => setPayMethod(v as PayMethod)}>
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
                          <div className="space-y-1">
                            <Label className="text-[11px]">حساب صندوق</Label>
                            <Select value={payAccount} onValueChange={setPayAccount}>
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
                          <div className="space-y-1">
                            <Label className="text-[11px]">مبلغ</Label>
                            <MoneyInput value={payAmount} onChange={setPayAmount} className="h-9 text-xs" />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-[11px]">تاریخ</Label>
                            <JalaliDatePicker value={payDate} onChange={setPayDate} className="h-9 text-xs" />
                          </div>
                          <div className="space-y-1 sm:col-span-2">
                            <Label className="text-[11px]">توضیح</Label>
                            <Input
                              value={payNote}
                              onChange={(e) => setPayNote(e.target.value)}
                              placeholder="اختیاری"
                              className="h-9 text-xs"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <Button size="sm" className="h-9 gap-1.5 text-xs" onClick={addPayment}>
                              <Plus className="h-4 w-4" />
                              افزودن پرداخت
                            </Button>
                          </div>
                        </div>
                      </div>
                    </SectionCard>
                  )}

                  {/* ۶.۵ — امتیاز باشگاه مشتریان */}
                  {draft.type === "sale" && clubOn && (
                    <SectionCard title="امتیاز باشگاه مشتریان" icon={Award}>
                      {draft.customerId ? (
                        <div className="flex flex-wrap items-center gap-3">
                          <div className="rounded-xl bg-tint px-3 py-2 text-xs">
                            <span className="font-bold text-brand">
                              امتیاز موجود: {faNum(availPoints)}
                            </span>
                            <span className="mr-2 text-[10px] text-muted-foreground">
                              هر امتیاز = {fmtMoney(perPoint, currency)} تخفیف
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Label className="text-xs">مصرف امتیاز</Label>
                            <Input
                              dir="ltr"
                              inputMode="numeric"
                              value={draft.redeemedPoints ? String(draft.redeemedPoints) : ""}
                              onChange={(e) => setPoints(parseInt(toEnDigits(e.target.value).replace(/[^\d]/g, ""), 10) || 0)}
                              disabled={maxPoints <= 0}
                              className="h-9 w-24 text-left text-xs tabular-nums"
                              aria-label="تعداد امتیاز مصرفی"
                            />
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-9 text-xs"
                              onClick={() => setPoints(maxPoints)}
                              disabled={maxPoints <= 0}
                            >
                              مصرف حداکثر ({faNum(maxPoints)})
                            </Button>
                          </div>
                          {draft.redeemedPoints > 0 && (
                            <Badge variant="secondary" className="border-transparent bg-tint text-brand">
                              تخفیف امتیازی: {fmtMoney(draft.pointsValue, currency)}
                            </Badge>
                          )}
                        </div>
                      ) : (
                        <p className="text-xs text-muted-foreground">
                          برای مصرف امتیاز، ابتدا مشتری را انتخاب کنید.
                        </p>
                      )}
                    </SectionCard>
                  )}

                  {/* ۷ — توضیحات */}
                  <SectionCard title="توضیحات" icon={StickyNote}>
                    <Textarea
                      value={draft.note}
                      onChange={(e) => patch({ note: e.target.value })}
                      rows={3}
                      placeholder="یادداشت روی سند — در برگه چاپی نمایش داده می‌شود"
                      className="resize-none text-xs"
                    />
                  </SectionCard>
                </div>

                {/* ۵ — خلاصه سند (چسبان در دسکتاپ) */}
                <div className="xl:sticky xl:top-0 xl:self-start">
                  <SectionCard title="خلاصه سند" icon={ScrollText}>
                    <div className="space-y-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-muted-foreground">جمع اقلام</span>
                        <span className="font-bold tabular-nums">{fmtMoney(totals.itemsGross, currency)}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-muted-foreground">تخفیف اقلام + فاکتور</span>
                        <span className="font-bold tabular-nums text-danger-text">
                          {fmtMoney(totals.itemsDiscount + totals.invoiceDiscount, currency)}
                        </span>
                      </div>
                      {draft.type === "sale" && draft.pointsValue > 0 && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-muted-foreground">
                            تخفیف امتیاز باشگاه ({faNum(draft.redeemedPoints)} امتیاز)
                          </span>
                          <span className="font-bold tabular-nums text-danger-text">
                            {fmtMoney(totals.pointsDiscount, currency)}
                          </span>
                        </div>
                      )}
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-muted-foreground">
                          مالیات{draft.taxEnabled ? ` (${faNum(draft.taxRate)}٪)` : ""}
                        </span>
                        <span className="font-bold tabular-nums">{fmtMoney(totals.tax, currency)}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-muted-foreground">هزینه ارسال</span>
                        <span className="font-bold tabular-nums">{fmtMoney(totals.shipping, currency)}</span>
                      </div>
                      <div className="my-1 border-t border-dashed" />
                      <div className="flex items-center justify-between gap-2 rounded-xl bg-tint px-3 py-2.5">
                        <span className="font-extrabold text-brand">مبلغ نهایی</span>
                        <span className="text-base font-extrabold tabular-nums text-brand">{fmtMoney(totals.total, currency)}</span>
                      </div>
                      {draft.type === "sale" && (
                        <>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-muted-foreground">پرداخت‌شده</span>
                            <span className="font-extrabold tabular-nums text-success">{fmtMoney(paid, currency)}</span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-muted-foreground">مانده</span>
                            <span
                              className={cn(
                                "font-extrabold tabular-nums",
                                remaining > 0 ? "text-warning" : "text-success"
                              )}
                            >
                              {fmtMoney(remaining, currency)}
                            </span>
                          </div>
                        </>
                      )}
                    </div>
                  </SectionCard>
                </div>
              </div>

              <DialogFooter className="mt-5 border-t pt-4">
                <Button variant="outline" onClick={() => onOpenChange(false)}>
                  انصراف
                </Button>
                <Button onClick={handleSave} className="gap-1.5">
                  <Save className="h-4 w-4" />
                  ذخیره سند
                </Button>
              </DialogFooter>
            </div>
          </DialogContent>
        </Dialog>

        {/* ثبت مشتری جدید — دیالوگ داخلی */}
        <Dialog open={newCustOpen} onOpenChange={setNewCustOpen}>
          <DialogContent className="sm:max-w-sm">
            <DialogHeader className="text-right">
              <DialogTitle>ثبت مشتری جدید</DialogTitle>
              <DialogDescription>نام و شماره تماس را وارد کنید؛ بقیه اطلاعات بعداً قابل تکمیل است.</DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="nc-name" className="text-xs">نام مشتری</Label>
                <Input
                  id="nc-name"
                  value={newCustName}
                  onChange={(e) => setNewCustName(e.target.value)}
                  placeholder="مثلاً فروشگاه آرین"
                  className="h-9 text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="nc-phone" className="text-xs">شماره تماس</Label>
                <Input
                  id="nc-phone"
                  dir="ltr"
                  value={newCustPhone}
                  onChange={(e) => setNewCustPhone(toEnDigits(e.target.value))}
                  placeholder="09..."
                  className="h-9 text-left text-xs"
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setNewCustOpen(false)}>
                انصراف
              </Button>
              <Button onClick={submitNewCustomer}>ثبت و انتخاب</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </>
    );
  }

/* ---------------- انتخابگر کالا ---------------- */

function ProductPicker({
  products,
  warehouseId,
  movements,
  currency,
  onPick,
}: {
  products: Product[];
  warehouseId: string;
  movements: StockMovement[];
  currency: "toman" | "rial";
  onPick: (p: Product) => void;
}) {
  return (
    <Command>
      <CommandInput placeholder="جستجو با نام یا کد کالا..." />
      <CommandList className="max-h-72">
        <CommandEmpty>کالایی یافت نشد</CommandEmpty>
        <CommandGroup>
          {products.map((p) => {
            const stock = p.type === "goods" ? stockOf(p.id, warehouseId, movements) : null;
            return (
              <CommandItem
                key={p.id}
                value={`${p.name} ${p.code}`}
                onSelect={() => onPick(p)}
                className="flex items-center justify-between gap-2"
              >
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-xs font-bold">{p.name}</span>
                  <span className="text-[11px] text-muted-foreground">
                    {p.type === "goods" ? "کالا" : "خدمات"}
                    {p.code ? ` — کد ${p.code}` : ""}
                    {stock !== null ? ` — موجودی: ${faNum(stock)}` : ""}
                  </span>
                </span>
                <span className="shrink-0 text-[11px] font-bold tabular-nums">{fmtMoney(p.salePrice, currency)}</span>
              </CommandItem>
            );
          })}
        </CommandGroup>
      </CommandList>
    </Command>
  );
}
