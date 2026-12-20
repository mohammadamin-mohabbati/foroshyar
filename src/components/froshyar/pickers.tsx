"use client";

/* لیست‌های کشویی انتخاب کالا و مشتری — برای صدور فاکتور
   - جستجوی زنده داخل لیست
   - اسکرول داخلی برای لیست‌های بلند
   - افزودن سریع مشتری جدید از داخل کشویی */

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  Package,
  Plus,
  Search,
  User,
  UserPlus,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { faMoney, faNum, toFa } from "@/lib/persian";
import { productStock, useStore, type Customer, type Product } from "@/lib/store";
import { TypeBadge } from "./ui-bits";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

/* ---------------- پایه کشویی ---------------- */

function useOutsideClose(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    function onDown(e: PointerEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    }
    document.addEventListener("pointerdown", onDown, true);
    return () => document.removeEventListener("pointerdown", onDown, true);
  }, [open, onClose]);
  return ref;
}

function DropdownShell({
  open,
  onClose,
  children,
  ariaLabel,
}: {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  ariaLabel?: string;
}) {
  const ref = useOutsideClose(open, onClose);
  if (!open) return null;
  return (
    <div
      ref={ref}
      role="listbox"
      aria-label={ariaLabel}
      className="absolute inset-x-0 top-full z-50 mt-1.5 overflow-hidden rounded-2xl border bg-card shadow-xl shadow-black/10"
    >
      {children}
    </div>
  );
}

/* ---------------- انتخاب کالای ثبت‌شده ---------------- */

export function ProductPicker({
  onPick,
  disabled,
}: {
  onPick: (p: Product) => void;
  disabled?: boolean;
}) {
  const products = useStore((s) => s.products);
  const movements = useStore((s) => s.stockMovements);
  const currency = useStore((s) => s.profile.currency);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const goods = useMemo(() => products.filter((p) => p.type === "goods"), [products]);
  const services = useMemo(() => products.filter((p) => p.type === "service"), [products]);

  const list = useMemo(() => {
    const q = query.trim();
    const all = [...goods, ...services];
    if (!q) return all;
    return all.filter((p) => p.name.includes(q));
  }, [goods, services, query]);

  return (
    <div className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="listbox"
        className={cn(
          "flex h-11 w-full items-center gap-2 rounded-xl border border-dashed bg-muted/30 px-3 text-right transition-colors",
          open ? "border-primary/60 bg-tint" : "hover:border-primary/40",
          disabled && "opacity-50"
        )}
      >
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-tint">
          <Package className="h-4 w-4 text-brand" />
        </span>
        <span className="flex-1 truncate text-xs font-bold text-brand">
          انتخاب از کالاهای ثبت‌شده
        </span>
        <span className="shrink-0 rounded-full bg-tint px-2 py-0.5 text-[10px] font-bold text-brand">
          {toFa(products.length)}
        </span>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-brand transition-transform",
            open && "rotate-180"
          )}
        />
      </button>

      <DropdownShell open={open} onClose={() => setOpen(false)} ariaLabel="فهرست کالاها">
        <div className="border-b p-2.5">
          <div className="relative">
            <Search className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جستجو در کالاها..."
              autoFocus
              className="h-9 rounded-xl bg-muted/40 pr-9 text-xs"
            />
          </div>
        </div>
        <div className="max-h-72 overflow-y-auto fy-scrollbar">
          {list.length === 0 ? (
            <p className="px-4 py-8 text-center text-xs text-muted-foreground">
              {products.length === 0
                ? "هنوز کالایی ثبت نشده — از تب «کالاها» یا دکمه زیر اضافه کنید"
                : "موردی با این نام پیدا نشد"}
            </p>
          ) : (
            <div className="p-1.5">
              {list.map((p) => {
                const stock =
                  p.type === "goods" ? productStock(p.id, movements) : null;
                const low =
                  stock !== null &&
                  p.minStock > 0 &&
                  stock <= p.minStock;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      onPick(p);
                      setOpen(false);
                      setQuery("");
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl p-2.5 text-right transition-colors hover:bg-accent"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-tint">
                      <Package className="h-4 w-4 text-brand" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate text-xs font-bold">{p.name}</span>
                        <TypeBadge type={p.type} />
                      </span>
                      <span className="mt-0.5 block text-[10.5px] text-muted-foreground">
                        {faMoney(p.price, currency)}
                        {stock !== null && (
                          <>
                            {" · موجودی: "}
                            <span className={cn("font-bold", low && "text-destructive")}>
                              {faNum(stock)}
                            </span>
                          </>
                        )}
                      </span>
                    </span>
                    <Plus className="h-4 w-4 shrink-0 text-brand" />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </DropdownShell>
    </div>
  );
}

/* ---------------- انتخاب مشتری ---------------- */

export function CustomerPicker({
  selected,
  onSelect,
}: {
  /** مشتری انتخاب‌شده — null یعنی ورودی دستی/مشتری عمومی */
  selected: { name: string; phone: string } | null;
  onSelect: (c: Customer | null) => void;
}) {
  const customers = useStore((s) => s.customers);
  const addCustomer = useStore((s) => s.addCustomer);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [quickOpen, setQuickOpen] = useState(false);
  const [qName, setQName] = useState("");
  const [qPhone, setQPhone] = useState("");

  const list = useMemo(() => {
    const q = query.trim();
    if (!q) return customers;
    return customers.filter(
      (c) => c.name.includes(q) || c.phone.includes(q)
    );
  }, [customers, query]);

  const hasSelection = !!selected?.name;

  function quickSave() {
    if (qName.trim().length < 2) {
      toast.error("نام مشتری را وارد کنید");
      return;
    }
    const c: Omit<Customer, "id" | "createdAt"> = {
      name: qName.trim(),
      phone: qPhone.trim(),
      address: "",
      postalCode: "",
      sheba: "",
    };
    addCustomer(c);
    const created: Customer = {
      ...c,
      id: "just-added",
      createdAt: Date.now(),
    };
    // استور شناسه واقعی ساخت — آخرین مشتری اضافه‌شده را انتخاب می‌کنیم
    const saved = useStore
      .getState()
      .customers.find((x) => x.name === c.name && x.phone === c.phone);
    onSelect(saved ?? created);
    setQuickOpen(false);
    setQName("");
    setQPhone("");
    setOpen(false);
    toast.success("مشتری جدید ثبت شد");
  }

  return (
    <div className="relative">
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-haspopup="listbox"
          className={cn(
            "flex h-11 min-w-0 flex-1 items-center gap-2 rounded-xl border bg-muted/40 px-3 text-right transition-colors",
            open ? "border-primary/60" : "hover:border-primary/40"
          )}
        >
          <span
            className={cn(
              "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg",
              hasSelection ? "bg-tint" : "bg-muted"
            )}
          >
            {hasSelection ? (
              <User className="h-4 w-4 text-brand" />
            ) : (
              <Users className="h-4 w-4 text-muted-foreground" />
            )}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-xs font-bold">
              {hasSelection ? selected!.name : "انتخاب از لیست مشتریان"}
            </span>
            {hasSelection && selected!.phone && (
              <span dir="ltr" className="mt-0.5 block text-right text-[10px] text-muted-foreground">
                {toFa(selected!.phone)}
              </span>
            )}
          </span>
          <ChevronDown
            className={cn(
              "h-4 w-4 shrink-0 text-muted-foreground transition-transform",
              open && "rotate-180"
            )}
          />
        </button>
        {hasSelection && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="پاک کردن انتخاب مشتری"
            className="h-11 w-11 shrink-0 rounded-xl text-muted-foreground hover:text-destructive"
            onClick={() => onSelect(null)}
          >
            ×
          </Button>
        )}
      </div>

      <DropdownShell open={open} onClose={() => setOpen(false)} ariaLabel="فهرست مشتریان">
        <div className="border-b p-2.5">
          <div className="relative">
            <Search className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جستجو در مشتریان..."
              autoFocus
              className="h-9 rounded-xl bg-muted/40 pr-9 text-xs"
            />
          </div>
        </div>
        <div className="max-h-72 overflow-y-auto fy-scrollbar">
          {list.length === 0 ? (
            <p className="px-4 py-6 text-center text-xs text-muted-foreground">
              {customers.length === 0
                ? "هنوز مشتری ثبت نشده — از دکمه زیر اضافه کنید"
                : "موردی با این نام پیدا نشد"}
            </p>
          ) : (
            <div className="p-1.5">
              {list.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    onSelect(c);
                    setOpen(false);
                    setQuery("");
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl p-2.5 text-right transition-colors hover:bg-accent"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-tint text-xs font-extrabold text-brand">
                    {c.name.trim()[0] || <User className="h-4 w-4" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-bold">{c.name}</span>
                    {c.phone && (
                      <span dir="ltr" className="mt-0.5 block text-right text-[10.5px] text-muted-foreground">
                        {toFa(c.phone)}
                      </span>
                    )}
                  </span>
                  {c.address && (
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-success" title="دارای آدرس ثبت‌شده" />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="border-t p-2">
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              setQuickOpen(true);
            }}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold text-brand transition-colors hover:bg-tint"
          >
            <UserPlus className="h-4 w-4" />
            ثبت مشتری جدید
          </button>
        </div>
      </DropdownShell>

      {/* دیالوگ ثبت سریع مشتری */}
      <Dialog open={quickOpen} onOpenChange={setQuickOpen}>
        <DialogContent aria-describedby={undefined} className="mx-auto max-w-md rounded-3xl">
          <DialogHeader>
            <DialogTitle>ثبت مشتری جدید</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label htmlFor="q-c-name">نام مشتری</Label>
              <Input
                id="q-c-name"
                value={qName}
                onChange={(e) => setQName(e.target.value)}
                placeholder="مثلاً: شرکت پارس"
                className="h-11 rounded-xl"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="q-c-phone">شماره تماس (اختیاری)</Label>
              <Input
                id="q-c-phone"
                value={qPhone}
                onChange={(e) => setQPhone(e.target.value.replace(/\D/g, "").slice(0, 11))}
                placeholder="۰۹۱۲۳۴۵۶۷۸۹"
                inputMode="tel"
                dir="ltr"
                className="h-11 rounded-xl text-left"
              />
            </div>
            <Button onClick={quickSave} className="h-11 w-full rounded-xl font-bold">
              ثبت و انتخاب
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
