"use client";

/* صدور و ویرایش فاکتور */

import { useEffect, useMemo, useState } from "react";
import {
  BadgePercent,
  Banknote,
  MapPin,
  Package,
  Plus,
  Trash2,
  UserRound,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  hasItemDiscount,
  invoiceTotals,
  itemLineTotal,
  itemUnitPrice,
  nextInvoiceNumber,
  useStore,
  type DiscountType,
  type EditorDraft,
  type Invoice,
  type InvoiceItem,
  type InvoiceStatus,
} from "@/lib/store";
import { faDate, faMoney, faNum, toEnDigits, toFa } from "@/lib/persian";
import { MoneyInput, QtyInput, ScreenHeader, TypeBadge } from "./ui-bits";
import { CustomerPicker, ProductPicker } from "./pickers";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { productStock } from "@/lib/store";

export function InvoiceEditor({
  editId,
  onBack,
  onSaved,
}: {
  editId: string | null;
  onBack: () => void;
  onSaved: (id: string, goPreview: boolean) => void;
}) {
  const invoices = useStore((s) => s.invoices);
  const products = useStore((s) => s.products);
  const customers = useStore((s) => s.customers);
  const profile = useStore((s) => s.profile);
  const saveInvoice = useStore((s) => s.saveInvoice);
  const setEditorDraft = useStore((s) => s.setEditorDraft);

  const existing = useMemo(
    () => (editId ? invoices.find((i) => i.id === editId) ?? null : null),
    [editId, invoices]
  );

  /* پیش‌نویس نیمه‌کاره (ذخیره‌ی خودکار) — فقط برای صدور جدید، یک‌بار در شروع خوانده می‌شود
     تا وقتی کاربر وسط کار برگشت (مشتری آمد، اپ بسته شد)، داده‌ها پرپره نشود */
  const [restored] = useState<EditorDraft | null>(() =>
    existing ? null : useStore.getState().editorDraft
  );

  const [number, setNumber] = useState(() => {
    if (existing) return existing.number;
    if (restored?.number) {
      const dup = useStore
        .getState()
        .invoices.some((i) => i.number === restored.number);
      if (!dup) return restored.number;
    }
    return String(nextInvoiceNumber(useStore.getState()));
  });
  const [customerName, setCustomerName] = useState(
    existing?.customerName ?? restored?.customerName ?? ""
  );
  const [customerPhone, setCustomerPhone] = useState(
    existing?.customerPhone ?? restored?.customerPhone ?? ""
  );
  const [customerAddress, setCustomerAddress] = useState(
    existing?.customerAddress ?? restored?.customerAddress ?? ""
  );
  const [customerPostalCode, setCustomerPostalCode] = useState(
    existing?.customerPostalCode ?? restored?.customerPostalCode ?? ""
  );
  const [customerSheba, setCustomerSheba] = useState(
    existing?.customerSheba ?? restored?.customerSheba ?? ""
  );
  const [note, setNote] = useState(existing?.note ?? restored?.note ?? "");
  const [items, setItems] = useState<InvoiceItem[]>(
    existing?.items ?? restored?.items ?? []
  );
  const [discountType, setDiscountType] = useState<DiscountType>(
    existing?.discountType ?? restored?.discountType ?? "percent"
  );
  const [discountValue, setDiscountValue] = useState(
    existing?.discountValue ?? restored?.discountValue ?? 0
  );
  const [taxEnabled, setTaxEnabled] = useState(
    existing?.taxEnabled ?? restored?.taxEnabled ?? profile.taxEnabled
  );
  const [taxRate, setTaxRate] = useState(
    existing?.taxRate ?? restored?.taxRate ?? profile.taxRate
  );
  const [paidAmount, setPaidAmount] = useState<number>(
    existing?.paidAmount ?? restored?.paidAmount ?? 0
  );

  /* اعلام بازیابی — یک‌بار */
  useEffect(() => {
    if (!restored) return;
    const hasContent =
      restored.items.length > 0 ||
      restored.customerName.trim() ||
      restored.customerPhone.trim() ||
      restored.note.trim();
    if (hasContent) toast.info("پیش‌نویس بازیابی شد");
  }, []);

  const [manualOpen, setManualOpen] = useState(false);
  const [mName, setMName] = useState("");
  const [mPrice, setMPrice] = useState(0);
  const [mQty, setMQty] = useState(1);

  /* دیالوگ تخفیف جشنواره‌ای قلم — جدا از تخفیف کلی فاکتور */
  const [discItem, setDiscItem] = useState<{
    id: string;
    name: string;
    type: DiscountType;
    value: number;
  } | null>(null);
  const discTarget = discItem ? items.find((x) => x.id === discItem.id) ?? null : null;

  function openItemDiscount(it: InvoiceItem) {
    setDiscItem({
      id: it.id,
      name: it.name,
      type: it.discountType ?? "percent",
      value: it.discountValue ?? 0,
    });
  }

  function applyItemDiscount() {
    if (!discItem) return;
    const value = Math.max(0, discItem.value);
    setItems((prev) =>
      prev.map((x) =>
        x.id === discItem.id
          ? {
              ...x,
              discountType: discItem.type,
              discountValue: discItem.type === "percent" ? Math.min(100, value) : value,
            }
          : x
      )
    );
    setDiscItem(null);
  }

  function removeItemDiscount() {
    if (!discItem) return;
    setItems((prev) =>
      prev.map((x) =>
        x.id === discItem.id
          ? { ...x, discountType: undefined, discountValue: undefined }
          : x
      )
    );
    setDiscItem(null);
  }

  const totals = useMemo(
    () =>
      invoiceTotals({
        items,
        discountType,
        discountValue,
        taxEnabled,
        taxRate,
      }),
    [items, discountType, discountValue, taxEnabled, taxRate]
  );

  /* وضعیت پرداخت مشتق از مبلغ پرداخت‌شده — منبع واحد حقیقت */
  const payState =
    totals.total > 0 && paidAmount >= totals.total
      ? "paid"
      : paidAmount > 0
        ? "partial"
        : "pending";
  const draftStatus: InvoiceStatus = payState === "paid" ? "paid" : "pending";
  const liveRemaining = Math.max(0, totals.total - Math.min(paidAmount, totals.total));

  /* انتخاب مشتری از لیست کشویی — پرکردن خودکار همه فیلدها */
  const selectedCustomer = useMemo(() => {
    const name = customerName.trim();
    if (!name) return null;
    return customers.find((c) => c.name.trim() === name) ?? null;
  }, [customers, customerName]);

  function pickCustomer(c: (typeof customers)[number] | null) {
    if (c) {
      setCustomerName(c.name);
      setCustomerPhone(c.phone);
      setCustomerAddress(c.address || "");
      setCustomerPostalCode(c.postalCode || "");
      setCustomerSheba(c.sheba || "");
    } else {
      setCustomerName("");
      setCustomerPhone("");
      setCustomerAddress("");
      setCustomerPostalCode("");
      setCustomerSheba("");
    }
  }

  /* افزودن کالای ثبت‌شده از لیست کشویی — با هشدار کمبود موجودی */
  function addRegisteredProduct(p: (typeof products)[number]) {
    setItems((prev) => {
      const idx = prev.findIndex((it) => it.name === p.name && it.price === p.price);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], qty: copy[idx].qty + 1 };
        return copy;
      }
      return [
        ...prev,
        {
          id: crypto.randomUUID(),
          name: p.name,
          price: p.price,
          qty: 1,
          unit: p.unit || "عدد",
          productId: p.id,
        },
      ];
    });
    if (p.type === "goods") {
      const stock = productStock(p.id, useStore.getState().stockMovements);
      if (p.minStock > 0 && stock <= p.minStock) {
        toast.warning(`موجودی «${p.name}» کم است — ${faNum(stock)} عدد در انبار`);
      }
    }
  }

  function addManual() {
    if (!mName.trim()) {
      toast.error("نام را وارد کنید");
      return;
    }
    if (mPrice <= 0) {
      toast.error("قیمت واحد را وارد کنید");
      return;
    }
    setItems((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        name: mName.trim(),
        price: mPrice,
        qty: Math.max(1, mQty),
        unit: "عدد",
      },
    ]);
    setMName("");
    setMPrice(0);
    setMQty(1);
    setManualOpen(false);
  }

  function setQty(id: string, qty: number) {
    // بدون سقف تعداد — برای فروش کالاهای ریز (مثلاً ۵۰٬۰۰۰ عدد)
    setItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, qty: Math.max(1, qty) } : it))
    );
  }

  function setPrice(id: string, price: number) {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, price } : it)));
  }

  function removeItem(id: string) {
    setItems((prev) => prev.filter((it) => it.id !== id));
  }

  /* ذخیره‌ی خودکار پیش‌نویس — ۴۰۰ms بعد از آخرین تغییر؛
     فرم خالی پاک می‌شود تا پیش‌نویس بی‌مصرف باقی نماند */
  useEffect(() => {
    if (existing) return; // ویرایش فاکتور موجود — دست به پیش‌نویس صدور جدید نمی‌زند
    const t = setTimeout(() => {
      const empty =
        items.length === 0 &&
        !customerName.trim() &&
        !customerPhone.trim() &&
        !customerAddress.trim() &&
        !note.trim();
      setEditorDraft(
        empty
          ? null
          : {
              number,
              customerName,
              customerPhone,
              customerAddress,
              customerPostalCode,
              customerSheba,
              note,
              items,
              discountType,
              discountValue,
              taxEnabled,
              taxRate,
              status: draftStatus,
              paidAmount,
              savedAt: Date.now(),
            }
      );
    }, 400);
    return () => clearTimeout(t);
  }, [
    existing,
    number,
    customerName,
    customerPhone,
    customerAddress,
    customerPostalCode,
    customerSheba,
    note,
    items,
    discountType,
    discountValue,
    taxEnabled,
    taxRate,
    draftStatus,
    paidAmount,
    setEditorDraft,
  ]);

  function save(goPreview: boolean) {
    if (items.length === 0) {
      toast.error("حداقل یک کالا یا خدمات اضافه کنید");
      return;
    }
    if (!number.trim()) {
      toast.error("شماره فاکتور را وارد کنید");
      return;
    }
    const dup = invoices.some(
      (i) => i.id !== (existing?.id ?? "") && i.number === number.trim()
    );
    if (dup) {
      toast.error("این شماره فاکتور قبلاً استفاده شده است");
      return;
    }
    /* وضعیت و پرداخت از هم مشتق می‌شوند:
       پرداخت >= جمع → تسویه کامل؛ بین ۱ تا جمع-۱ → نیمه‌تسویه؛ ۰ → در انتظار */
    const finalPaid =
      paidAmount >= totals.total
        ? totals.total
        : Math.max(0, Math.min(paidAmount, totals.total));
    const finalStatus: InvoiceStatus = finalPaid >= totals.total ? "paid" : "pending";
    const inv: Invoice = {
      id: existing?.id ?? crypto.randomUUID(),
      number: number.trim(),
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      customerAddress: customerAddress.trim(),
      customerPostalCode: customerPostalCode.trim(),
      customerSheba: customerSheba.trim(),
      items,
      discountType,
      discountValue,
      taxEnabled,
      taxRate,
      status: finalStatus,
      paidAmount: finalPaid,
      note: note.trim(),
      createdAt: existing?.createdAt ?? Date.now(),
    };
    saveInvoice(inv);
    setEditorDraft(null); // پیش‌نویس نیمه‌کاره دیگر لازم نیست
    toast.success(goPreview ? "فاکتور صادر شد" : "پیش‌نویس ذخیره شد");
    onSaved(inv.id, goPreview);
  }

  return (
    <div className="min-h-screen bg-background">
      <ScreenHeader title={existing ? "ویرایش فاکتور" : "صدور فاکتور"} onBack={onBack} />

      <div className="space-y-4 px-4 pb-44 pt-4">
        {/* اطلاعات مشتری */}
        <section className="rounded-2xl border bg-card p-4">
          <h2 className="mb-3 text-sm font-extrabold">اطلاعات مشتری</h2>

          {/* لیست کشویی مشتری‌های ثبت‌شده */}
          <div className="mb-3">
            <CustomerPicker
              selected={selectedCustomer ? { name: selectedCustomer.name, phone: selectedCustomer.phone } : customerName.trim() ? { name: customerName, phone: customerPhone } : null}
              onSelect={pickCustomer}
            />
          </div>

          <div className="space-y-3">
            <div className="relative">
              <UserRound className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="نام مشتری (اختیاری) — برای مشتری عمومی خالی بگذارید"
                className="h-11 rounded-xl bg-muted/40 pr-9"
              />
            </div>
            <Input
              value={customerPhone}
              onChange={(e) =>
                setCustomerPhone(e.target.value.replace(/[^\d]/g, "").slice(0, 11))
              }
              placeholder="شماره تماس مشتری (اختیاری)"
              inputMode="tel"
              dir="ltr"
              maxLength={11}
              aria-label="شماره تماس مشتری — حداکثر ۱۱ رقم"
              className="h-11 rounded-xl bg-muted/40 text-left"
            />

            {/* فیلدهای آدرس، کدپستی و شبا — با انتخاب مشتری از لیست خودکار پر می‌شوند */}
            <div className="rounded-2xl border border-dashed bg-muted/20 p-3">
              <p className="mb-2.5 flex items-center gap-1.5 text-[11px] font-extrabold text-brand">
                <MapPin className="h-3.5 w-3.5" />
                اطلاعات بیشتر مشتری (اختیاری)
              </p>
              <div className="space-y-3">
                <Textarea
                  value={customerAddress}
                  onChange={(e) => setCustomerAddress(e.target.value)}
                  placeholder="آدرس دقیق مشتری"
                  rows={2}
                  aria-label="آدرس دقیق مشتری"
                  className="resize-none rounded-xl bg-card"
                />
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="c-postal" className="text-[10.5px] text-muted-foreground">
                      کدپستی
                    </Label>
                    <Input
                      id="c-postal"
                      value={customerPostalCode ? toFa(customerPostalCode) : ""}
                      onChange={(e) =>
                        setCustomerPostalCode(
                          toEnDigits(e.target.value).replace(/\D/g, "").slice(0, 10)
                        )
                      }
                      placeholder="۱۰ رقم"
                      inputMode="numeric"
                      aria-label="کدپستی — ۱۰ رقم"
                      className="h-10 rounded-xl bg-card text-left"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="c-sheba" className="text-[10.5px] text-muted-foreground">
                      شماره شبا مشتری
                    </Label>
                    <div
                      dir="ltr"
                      className="flex h-10 items-stretch overflow-hidden rounded-xl border border-input bg-card transition-colors focus-within:border-ring"
                    >
                      <span className="flex select-none items-center border-l border-input bg-muted px-2 text-[10px] font-extrabold text-muted-foreground">
                        IR
                      </span>
                      <input
                        id="c-sheba"
                        value={toEnDigits(customerSheba).replace(/\D/g, "")}
                        onChange={(e) =>
                          setCustomerSheba(e.target.value.replace(/\D/g, "").slice(0, 24))
                        }
                        inputMode="numeric"
                        aria-label="شماره شبا مشتری بدون پیشوند IR"
                        placeholder="240570077700013977128001"
                        className="h-full w-full bg-transparent px-2 text-left text-[11px] tabular-nums outline-none placeholder:text-muted-foreground"
                      />
                    </div>
                  </div>
                </div>
                <p className="text-[10px] leading-4 text-muted-foreground">
                  با انتخاب مشتری از لیست، این فیلدها از اطلاعات ثبت‌شده او پر می‌شوند و در خروجی اکسل «باشگاه مشتریان» هم می‌آیند
                </p>
              </div>
            </div>

            <Textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="توضیحات فاکتور (اختیاری)"
              rows={2}
              className="resize-none rounded-xl bg-muted/40"
            />
          </div>
        </section>

        {/* افزودن کالا */}
        <section className="rounded-2xl border bg-card p-4">
          <h2 className="mb-3 text-sm font-extrabold">افزودن کالا یا خدمات</h2>

          {/* لیست کشویی کالاهای ثبت‌شده */}
          <ProductPicker onPick={addRegisteredProduct} />

          <button
            type="button"
            onClick={() => setManualOpen(true)}
            className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed py-2.5 text-xs font-bold text-brand transition-colors hover:bg-tint"
          >
            <Plus className="h-4 w-4" />
            افزودن دستی کالا یا خدمات
          </button>

          {/* اقلام */}
          {items.length > 0 && (
            <div className="mt-3 overflow-hidden rounded-xl border">
              <div className="flex items-center gap-2 bg-tint px-3 py-2 text-[10px] font-bold text-deep">
                <span className="w-6 text-center">ردیف</span>
                <span className="flex-1">نام کالا / خدمات</span>
                <span className="w-24 text-center">تعداد و قیمت واحد</span>
                <span className="w-16 text-center">جمع</span>
                <span className="w-6" />
              </div>
              <div className="divide-y">
                {items.map((it, idx) => (
                  <div key={it.id} className="flex items-center gap-2 bg-card px-3 py-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-bold text-muted-foreground">
                      {toFa(idx + 1)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold">{it.name}</p>
                      <p className="text-[10px] text-muted-foreground">{toFa(it.unit)}</p>
                    </div>
                    <div className="flex w-24 shrink-0 flex-col items-center gap-1">
                      <QtyInput
                        value={it.qty}
                        onChange={(n) => setQty(it.id, n)}
                        ariaLabel={`تعداد ${it.name}`}
                        className="h-6 w-11 rounded-md text-xs"
                      />
                      <MoneyInput
                        value={it.price}
                        onChange={(n) => setPrice(it.id, n)}
                        className="h-6 w-[88px] rounded-md border-0 bg-muted/60 px-1 text-[10px]"
                      />
                      {/* تخفیف جشنواره‌ای قلم — قیمت اصلی خط‌خورده، کوچک‌تر و بالاتر؛ قیمت با تخفیف جای آن می‌نشیند */}
                      <button
                        type="button"
                        onClick={() => openItemDiscount(it)}
                        aria-label={
                          hasItemDiscount(it)
                            ? `ویرایش تخفیف ${it.name}`
                            : `افزودن تخفیف به ${it.name}`
                        }
                        className={cn(
                          "flex h-4 max-w-full items-center justify-center gap-1 rounded px-1 text-[9px] leading-none transition-colors",
                          hasItemDiscount(it)
                            ? "bg-tint font-extrabold text-brand"
                            : "font-bold text-muted-foreground/70 hover:text-brand"
                        )}
                      >
                        {hasItemDiscount(it) ? (
                          <>
                            <span className="shrink-0 text-muted-foreground line-through decoration-destructive/70">
                              {faNum(it.price)}
                            </span>
                            <span className="shrink-0">{faNum(itemUnitPrice(it))}</span>
                          </>
                        ) : (
                          <>
                            <BadgePercent className="h-2.5 w-2.5 shrink-0" />
                            <span className="shrink-0">تخفیف</span>
                          </>
                        )}
                      </button>
                    </div>
                    <span className="w-16 shrink-0 text-center text-[11px] font-extrabold tabular-nums text-brand">
                      {faNum(itemLineTotal(it))}
                    </span>
                    <button
                      type="button"
                      aria-label={`حذف ${it.name}`}
                      onClick={() => removeItem(it.id)}
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-destructive/70 hover:bg-destructive/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* تخفیف، مالیات و جمع */}
        <section className="space-y-3 rounded-2xl border bg-card p-4">
          <h2 className="text-sm font-extrabold">تخفیف و مالیات</h2>

          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground">نوع تخفیف</span>
            <div className="flex overflow-hidden rounded-lg border">
              <button
                type="button"
                onClick={() => setDiscountType("percent")}
                className={cn(
                  "px-4 py-1.5 text-xs font-bold",
                  discountType === "percent" ? "bg-primary text-primary-foreground" : "bg-card"
                )}
              >
                درصد
              </button>
              <button
                type="button"
                onClick={() => setDiscountType("amount")}
                className={cn(
                  "px-4 py-1.5 text-xs font-bold",
                  discountType === "amount" ? "bg-primary text-primary-foreground" : "bg-card"
                )}
              >
                مبلغ ({profile.currency === "toman" ? "تومان" : "ریال"})
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground">
              {discountType === "percent" ? "مقدار تخفیف (٪)" : "مبلغ تخفیف"}
            </span>
            <MoneyInput
              value={discountValue}
              onChange={setDiscountValue}
              placeholder="۰"
              className="h-9 w-28 rounded-lg bg-muted/40 text-left"
            />
          </div>

          <div className="flex items-center justify-between gap-2 border-t pt-3">
            <span className="text-xs text-muted-foreground">مالیات بر ارزش افزوده</span>
            <div className="flex items-center gap-2">
              <MoneyInput
                value={taxRate}
                onChange={(n) => setTaxRate(Math.min(100, n))}
                disabled={!taxEnabled}
                className="h-9 w-16 rounded-lg bg-muted/40 text-left"
              />
              <span className={cn("text-xs font-bold", !taxEnabled && "opacity-40")}>٪</span>
              <Switch checked={taxEnabled} onCheckedChange={setTaxEnabled} aria-label="فعال‌سازی مالیات" />
            </div>
          </div>

          <div className="space-y-1.5 border-t pt-3 text-xs">
            <div className="flex justify-between">
              <span className="text-muted-foreground">جمع کل</span>
              <span className="font-bold tabular-nums">
                {faMoney(totals.subtotal, profile.currency)}
              </span>
            </div>
            {totals.itemsDiscount > 0 && (
              <div className="flex justify-between text-destructive">
                <span>تخفیف اقلام</span>
                <span className="font-bold tabular-nums">
                  ‎-{faMoney(totals.itemsDiscount, profile.currency)}
                </span>
              </div>
            )}
            {totals.discount > 0 && (
              <div className="flex justify-between text-destructive">
                <span>{totals.itemsDiscount > 0 ? "تخفیف کلی" : "تخفیف"}</span>
                <span className="font-bold tabular-nums">
                  ‎-{faMoney(totals.discount, profile.currency)}
                </span>
              </div>
            )}
            {taxEnabled && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">مالیات ({faNum(taxRate)}٪)</span>
                <span className="font-bold tabular-nums">
                  {faMoney(totals.tax, profile.currency)}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between rounded-xl bg-tint p-3">
              <span className="text-sm font-extrabold text-deep">مبلغ نهایی</span>
              <span className="text-base font-extrabold tabular-nums text-brand">
                {faMoney(totals.total, profile.currency)}
              </span>
            </div>
          </div>
        </section>

        {/* پرداخت مشتری و شماره */}
        <section className="space-y-3 rounded-2xl border bg-card p-4">
          <h2 className="flex items-center gap-2 text-sm font-extrabold">
            <Banknote className="h-4 w-4 text-brand" />
            پرداخت مشتری
          </h2>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setPaidAmount(0)}
              className={cn(
                "h-10 rounded-xl border text-xs font-bold transition-colors",
                payState === "pending"
                  ? "border-warning/60 bg-warning-soft text-warning"
                  : "text-muted-foreground"
              )}
            >
              پرداخت نشده
            </button>
            <button
              type="button"
              onClick={() =>
                setPaidAmount((prev) =>
                  prev > 0 && prev < totals.total
                    ? prev
                    : Math.max(1, Math.round(totals.total / 2))
                )
              }
              className={cn(
                "h-10 rounded-xl border text-xs font-bold transition-colors",
                payState === "partial"
                  ? "border-warning/60 bg-warning-soft text-warning"
                  : "text-muted-foreground"
              )}
            >
              پرداخت جزئی
            </button>
            <button
              type="button"
              onClick={() => setPaidAmount(totals.total)}
              className={cn(
                "h-10 rounded-xl border text-xs font-bold transition-colors",
                payState === "paid"
                  ? "border-primary bg-tint text-brand"
                  : "text-muted-foreground"
              )}
            >
              تسویه کامل
            </button>
          </div>

          {payState === "partial" && (
            <div className="space-y-2.5 rounded-xl bg-muted/40 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold">مبلغ پرداخت‌شده</span>
                <MoneyInput
                  value={paidAmount}
                  onChange={(n) => setPaidAmount(Math.min(n, totals.total))}
                  className="h-9 w-32 rounded-lg bg-card text-left"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10.5px] text-muted-foreground">درصد سریع:</span>
                {[25, 50, 75].map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPaidAmount(Math.round((totals.total * p) / 100))}
                    className="rounded-full border bg-card px-3 py-1 text-[10.5px] font-bold text-brand transition-colors hover:bg-tint active:scale-95"
                  >
                    {faNum(p)}٪
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* خلاصه زنده پرداخت */}
          <div className="space-y-1.5 rounded-xl bg-tint p-3 text-xs">
            <div className="flex justify-between">
              <span className="text-deep">مبلغ نهایی</span>
              <span className="font-extrabold tabular-nums text-brand">
                {faMoney(totals.total, profile.currency)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-deep">پرداخت‌شده</span>
              <span className="font-bold tabular-nums text-brand">
                {faMoney(Math.min(paidAmount, totals.total), profile.currency)}
              </span>
            </div>
            <div className="flex justify-between border-t border-dashed pt-1.5">
              <span className="font-bold text-deep">مانده</span>
              <span
                className={cn(
                  "font-extrabold tabular-nums",
                  liveRemaining > 0 ? "text-destructive" : "text-brand"
                )}
              >
                {liveRemaining > 0
                  ? faMoney(liveRemaining, profile.currency)
                  : "تسویه شده"}
              </span>
            </div>
          </div>

          <div className="flex items-end gap-3 border-t pt-3">
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="inv-num" className="text-xs text-muted-foreground">
                شماره فاکتور
              </Label>
              <Input
                id="inv-num"
                value={toFa(number)}
                onChange={(e) => {
                  const en = e.target.value
                    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
                    .replace(/[^\d]/g, "");
                  setNumber(en);
                }}
                inputMode="numeric"
                dir="ltr"
                className="h-10 rounded-xl bg-muted/40 text-left font-bold"
              />
            </div>
            <div className="flex-1 space-y-1.5">
              <span className="block text-xs text-muted-foreground">تاریخ صدور</span>
              <div className="flex h-10 items-center rounded-xl bg-muted/40 px-3 text-sm font-bold tabular-nums">
                {faDate(Date.now())}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* نوار پایانی */}
      <div className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-md gap-2 p-3">
          <Button
            variant="outline"
            className="h-12 flex-1 rounded-xl font-bold"
            onClick={() => save(false)}
          >
            ذخیره پیش‌نویس
          </Button>
          <Button
            className="h-12 flex-1 rounded-xl font-bold shadow-md shadow-primary/25"
            onClick={() => save(true)}
          >
            صدور فاکتور
          </Button>
        </div>
      </div>

      {/* دیالوگ افزودن دستی */}
      <Dialog open={manualOpen} onOpenChange={setManualOpen}>
        <DialogContent aria-describedby={undefined} className="mx-auto max-w-md rounded-3xl">
          <DialogHeader>
            <DialogTitle>افزودن دستی کالا</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label htmlFor="m-name">نام کالا / خدمات</Label>
              <Input
                id="m-name"
                value={mName}
                onChange={(e) => setMName(e.target.value)}
                placeholder="مثلاً: هزینه نصب و راه‌اندازی"
                className="h-11 rounded-xl"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="m-price">قیمت واحد</Label>
              <MoneyInput
                value={mPrice}
                onChange={setMPrice}
                placeholder="۰"
                className="h-11 rounded-xl bg-muted/40"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="m-qty">تعداد</Label>
              <QtyInput
                value={mQty}
                onChange={setMQty}
                ariaLabel="تعداد"
                className="h-11 w-full rounded-xl text-base"
              />
            </div>
            <Button onClick={addManual} className="h-11 w-full rounded-xl font-bold">
              افزودن به فاکتور
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* دیالوگ تخفیف جشنواره‌ای قلم */}
      <Dialog open={discItem !== null} onOpenChange={(o) => !o && setDiscItem(null)}>
        <DialogContent aria-describedby={undefined} className="mx-auto max-w-md rounded-3xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <BadgePercent className="h-4 w-4 text-brand" />
              تخفیف جشنواره‌ای کالا
            </DialogTitle>
          </DialogHeader>
          {discItem && (
            <div className="space-y-4 pt-2">
              <p className="truncate rounded-xl bg-muted/40 px-3 py-2 text-xs font-bold">
                {discItem.name}
              </p>

              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-muted-foreground">نوع تخفیف</span>
                <div className="flex overflow-hidden rounded-lg border">
                  <button
                    type="button"
                    onClick={() => setDiscItem({ ...discItem, type: "percent" })}
                    className={cn(
                      "px-4 py-1.5 text-xs font-bold",
                      discItem.type === "percent"
                        ? "bg-primary text-primary-foreground"
                        : "bg-card"
                    )}
                  >
                    درصد
                  </button>
                  <button
                    type="button"
                    onClick={() => setDiscItem({ ...discItem, type: "amount" })}
                    className={cn(
                      "px-4 py-1.5 text-xs font-bold",
                      discItem.type === "amount"
                        ? "bg-primary text-primary-foreground"
                        : "bg-card"
                    )}
                  >
                    مبلغ ({profile.currency === "toman" ? "تومان" : "ریال"})
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="d-value">
                  {discItem.type === "percent" ? "مقدار تخفیف (٪)" : "مبلغ تخفیف از قیمت واحد"}
                </Label>
                <MoneyInput
                  value={discItem.value}
                  onChange={(n) => setDiscItem({ ...discItem, value: n })}
                  placeholder="۰"
                  className="h-11 rounded-xl bg-muted/40"
                />
              </div>

              {/* پیش‌نمایش زنده — مثل جشنواره: قیمت اصلی خط‌خورده، قیمت جدید جای آن */}
              {discTarget && (
                <div className="flex items-center justify-between gap-2 rounded-xl bg-tint px-3 py-2.5">
                  <span className="text-xs font-bold text-deep">قیمت با تخفیف</span>
                  <span className="flex items-center gap-1.5">
                    {discTarget.price > 0 && (
                      <span className="text-[11px] text-muted-foreground line-through decoration-destructive/70">
                        {faNum(discTarget.price)}
                      </span>
                    )}
                    <span className="text-sm font-extrabold tabular-nums text-brand">
                      {faNum(
                        itemUnitPrice({
                          price: discTarget.price,
                          discountType: discItem.type,
                          discountValue: discItem.value,
                        })
                      )}
                    </span>
                  </span>
                </div>
              )}

              <div className="flex gap-2">
                {hasItemDiscount(discTarget ?? {}) && (
                  <Button
                    variant="outline"
                    className="h-11 rounded-xl font-bold text-destructive hover:bg-destructive/10"
                    onClick={removeItemDiscount}
                  >
                    حذف تخفیف
                  </Button>
                )}
                <Button onClick={applyItemDiscount} className="h-11 flex-1 rounded-xl font-bold">
                  ثبت تخفیف
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
