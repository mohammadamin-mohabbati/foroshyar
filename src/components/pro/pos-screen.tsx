"use client";

/* فروش‌یار — صفحه فروش و صندوق (POS)
   فروش سریع حضوری: مرور کالا، اسکن بارکد، سبد فروش و پرداخت ترکیبی */

import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import {
  Banknote,
  CreditCard,
  Landmark,
  Package,
  Plus,
  Printer,
  ReceiptText,
  RefreshCcw,
  ScanBarcode,
  ShoppingCart,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useStore, defaultWarehouseOf } from "@/lib/pro/store";
import {
  moduleEnabled,
  PAY_METHOD_LABEL,
  type DiscountType,
  type Invoice,
  type PayMethod,
  type Product,
  type Warehouse,
} from "@/lib/pro/types";
import { fmtMoney, invoiceTotals, stockOf } from "@/lib/pro/helpers";
import { faNum, toEnDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { InvoicePaper } from "./invoice-paper";
import {
  EmptyState,
  faGroup,
  JalaliDatePicker,
  MoneyInput,
  PageHeader,
  PrintMount,
  QtyInput,
  SectionCard,
  TypeBadge,
} from "./ui";

/* ---------------- ابزارهای محلی ---------------- */

interface CartLine {
  productId: string;
  name: string;
  unit: string;
  qty: number;
  unitPrice: number;
}

interface PayRow {
  method: PayMethod;
  amount: number;
  note: string;
}

function uid(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function showNumber(n: string): string {
  return /^\d+$/.test(n) ? faNum(parseInt(n, 10)) : n;
}

/* شماره بعدی فاکتور فروش — دقیقاً مطابق منطق صفحه فاکتورها */
function nextSaleNumber(list: Invoice[], start: number): string {
  const nums = list
    .filter((i) => i.type === "sale")
    .map((i) => parseInt(i.number, 10))
    .filter((n) => !Number.isNaN(n));
  const maxN = Math.max(0, ...nums);
  return String(Math.max(maxN + 1, start || 1));
}

const PAY_METHOD_ICONS: Record<PayMethod, typeof Banknote> = {
  cash: Banknote,
  card: CreditCard,
  transfer: Landmark,
};

/* ---------------- صفحه فروش و صندوق ---------------- */

export function PosScreen() {
  const products = useStore((s) => s.products);
  const customers = useStore((s) => s.customers);
  const warehouses = useStore((s) => s.warehouses);
  const accounts = useStore((s) => s.accounts);
  const invoices = useStore((s) => s.invoices);
  const stockMovements = useStore((s) => s.stockMovements);
  const profile = useStore((s) => s.profile);
  const currency = profile.currency;
  const barcodeOn = moduleEnabled(profile.modules, "barcode");

  /* سبد و فرم — حالت محلی */
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [customerId, setCustomerId] = useState<string>("none");
  const [warehouseId, setWarehouseId] = useState<string>("");
  const [discountType, setDiscountType] = useState<DiscountType>("amount");
  const [discountValue, setDiscountValue] = useState(0);
  const [taxEnabled, setTaxEnabled] = useState(profile.taxEnabled);
  const [payments, setPayments] = useState<PayRow[]>([{ method: "cash", amount: 0, note: "" }]);
  const [dueDate, setDueDate] = useState<number | null>(null);
  const [saved, setSaved] = useState<Invoice | null>(null);
  const [successOpen, setSuccessOpen] = useState(false);

  const searchRef = useRef<HTMLInputElement>(null);

  /* انبار مؤثر — پیش‌فرض از defaultWarehouseOf */
  const dw: Warehouse | undefined = defaultWarehouseOf(warehouses);
  const effectiveWarehouseId =
    warehouseId && warehouses.some((w) => w.id === warehouseId)
      ? warehouseId
      : dw?.id ?? "";

  /* مرور کالا — فقط کالاهای فعال */
  const filteredProducts = useMemo(() => {
    const q = toEnDigits(search).trim().toLowerCase();
    return products.filter((p) => {
      if (!p.active) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        toEnDigits(p.code).trim().toLowerCase().includes(q)
      );
    });
  }, [products, search]);

  const activeCount = useMemo(() => products.filter((p) => p.active).length, [products]);

  /* موجودی کل همه انبارها برای هر کالا */
  const stockMap = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of products) m.set(p.id, stockOf(p.id, null, stockMovements));
    return m;
  }, [products, stockMovements]);

  const selectedCustomer =
    customerId !== "none" ? customers.find((c) => c.id === customerId) ?? null : null;

  /* جمع‌ها — همان محاسبات فاکتور */
  const totals = useMemo(
    () =>
      invoiceTotals({
        items: cart.map((l) => ({
          qty: l.qty,
          unitPrice: l.unitPrice,
          total: Math.round(l.qty * l.unitPrice),
        })),
        discountType,
        discountValue,
        taxEnabled,
        taxRate: profile.taxRate,
        shipping: 0,
        pointsValue: 0,
      }),
    [cart, discountType, discountValue, taxEnabled, profile.taxRate]
  );

  const paid = useMemo(
    () => payments.reduce((s, p) => s + Math.max(0, p.amount), 0),
    [payments]
  );
  const remaining = Math.max(0, totals.total - paid);

  /* ---------------- عملیات سبد ---------------- */

  const addToCart = (p: Product) => {
    setCart((prev) => {
      const idx = prev.findIndex((l) => l.productId === p.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: next[idx].qty + 1 };
        return next;
      }
      return [
        ...prev,
        { productId: p.id, name: p.name, unit: p.unit, qty: 1, unitPrice: p.salePrice },
      ];
    });
    toast.success(`«${p.name}» به سبد اضافه شد`);
  };

  const updateLine = (idx: number, patch: Partial<CartLine>) =>
    setCart((prev) => prev.map((l, i) => (i === idx ? { ...l, ...patch } : l)));

  const removeLine = (idx: number) => setCart((prev) => prev.filter((_, i) => i !== idx));

  /* ورودی جستجو — Enter یعنی افزودن (سناریوی اسکن بارکد) */
  const handleSearchKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const q = toEnDigits(search).trim().toLowerCase();
    if (!q) return;
    const exact = products.find(
      (p) => p.active && toEnDigits(p.code).trim().toLowerCase() === q
    );
    if (exact) {
      addToCart(exact);
      setSearch("");
      searchRef.current?.focus();
      return;
    }
    if (filteredProducts.length === 1) {
      addToCart(filteredProducts[0]);
      setSearch("");
      searchRef.current?.focus();
      return;
    }
    if (filteredProducts.length === 0) {
      toast.error("کالای مطابق این نام یا بارکد یافت نشد");
    } else {
      toast.warning(`${faNum(filteredProducts.length)} کالا مطابق است؛ از فهرست زیر انتخاب کنید`);
    }
  };

  /* ---------------- پرداخت ---------------- */

  const updatePayment = (idx: number, patch: Partial<PayRow>) =>
    setPayments((prev) => prev.map((p, i) => (i === idx ? { ...p, ...patch } : p)));

  const removePayment = (idx: number) =>
    setPayments((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));

  const addPaymentRow = () =>
    setPayments((prev) => [...prev, { method: "cash", amount: 0, note: "" }]);

  /* دکمه‌های سریع — یک ردیف با کل مانده */
  const quickPay = (method: PayMethod) => {
    const rem = Math.max(0, totals.total - paid);
    setPayments([{ method, amount: rem, note: "" }]);
  };

  const changeDiscountType = (t: DiscountType) => {
    setDiscountType(t);
    setDiscountValue((v) => (t === "percent" ? Math.min(100, v) : v));
  };

  const changeDiscountValue = (n: number) =>
    setDiscountValue(discountType === "percent" ? Math.min(100, n) : n);

  /* ---------------- ثبت فروش ---------------- */

  const resetSale = () => {
    setCart([]);
    setPayments([{ method: "cash", amount: 0, note: "" }]);
    setDiscountType("amount");
    setDiscountValue(0);
    setTaxEnabled(profile.taxEnabled);
    setDueDate(null);
    setCustomerId("none");
    setSearch("");
    setSaved(null);
    requestAnimationFrame(() => searchRef.current?.focus());
  };

  const handleSave = () => {
    if (cart.length === 0) {
      toast.error("سبد فروش خالی است؛ ابتدا کالا اضافه کنید");
      return;
    }
    if (cart.some((l) => !(l.qty > 0))) {
      toast.error("مقدار همه اقلام باید بیشتر از صفر باشد");
      return;
    }
    if (payments.some((p) => p.amount < 0)) {
      toast.error("مبلغ پرداخت نمی‌تواند منفی باشد");
      return;
    }
    if (paid > totals.total) {
      toast.error("مجموع پرداخت‌ها نمی‌تواند از مبلغ نهایی بیشتر باشد");
      return;
    }
    if (!effectiveWarehouseId) {
      toast.error("انباری یافت نشد؛ ابتدا از بخش انبارداری انبار تعریف کنید");
      return;
    }

    const now = Date.now();
    const number = nextSaleNumber(invoices, profile.invoiceStart);
    const inv: Invoice = {
      id: uid(),
      number,
      type: "sale",
      customerId: selectedCustomer?.id ?? null,
      customerName: selectedCustomer?.name ?? "",
      customerPhone: selectedCustomer?.phone ?? "",
      customerAddress: selectedCustomer?.address ?? "",
      customerPostalCode: selectedCustomer?.postalCode ?? "",
      customerSheba: selectedCustomer?.sheba ?? "",
      warehouseId: effectiveWarehouseId,
      items: cart.map((l) => ({
        id: uid(),
        productId: l.productId,
        name: l.name,
        qty: l.qty,
        unit: l.unit,
        unitPrice: l.unitPrice,
        discountType: "amount",
        discountValue: 0,
        total: Math.round(l.qty * l.unitPrice),
      })),
      discountType,
      discountValue,
      taxEnabled,
      taxRate: profile.taxRate,
      shipping: 0,
      payments: payments
        .filter((p) => p.amount > 0)
        .map((p) => ({
          id: uid(),
          method: p.method,
          amount: p.amount,
          accountId: accounts[0]?.id ?? null,
          date: now,
          note: p.note,
        })),
      issueDate: now,
      dueDate: remaining > 0 ? dueDate : null,
      note: "",
      createdAt: now,
      updatedAt: now,
    };

    useStore.getState().saveInvoice(inv);
    toast.success(`فاکتور ${faNum(parseInt(number, 10))} ثبت شد`);
    setSaved(inv);
    setSuccessOpen(true);
  };

  /* ---------------- رابط کاربری ---------------- */

  return (
    <div>
      <PageHeader
        title="فروش و صندوق"
        subtitle="فروش سریع حضوری با اسکن بارکد و پرداخت ترکیبی"
        icon={ScanBarcode}
      />

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_420px]">
        {/* ---------- مرور کالا (ستون راست) ---------- */}
        <SectionCard
          title="کالاها"
          icon={Package}
          actions={
            <span className="text-xs text-muted-foreground">{faNum(filteredProducts.length)} مورد</span>
          }
        >
          <div className="space-y-3">
            <div className="relative">
              <ScanBarcode className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                ref={searchRef}
                autoFocus
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={handleSearchKey}
                placeholder="جستجوی نام یا کد بارکد…"
                className="h-11 bg-background ps-9 pe-8 text-sm"
              />
              {search && (
                <button
                  onClick={() => {
                    setSearch("");
                    searchRef.current?.focus();
                  }}
                  aria-label="پاک‌کردن جستجو"
                  className="absolute end-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted-foreground hover:bg-muted"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            {barcodeOn && (
              <p className="text-[11px] text-muted-foreground">
                بارکد را اسکن کنید یا نام کالا را بنویسید و Enter بزنید تا به سبد اضافه شود.
              </p>
            )}

            {activeCount === 0 ? (
              <EmptyState
                icon={Package}
                title="کالای فعالی ثبت نشده است"
                desc="برای فروش سریع، ابتدا از بخش «کالاها و خدمات» کالا اضافه یا فعال کنید."
              />
            ) : filteredProducts.length === 0 ? (
              <EmptyState
                icon={ScanBarcode}
                title="کالای مطابق یافت نشد"
                desc="نام یا بارکد دیگری را جستجو کنید."
              />
            ) : (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 2xl:grid-cols-4">
                {filteredProducts.map((p) => {
                  const stock = stockMap.get(p.id) ?? 0;
                  return (
                    <button
                      key={p.id}
                      onClick={() => addToCart(p)}
                      className="flex flex-col gap-1.5 rounded-xl border bg-card p-3 text-right transition-colors hover:border-primary/50 hover:bg-tint/40 active:scale-[0.98]"
                    >
                      <div className="flex w-full items-start justify-between gap-2">
                        <span className="min-w-0 flex-1 truncate text-sm font-bold">{p.name}</span>
                        {p.type === "service" ? (
                          <TypeBadge type="service" />
                        ) : (
                          <Badge
                            variant="secondary"
                            className={cn(
                              "shrink-0 border-transparent text-[10px] font-bold",
                              stock <= 0 ? "bg-danger-soft text-danger-text" : "bg-muted text-muted-foreground"
                            )}
                          >
                            موجودی {faNum(stock)}
                          </Badge>
                        )}
                      </div>
                      <div className="flex w-full items-center justify-between gap-2 text-xs">
                        <span className="font-extrabold tabular-nums text-brand">
                          {fmtMoney(p.salePrice, currency)}
                        </span>
                        <span className="text-muted-foreground">{p.unit}</span>
                      </div>
                      {barcodeOn && p.code && (
                        <span dir="ltr" className="w-full truncate text-left text-[10px] text-muted-foreground">
                          {p.code}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </SectionCard>

        {/* ---------- سبد فروش و پرداخت (ستون چپ) ---------- */}
        <div className="fy-scrollbar max-h-[calc(100vh-2rem)] overflow-y-auto xl:sticky xl:top-4">
          <SectionCard
            title="سبد فروش"
            icon={ShoppingCart}
            contentClassName="space-y-4"
            actions={
              <Button
                variant="ghost"
                size="sm"
                className="h-8 gap-1 text-xs text-danger-text hover:text-danger-text"
                onClick={() => setCart([])}
                disabled={cart.length === 0}
              >
                <Trash2 className="h-3.5 w-3.5" />
                خالی‌کردن
              </Button>
            }
          >
            {/* مشتری و انبار */}
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">مشتری</Label>
                <Select value={customerId} onValueChange={setCustomerId}>
                  <SelectTrigger className="h-10 text-xs">
                    <SelectValue placeholder="مشتری عمومی" />
                  </SelectTrigger>
                  <SelectContent className="max-h-64">
                    <SelectItem value="none">مشتری عمومی</SelectItem>
                    {customers.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">انبار</Label>
                <Select value={effectiveWarehouseId} onValueChange={setWarehouseId}>
                  <SelectTrigger className="h-10 text-xs">
                    <SelectValue placeholder="انتخاب انبار" />
                  </SelectTrigger>
                  <SelectContent className="max-h-64">
                    {warehouses.map((w) => (
                      <SelectItem key={w.id} value={w.id}>
                        {w.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* اقلام سبد */}
            {cart.length === 0 ? (
              <EmptyState
                icon={ShoppingCart}
                title="سبد فروش خالی است"
                desc="از فهرست کالاها انتخاب کنید یا بارکد را اسکن کنید."
              />
            ) : (
              <ul className="space-y-2.5">
                {cart.map((l, idx) => (
                  <li key={l.productId} className="rounded-xl border p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="min-w-0 flex-1 truncate text-sm font-bold">{l.name}</span>
                      <button
                        aria-label={`حذف ${l.name} از سبد`}
                        onClick={() => removeLine(idx)}
                        className="rounded-lg p-1.5 text-muted-foreground hover:bg-danger-soft hover:text-danger-text"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <QtyInput
                        value={l.qty}
                        onChange={(n) => updateLine(idx, { qty: n })}
                        className="h-9 w-16 shrink-0 text-xs"
                      />
                      <span className="shrink-0 text-xs text-muted-foreground">×</span>
                      <MoneyInput
                        value={l.unitPrice}
                        onChange={(n) => updateLine(idx, { unitPrice: n })}
                        className="h-9 min-w-0 flex-1 text-xs"
                      />
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2 border-t border-dashed pt-2 text-xs">
                      <span className="text-muted-foreground">
                        {faNum(l.qty)} {l.unit} × {faGroup(l.unitPrice)}
                      </span>
                      <span className="font-extrabold tabular-nums">
                        {faGroup(Math.round(l.qty * l.unitPrice))}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {/* جمع‌ها و تخفیف و مالیات */}
            <div className="space-y-2 rounded-xl border bg-muted/50 p-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">جمع اقلام</span>
                <span className="font-bold tabular-nums">{fmtMoney(totals.itemsGross, currency)}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="shrink-0 text-muted-foreground">تخفیف</span>
                <Select value={discountType} onValueChange={(v) => changeDiscountType(v as DiscountType)}>
                  <SelectTrigger className="h-8 w-24 shrink-0 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="amount">مبلغ</SelectItem>
                    <SelectItem value="percent">درصد</SelectItem>
                  </SelectContent>
                </Select>
                <MoneyInput
                  value={discountValue}
                  onChange={changeDiscountValue}
                  className="h-8 min-w-0 flex-1 text-xs"
                />
              </div>
              {totals.invoiceDiscount > 0 && (
                <div className="flex items-center justify-between gap-2 text-success">
                  <span>تخفیف اعمال‌شده</span>
                  <span className="font-bold tabular-nums">
                    −{fmtMoney(totals.invoiceDiscount, currency)}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-muted-foreground">
                  مالیات ({faNum(profile.taxRate)}٪)
                  <Switch checked={taxEnabled} onCheckedChange={(v) => setTaxEnabled(v)} aria-label="مالیات" />
                </span>
                <span
                  className={cn(
                    "font-bold tabular-nums",
                    taxEnabled ? "" : "text-muted-foreground line-through opacity-60"
                  )}
                >
                  {fmtMoney(totals.tax, currency)}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 rounded-xl border border-primary/40 bg-tint px-3 py-2.5">
              <span className="text-sm font-extrabold">مبلغ نهایی</span>
              <span className="text-lg font-black tabular-nums text-brand">
                {fmtMoney(totals.total, currency)}
              </span>
            </div>

            {/* پرداخت */}
            <div className="space-y-2.5">
              <p className="flex items-center gap-1.5 text-xs font-extrabold text-muted-foreground">
                <Wallet className="h-3.5 w-3.5" />
                پرداخت
              </p>

              <div className="grid grid-cols-3 gap-2">
                <Button variant="secondary" size="sm" className="h-9 gap-1 text-xs" onClick={() => quickPay("cash")}>
                  <Banknote className="h-3.5 w-3.5" />
                  تسویه کامل نقدی
                </Button>
                <Button variant="secondary" size="sm" className="h-9 gap-1 text-xs" onClick={() => quickPay("card")}>
                  <CreditCard className="h-3.5 w-3.5" />
                  کارت‌خوان
                </Button>
                <Button variant="secondary" size="sm" className="h-9 gap-1 text-xs" onClick={() => quickPay("transfer")}>
                  <Landmark className="h-3.5 w-3.5" />
                  حواله
                </Button>
              </div>

              <div className="space-y-2">
                {payments.map((p, idx) => {
                  const Icon = PAY_METHOD_ICONS[p.method];
                  return (
                    <div key={idx} className="flex items-center gap-2">
                      <Select
                        value={p.method}
                        onValueChange={(v) => updatePayment(idx, { method: v as PayMethod })}
                      >
                        <SelectTrigger className="h-10 w-36 shrink-0 text-xs">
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
                      <MoneyInput
                        value={p.amount}
                        onChange={(n) => updatePayment(idx, { amount: n })}
                        className="h-10 min-w-0 flex-1"
                      />
                      <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                      {payments.length > 1 && (
                        <button
                          aria-label="حذف ردیف پرداخت"
                          onClick={() => removePayment(idx)}
                          className="rounded-lg p-1.5 text-muted-foreground hover:bg-danger-soft hover:text-danger-text"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  );
                })}
                <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs" onClick={addPaymentRow}>
                  <Plus className="h-3.5 w-3.5" />
                  افزودن پرداخت
                </Button>
              </div>

              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-muted-foreground">پرداخت‌شده</span>
                <span className="font-bold tabular-nums">{fmtMoney(paid, currency)}</span>
              </div>

              {remaining > 0 && (
                <div className="space-y-2 rounded-xl border bg-warning-soft px-3 py-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs font-bold text-warning">
                    <span>مانده (نسیه)</span>
                    <span className="tabular-nums">{fmtMoney(remaining, currency)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Label className="shrink-0 text-xs text-muted-foreground">سررسید نسیه</Label>
                    <JalaliDatePicker
                      value={dueDate}
                      onChange={setDueDate}
                      clearable
                      placeholder="انتخاب سررسید (اختیاری)"
                      className="h-9 min-w-0 flex-1 text-xs"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* ثبت فروش */}
            <Button className="h-12 w-full gap-2 text-sm font-extrabold" onClick={handleSave}>
              <ReceiptText className="h-4.5 w-4.5" />
              ثبت فروش و صدور فاکتور
            </Button>
            {remaining > 0 && (
              <p className="-mt-2 text-center text-[11px] text-muted-foreground">
                پرداخت جزئی مجاز است؛ مانده به‌عنوان نسیه در پرونده مشتری ثبت می‌شود.
              </p>
            )}
          </SectionCard>
        </div>
      </div>

      {/* ---------- حالت موفقیت: پیش‌نمایش و چاپ رسید ---------- */}
      <Dialog
        open={successOpen && Boolean(saved)}
        onOpenChange={(o) => {
          setSuccessOpen(o);
          if (!o) resetSale();
        }}
      >
        <DialogContent className="grid gap-0 p-0 sm:max-w-3xl">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-6 py-4">
            <DialogHeader className="text-right">
              <DialogTitle>
                فروش ثبت شد — فاکتور {saved ? showNumber(saved.number) : ""}
              </DialogTitle>
              <DialogDescription className="sr-only">
                فاکتور فروش با موفقیت صادر شد و امکان چاپ رسید وجود دارد.
              </DialogDescription>
            </DialogHeader>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 text-xs"
                onClick={() => {
                  setSuccessOpen(false);
                  resetSale();
                }}
              >
                <RefreshCcw className="h-4 w-4" />
                فروش جدید
              </Button>
              <Button size="sm" className="gap-1.5 text-xs" onClick={() => window.print()}>
                <Printer className="h-4 w-4" />
                چاپ رسید
              </Button>
            </div>
          </div>
          <div className="fy-scrollbar max-h-[70vh] overflow-y-auto bg-muted/50 p-4 md:p-6">
            {saved && <InvoicePaper invoice={saved} />}
          </div>
        </DialogContent>
      </Dialog>

      {/* نسخه چاپی رسید — همان مکانیزم پیش‌نمایش فاکتور */}
      {saved && successOpen && (
        <PrintMount>
          <div className="fy-print-sheet">
            <InvoicePaper invoice={saved} />
          </div>
        </PrintMount>
      )}
    </div>
  );
}
