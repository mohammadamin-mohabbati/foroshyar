"use client";

/* فروش‌یار — ثبت مرجوعی اقلام فاکتور فروش
   سقف مرجوعی هر قلم = مقدار فروش − مرجوعی‌های قبلی؛ برگشت انبار و عودت صندوق خودکار */

import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Plus, Trash2, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/pro/store";
import {
  REFUND_METHOD_LABEL,
  RETURN_REASON_LABEL,
  type Invoice,
  type InvoiceItem,
  type RefundMethod,
  type ReturnReason,
} from "@/lib/pro/types";
import { fmtMoney } from "@/lib/pro/helpers";
import { faDate, faNum } from "@/lib/persian";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { MoneyInput, QtyInput } from "@/components/pro/ui";

interface RowState {
  checked: boolean;
  qty: number;
}

interface ExchangeRow {
  productId: string | null;
  name: string;
  qty: number;
  unit: string;
  unitPrice: number;
}

function showNumber(n: string): string {
  return /^\d+$/.test(n) ? faNum(parseInt(n, 10)) : n;
}

export function ReturnDialog({
  invoice,
  open,
  onOpenChange,
}: {
  invoice: Invoice | null;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const returns = useStore((s) => s.returns);
  const addReturn = useStore((s) => s.addReturn);
  const currency = useStore((s) => s.profile.currency);
  const products = useStore((s) => s.products);

  const [rows, setRows] = useState<Record<string, RowState>>({});
  const [reason, setReason] = useState<ReturnReason>("customer");
  const [refundMethod, setRefundMethod] = useState<RefundMethod>("cash");
  const [restock, setRestock] = useState(true);
  const [note, setNote] = useState("");
  /* تعویض کالا */
  const [exchangeRows, setExchangeRows] = useState<ExchangeRow[]>([]);
  const [exchangePick, setExchangePick] = useState<string>("");

  /* مرجوع‌شده هر قلم — کلید: productId ?? name */
  const returnedByItem = useMemo(() => {
    const map = new Map<string, number>();
    if (!invoice) return map;
    for (const r of returns) {
      if (r.invoiceId !== invoice.id) continue;
      for (const it of r.items) {
        const key = it.productId ?? it.name;
        map.set(key, (map.get(key) ?? 0) + it.qty);
      }
    }
    return map;
  }, [returns, invoice]);

  /* آماده‌سازی ردیف‌ها هنگام باز شدن */
  useEffect(() => {
    if (!open || !invoice) return;
    const prevReturned = new Map<string, number>();
    for (const r of useStore.getState().returns) {
      if (r.invoiceId !== invoice.id) continue;
      for (const it of r.items) {
        const key = it.productId ?? it.name;
        prevReturned.set(key, (prevReturned.get(key) ?? 0) + it.qty);
      }
    }
    const next: Record<string, RowState> = {};
    for (const item of invoice.items) {
      const returned = prevReturned.get(item.productId ?? item.name) ?? 0;
      const cap = item.qty - returned;
      next[item.id] = cap > 0 && item.qty > 0 ? { checked: true, qty: cap } : { checked: false, qty: 0 };
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- ریست فرم هنگام باز شدن دیالوگ/واکنش به فلگ فروشگاه
    setRows(next);
    setReason("customer");
    setRefundMethod("cash");
    setRestock(true);
    setNote("");
    setExchangeRows([]);
    setExchangePick("");
  }, [open, invoice]);

  if (!invoice) return null;

  const capOf = (item: InvoiceItem): number => {
    const returned = returnedByItem.get(item.productId ?? item.name) ?? 0;
    return item.qty - returned;
  };

  const allReturned = invoice.items.length > 0 && invoice.items.every((item) => capOf(item) <= 0);

  const refundTotal = invoice.items.reduce((sum, item) => {
    const rs = rows[item.id];
    if (!rs || !rs.checked || capOf(item) <= 0) return sum;
    return sum + Math.max(0, Math.round(rs.qty * item.unitPrice));
  }, 0);

  const setRow = (id: string, p: Partial<RowState>) => {
    setRows((r) => (r[id] ? { ...r, [id]: { ...r[id], ...p } } : r));
  };

  /* ---------- تعویض کالا ---------- */
  const exchangeTotal = exchangeRows.reduce((sum, r) => sum + Math.round(r.qty * r.unitPrice), 0);
  const net = refundTotal - exchangeTotal;
  const hasExchange = exchangeRows.length > 0;

  const addExchangeRow = () => {
    const p = products.find((x) => x.id === exchangePick);
    if (!p) {
      toast.error("کالای جایگزین را انتخاب کنید");
      return;
    }
    setExchangeRows((rs) => [
      ...rs,
      { productId: p.id, name: p.name, qty: 1, unit: p.unit, unitPrice: p.salePrice },
    ]);
    setExchangePick("");
  };

  const setExchangeRow = (idx: number, patch: Partial<ExchangeRow>) => {
    setExchangeRows((rs) => rs.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  const handleSubmit = () => {
    const items: {
      productId: string | null;
      name: string;
      qty: number;
      unit: string;
      unitPrice: number;
    }[] = [];
    for (const item of invoice.items) {
      const rs = rows[item.id];
      if (!rs || !rs.checked || rs.qty <= 0) continue;
      const cap = capOf(item);
      if (cap <= 0) continue;
      items.push({
        productId: item.productId,
        name: item.name,
        qty: Math.min(rs.qty, cap),
        unit: item.unit,
        unitPrice: item.unitPrice,
      });
    }
    if (items.length === 0) {
      toast.error("حداقل یک قلم را برای مرجوعی انتخاب کنید");
      return;
    }
    const doc = addReturn({
      invoiceId: invoice.id,
      items,
      reason,
      restock,
      refundMethod,
      note: note.trim(),
      exchangeItems: hasExchange ? exchangeRows : undefined,
    });
    if (!doc) {
      toast.error("فاکتور یافت نشد؛ ثبت مرجوعی ممکن نشد");
      return;
    }
    toast.success(
      hasExchange
        ? `تعویض کالا ${showNumber(doc.number)} ثبت شد` +
            (net > 0
              ? ` — عودت ${fmtMoney(net, currency)} در صندوق ثبت شد`
              : net < 0
                ? ` — دریافت مابه‌التفاوت ${fmtMoney(-net, currency)} در صندوق ثبت شد`
                : " — بدون مابه‌التفاوت")
        : `مرجوعی ${showNumber(doc.number)} ثبت شد` +
            (restock ? " — کالا به انبار برگشت گردید" : "") +
            (refundMethod !== "credit" ? " — عودت وجه در صندوق ثبت شد" : " — از مانده مشتری کسر شد")
    );
    onOpenChange(false);
  };

  return (
    <Dialog open={open && Boolean(invoice)} onOpenChange={onOpenChange}>
      <DialogContent className="grid gap-0 p-0 sm:max-w-2xl">
        <div className="fy-scrollbar max-h-[85vh] overflow-y-auto p-6">
          <DialogHeader className="mb-4 text-right">
            <DialogTitle>ثبت مرجوعی — فاکتور {showNumber(invoice.number)}</DialogTitle>
            <DialogDescription>
              {invoice.customerName?.trim() || "مشتری عمومی"} — {faDate(invoice.issueDate)}؛ سقف مرجوعی هر قلم، مقدار فروش
              منهای مرجوعی‌های قبلی است.
            </DialogDescription>
          </DialogHeader>

          {allReturned ? (
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed py-10 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-success-soft">
                <CheckCircle2 className="h-6 w-6 text-success" />
              </span>
              <p className="text-sm font-extrabold">همه اقلام این فاکتور مرجوع شده است</p>
              <p className="text-xs text-muted-foreground">قلمی برای ثبت مرجوعی جدید باقی نمانده است.</p>
              <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
                بستن
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* ردیف‌های قابل مرجوع */}
              <div className="space-y-2">
                {invoice.items.map((item) => {
                  const cap = capOf(item);
                  const rs = rows[item.id] ?? { checked: false, qty: 0 };
                  const active = rs.checked && cap > 0;
                  return (
                    <div
                      key={item.id}
                      className={cn(
                        "rounded-xl border p-3 transition-colors",
                        active ? "border-primary/40 bg-tint/40" : "bg-card"
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-start gap-2.5">
                          <Checkbox
                            id={`ret-${item.id}`}
                            checked={rs.checked && cap > 0}
                            disabled={cap <= 0}
                            aria-label={`انتخاب ${item.name} برای مرجوعی`}
                            onCheckedChange={(v) => {
                              if (v === true) setRow(item.id, { checked: true, qty: rs.qty > 0 ? Math.min(rs.qty, cap) : cap });
                              else setRow(item.id, { checked: false });
                            }}
                          />
                          <label htmlFor={`ret-${item.id}`} className="min-w-0 cursor-pointer">
                            <span className="block truncate text-xs font-bold">
                              {item.name}
                              {!item.productId && " (دستی)"}
                            </span>
                            <span className="mt-0.5 block text-[10px] text-muted-foreground">
                              فروخته‌شده: {faNum(item.qty)} {item.unit} — مرجوع‌شده: {faNum(item.qty - cap)} — قابل مرجوع:{" "}
                              {faNum(Math.max(0, cap))}
                            </span>
                          </label>
                        </div>
                        <span className="shrink-0 text-[11px] font-bold tabular-nums">
                          {fmtMoney(item.unitPrice, currency)}
                        </span>
                      </div>
                      {active && (
                        <div className="mt-2 flex items-center justify-end gap-2 border-t border-dashed pt-2">
                          <span className="text-[10px] text-muted-foreground">تعداد مرجوعی (حداکثر {faNum(cap)})</span>
                          <QtyInput
                            value={rs.qty}
                            onChange={(n) => setRow(item.id, { qty: Math.max(1, Math.min(cap, n)) })}
                            className="h-8 w-24 text-xs"
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* جمع عودت */}
              <div className="flex items-center justify-between gap-2 rounded-xl bg-tint px-4 py-3">
                <span className="text-xs font-extrabold text-brand">جمع عودت مبلغ</span>
                <span className="text-sm font-extrabold tabular-nums text-brand">{fmtMoney(refundTotal, currency)}</span>
              </div>

              {/* تعویض کالا (اختیاری) */}
              <div className="rounded-xl border p-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-extrabold">تعویض کالا (اختیاری)</p>
                    <p className="mt-0.5 text-[10px] text-muted-foreground">
                      اگر مشتری به‌جای وجه، کالای دیگری بگیرد، این‌جا اضافه کنید؛ کالاهای جایگزین از انبار خارج و فقط مابه‌التفاوت تسویه می‌شود.
                    </p>
                  </div>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <Select value={exchangePick} onValueChange={setExchangePick}>
                    <SelectTrigger className="h-9 flex-1 text-xs">
                      <SelectValue placeholder="انتخاب کالای جایگزین…" />
                    </SelectTrigger>
                    <SelectContent className="max-h-60">
                      {products
                        .filter((p) => p.active)
                        .map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.name} — {fmtMoney(p.salePrice, currency)}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                  <Button variant="outline" size="sm" className="gap-1" onClick={addExchangeRow}>
                    <Plus className="h-3.5 w-3.5" />
                    افزودن
                  </Button>
                </div>
                {exchangeRows.length > 0 && (
                  <div className="mt-3 space-y-2">
                    {exchangeRows.map((r, idx) => (
                      <div key={idx} className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/30 p-2">
                        <span className="min-w-28 flex-1 truncate text-xs font-bold">{r.name}</span>
                        <QtyInput
                          value={r.qty}
                          onChange={(n) => setExchangeRow(idx, { qty: Math.max(1, n) })}
                          className="h-8 w-20 text-xs"
                        />
                        <MoneyInput
                          value={r.unitPrice}
                          onChange={(n) => setExchangeRow(idx, { unitPrice: n })}
                          className="h-8 w-32 text-xs"
                        />
                        <span className="w-28 text-left text-xs font-bold tabular-nums">
                          {fmtMoney(Math.round(r.qty * r.unitPrice), currency)}
                        </span>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-danger-text"
                          aria-label="حذف کالای جایگزین"
                          onClick={() => setExchangeRows((rs) => rs.filter((_, i) => i !== idx))}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* خلاصه تسویه */}
              {hasExchange ? (
                <div className="space-y-1.5 rounded-xl border bg-muted/30 px-4 py-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">جمع عودت کالا</span>
                    <span className="font-bold tabular-nums">{fmtMoney(refundTotal, currency)}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">ارزش کالاهای جایگزین</span>
                    <span className="font-bold tabular-nums">{fmtMoney(exchangeTotal, currency)}</span>
                  </div>
                  <div className="flex items-center justify-between border-t pt-1.5">
                    <span className="font-extrabold">
                      {net >= 0 ? "عودت خالص به مشتری" : "دریافت مابه‌التفاوت از مشتری"}
                    </span>
                    <span className={cn("font-extrabold tabular-nums", net < 0 ? "text-warning" : "text-brand")}>
                      {fmtMoney(Math.abs(net), currency)}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2 rounded-xl bg-tint px-4 py-3">
                  <span className="text-xs font-extrabold text-brand">مبلغ عودت نهایی</span>
                  <span className="text-sm font-extrabold tabular-nums text-brand">{fmtMoney(refundTotal, currency)}</span>
                </div>
              )}

              {/* تنظیمات مرجوعی */}
              <div className="grid gap-3 rounded-xl border bg-muted/30 p-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="text-xs">علت مرجوعی</Label>
                  <Select value={reason} onValueChange={(v) => setReason(v as ReturnReason)}>
                    <SelectTrigger className="h-9 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(Object.keys(RETURN_REASON_LABEL) as ReturnReason[]).map((k) => (
                        <SelectItem key={k} value={k}>
                          {RETURN_REASON_LABEL[k]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">روش عودت وجه</Label>
                  <Select value={refundMethod} onValueChange={(v) => setRefundMethod(v as RefundMethod)}>
                    <SelectTrigger className="h-9 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(Object.keys(REFUND_METHOD_LABEL) as RefundMethod[]).map((k) => (
                        <SelectItem key={k} value={k}>
                          {REFUND_METHOD_LABEL[k]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <div className="flex items-center justify-between gap-2 rounded-lg border bg-card px-3 py-2.5">
                    <div>
                      <Label htmlFor="restock-switch" className="text-xs font-bold">برگشت کالا به انبار</Label>
                      <p className="mt-0.5 text-[10px] text-muted-foreground">
                        برای کالای آسیب‌دیده خاموش کنید تا موجودی بازنگردد.
                      </p>
                    </div>
                    <Switch id="restock-switch" checked={restock} onCheckedChange={setRestock} />
                  </div>
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label className="text-xs">توضیحات مرجوعی</Label>
                  <Textarea
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    rows={2}
                    placeholder="اختیاری — مثلاً شرح آسیب‌دیدگی"
                    className="resize-none text-xs"
                  />
                </div>
              </div>
            </div>
          )}

          {!allReturned && (
            <DialogFooter className="mt-5">
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                انصراف
              </Button>
              <Button onClick={handleSubmit} className="gap-1.5">
                <Undo2 className="h-4 w-4" />
                {hasExchange
                  ? `ثبت تعویض کالا (${fmtMoney(Math.abs(net), currency)} ${net < 0 ? "دریافت" : "عودت"})`
                  : `ثبت مرجوعی (${fmtMoney(refundTotal, currency)})`}
              </Button>
            </DialogFooter>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
