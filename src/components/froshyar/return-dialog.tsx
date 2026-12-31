"use client";

/* دیالوگ ثبت مرجوعی برای یک فاکتور
   - انتخاب اقلام و مقدار مرجوعی (سقف = مقدار فاکتور منفی مرجوعی‌های قبلی)
   - دلیل مرجوعی + روش عودت وجه + برگشت به انبار */

import { useMemo, useState } from "react";
import {
  CheckCircle2,
  CircleAlert,
  RotateCcw,
  Undo2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  REFUND_METHOD_LABEL,
  RETURN_REASON_LABEL,
  hasItemDiscount,
  invoiceTotals,
  itemUnitPrice,
  useStore,
  type RefundMethod,
  type ReturnItem,
  type ReturnReason,
} from "@/lib/store";
import { faMoney, faNum, toFa } from "@/lib/persian";
import { QtyInput } from "./ui-bits";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export function ReturnDialog({
  invoiceId,
  onClose,
  onDone,
}: {
  invoiceId: string;
  onClose: () => void;
  onDone?: () => void;
}) {
  const invoice = useStore((s) => s.invoices.find((i) => i.id === invoiceId));
  const returns = useStore((s) => s.returns);
  const currency = useStore((s) => s.profile.currency);

  /* مقدار مرجوع‌شده هر قلم تا حالا — بر اساس تطبیق نام قلم */
  const returnedQty = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of returns) {
      if (r.invoiceId !== invoiceId) continue;
      for (const it of r.items) {
        const key = it.productId || it.name;
        map.set(key, (map.get(key) ?? 0) + it.qty);
      }
    }
    return map;
  }, [returns, invoiceId]);

  /* انتخاب‌های فعلی: قلم → مقدار مرجوعی */
  const [picked, setPicked] = useState<Map<string, number>>(new Map());
  const [reason, setReason] = useState<ReturnReason>("customer");
  const [restock, setRestock] = useState(true);
  const [refundMethod, setRefundMethod] = useState<RefundMethod>("cash");
  const [note, setNote] = useState("");

  if (!invoice) return null;

  const total = invoiceTotals(invoice).total;

  const returnable = (item: { name: string; qty: number; productId?: string }) => {
    const done = returnedQty.get(item.productId || item.name) ?? 0;
    return Math.max(0, item.qty - done);
  };

  const fullyReturned = invoice.items.every((it) => returnable(it) === 0);

  function toggleItem(itemId: string, name: string, productId: string | undefined, max: number) {
    setPicked((prev) => {
      const next = new Map(prev);
      const key = productId || name;
      if (next.has(key)) next.delete(key);
      else next.set(key, Math.min(1, max));
      return next;
    });
  }

  function setQty(key: string, qty: number) {
    setPicked((prev) => new Map(prev).set(key, qty));
  }

  const pickedItems: ReturnItem[] = invoice.items
    .filter((it) => picked.has(it.productId || it.name))
    .map((it) => ({
      id: it.id,
      name: it.name,
      /* مبلغ عودت بر اساس قیمت موثر قلم پس از تخفیف جشنواره‌ای — همان چیزی که مشتری واقعاً پرداخت کرده */
      price: itemUnitPrice(it),
      qty: Math.min(picked.get(it.productId || it.name) ?? 0, returnable(it)),
      unit: it.unit,
      productId: it.productId,
    }))
    .filter((it) => it.qty > 0);

  const refundTotal = pickedItems.reduce((s, it) => s + it.price * it.qty, 0);

  function submit() {
    if (pickedItems.length === 0) {
      toast.error("حداقل یک قلم را برای مرجوعی انتخاب کنید");
      return;
    }
    const doc = useStore.getState().addReturn({
      invoiceId,
      items: pickedItems,
      reason,
      restock,
      refundMethod,
      note,
    });
    if (doc) {
      toast.success(`مرجوعی ${faNum(Number(doc.number))} ثبت شد${restock ? " — کالا به انبار برگشت" : ""}`);
      onDone?.();
      onClose();
    } else {
      toast.error("ثبت مرجوعی ممکن نشد");
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent aria-describedby={undefined} className="mx-auto max-w-md rounded-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <RotateCcw className="h-4 w-4 text-warning" />
            ثبت مرجوعی — فاکتور {faNum(Number(invoice.number))}
          </DialogTitle>
        </DialogHeader>

        {fullyReturned ? (
          <div className="rounded-2xl border border-success/40 bg-success/5 p-6 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-success" />
            <p className="mt-3 text-sm font-extrabold">همه اقلام این فاکتور مرجوع شده است</p>
            <p className="mt-1 text-xs text-muted-foreground">
              برای این فاکتور سند مرجوعی جدیدی قابل ثبت نیست
            </p>
          </div>
        ) : (
          <div className="space-y-4 pt-1">
            {/* اقلام فاکتور */}
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">انتخاب اقلام مرجوعی</Label>
              <div className="max-h-52 space-y-1.5 overflow-y-auto fy-scrollbar rounded-xl border p-2">
                {invoice.items.map((it) => {
                  const key = it.productId || it.name;
                  const max = returnable(it);
                  const qty = picked.get(key) ?? 0;
                  const checked = picked.has(key);
                  return (
                    <div
                      key={it.id}
                      className={cn(
                        "flex items-center gap-2 rounded-xl border p-2.5 transition-colors",
                        checked ? "border-primary/50 bg-tint" : "bg-background"
                      )}
                    >
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={checked}
                        disabled={max === 0 && !checked}
                        onClick={() => toggleItem(it.id, it.name, it.productId, max)}
                        className={cn(
                          "flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition-colors",
                          checked
                            ? "border-primary bg-primary text-primary-foreground"
                            : "bg-card text-transparent",
                          max === 0 && !checked && "opacity-40"
                        )}
                        aria-label={`انتخاب ${it.name}`}
                      >
                        <CheckCircle2 className="h-4 w-4" />
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold">{it.name}</p>
                        <p className="text-[10px] text-muted-foreground">
                          فاکتور: {faNum(it.qty)} · واحد: {toFa(it.unit || "عدد")}
                          {max === 0 ? " · همه مرجوع شده" : ` · سقف مرجوعی: ${faNum(max)}`}
                        </p>
                      </div>
                      <span className="shrink-0 text-[11px] font-extrabold tabular-nums text-brand">
                        {hasItemDiscount(it) ? (
                          <span className="flex items-center gap-1">
                            <span className="text-[9px] font-medium text-muted-foreground line-through">
                              {faNum(it.price)}
                            </span>
                            {faMoney(itemUnitPrice(it), currency)}
                          </span>
                        ) : (
                          faMoney(it.price, currency)
                        )}
                      </span>
                      {checked && (
                        <QtyInput
                          value={qty}
                          onChange={(n) => setQty(key, Math.min(n, max))}
                          ariaLabel={`مقدار مرجوعی ${it.name}`}
                          className="h-8 w-12 shrink-0 rounded-lg text-xs"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* دلیل مرجوعی */}
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">دلیل مرجوعی</Label>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(RETURN_REASON_LABEL) as ReturnReason[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setReason(r)}
                    className={cn(
                      "rounded-full border px-3 py-1.5 text-[11px] font-bold transition-colors",
                      reason === r
                        ? "border-primary bg-tint text-brand"
                        : "bg-card text-muted-foreground"
                    )}
                  >
                    {RETURN_REASON_LABEL[r]}
                  </button>
                ))}
              </div>
            </div>

            {/* روش عودت وجه */}
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">روش عودت وجه</Label>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(REFUND_METHOD_LABEL) as RefundMethod[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setRefundMethod(m)}
                    className={cn(
                      "rounded-full border px-3 py-1.5 text-[11px] font-bold transition-colors",
                      refundMethod === m
                        ? "border-primary bg-tint text-brand"
                        : "bg-card text-muted-foreground"
                    )}
                  >
                    {REFUND_METHOD_LABEL[m]}
                  </button>
                ))}
              </div>
            </div>

            {/* برگشت به انبار */}
            <div className="flex items-center justify-between rounded-xl bg-muted/40 p-3">
              <div className="flex items-center gap-2">
                <Undo2 className="h-4 w-4 text-brand" />
                <div>
                  <p className="text-xs font-bold">برگشت کالا به انبار</p>
                  <p className="text-[10px] text-muted-foreground">
                    برای کالای خسارت‌دیده غیرفعال کنید
                  </p>
                </div>
              </div>
              <Switch checked={restock} onCheckedChange={setRestock} aria-label="برگشت کالا به انبار" />
            </div>

            {/* توضیح */}
            <div className="space-y-1.5">
              <Label htmlFor="r-note">توضیح (اختیاری)</Label>
              <Textarea
                id="r-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="مثلاً: بسته‌بندی آسیب دیده بود"
                rows={2}
                className="resize-none rounded-xl bg-muted/40"
              />
            </div>

            {/* جمع مرجوعی */}
            <div className="flex items-center justify-between rounded-xl bg-warning-soft p-3">
              <span className="flex items-center gap-1.5 text-xs font-extrabold text-warning-strong">
                <CircleAlert className="h-4 w-4" />
                مبلغ عودت
              </span>
              <span className="text-sm font-extrabold tabular-nums text-warning">
                {faMoney(refundTotal, currency)}
                <span className="ml-1 text-[10px] font-normal text-muted-foreground">
                  از {faMoney(total, currency)}
                </span>
              </span>
            </div>

            <Button
              onClick={submit}
              className="h-11 w-full rounded-xl font-bold"
              disabled={pickedItems.length === 0}
            >
              ثبت سند مرجوعی
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
