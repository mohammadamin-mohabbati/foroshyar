"use client";

/* صفحه مرجوعی‌ها — سندهای مرجوعی ثبت‌شده با لینک به فاکتور مرجع */

import { useMemo, useState } from "react";
import {
  FileText,
  RotateCcw,
  Trash2,
  Undo2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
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
import { faDate, faMoney, faNum, toFa } from "@/lib/persian";
import {
  REFUND_METHOD_LABEL,
  RETURN_REASON_LABEL,
  useStore,
  type ReturnDoc,
} from "@/lib/store";
import { EmptyState, ScreenHeader } from "./ui-bits";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export function ReturnsScreen({
  onBack,
  onOpenInvoice,
}: {
  onBack: () => void;
  onOpenInvoice: (id: string) => void;
}) {
  const returns = useStore((s) => s.returns);
  const invoices = useStore((s) => s.invoices);
  const currency = useStore((s) => s.profile.currency);
  const [deleting, setDeleting] = useState<ReturnDoc | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);

  const sorted = useMemo(
    () => [...returns].sort((a, b) => b.createdAt - a.createdAt),
    [returns]
  );

  const totalRefund = useMemo(
    () => returns.reduce((s, r) => s + r.total, 0),
    [returns]
  );

  const invoiceExists = (id: string) => invoices.some((i) => i.id === id);

  return (
    <div className="min-h-screen pb-24">
      <ScreenHeader title="مرجوعی‌ها" onBack={onBack} />

      <div className="mx-auto w-full max-w-md space-y-4 px-4 pt-4">
        {/* خلاصه */}
        <section className="flex items-center justify-between rounded-2xl border bg-card p-4">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-tint">
              <RotateCcw className="h-5 w-5 text-brand" />
            </span>
            <div>
              <p className="text-xs text-muted-foreground">سندهای مرجوعی</p>
              <p className="text-lg font-extrabold tabular-nums">{toFa(returns.length)}</p>
            </div>
          </div>
          <div className="text-left">
            <p className="text-xs text-muted-foreground">جمع عودت وجه</p>
            <p className="text-sm font-extrabold tabular-nums text-warning">
              {faMoney(totalRefund, currency)}
            </p>
          </div>
        </section>

        {/* لیست مرجوعی‌ها */}
        <div className="space-y-2.5">
          {sorted.length === 0 ? (
            <EmptyState
              icon={RotateCcw}
              title="هنوز مرجوعی ثبت نشده"
              subtitle="از صفحه جزئیات هر فاکتور دکمه «ثبت مرجوعی» را بزنید تا سند مرجوعی با برگشت خودکار به انبار ثبت شود"
            />
          ) : (
            sorted.map((r) => {
              const open = expanded === r.id;
              return (
                <div key={r.id} className="overflow-hidden rounded-2xl border bg-card">
                  <button
                    type="button"
                    onClick={() => setExpanded(open ? null : r.id)}
                    className="flex w-full items-center gap-3 p-3.5 text-right"
                    aria-expanded={open}
                  >
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-warning-soft">
                      <Undo2 className="h-5 w-5 text-warning" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-bold">
                        مرجوعی {faNum(Number(r.number))}
                        <span className="mr-2 text-[11px] font-medium text-muted-foreground">
                          از فاکتور {faNum(Number(r.invoiceNumber))}
                        </span>
                      </span>
                      <span className="mt-0.5 block text-[11px] text-muted-foreground">
                        {r.customerName || "مشتری عمومی"} · {faDate(r.createdAt)} ·{" "}
                        {RETURN_REASON_LABEL[r.reason]}
                      </span>
                    </span>
                    <span className="shrink-0 text-left">
                      <span className="block text-sm font-extrabold tabular-nums text-warning">
                        {faMoney(r.total, currency)}
                      </span>
                      <span className="text-[10px] text-muted-foreground">
                        {r.restock ? "برگشت به انبار" : "بدون برگشت انبار"}
                      </span>
                    </span>
                  </button>

                  {open && (
                    <div className="border-t px-3.5 py-3">
                      <div className="space-y-1.5">
                        {r.items.map((it) => (
                          <div
                            key={it.id}
                            className="flex items-center justify-between rounded-lg bg-muted/40 px-2.5 py-1.5 text-xs"
                          >
                            <span className="min-w-0 truncate font-bold">
                              {it.name}
                              <span className="mr-1.5 font-medium text-muted-foreground">
                                × {faNum(it.qty)}
                              </span>
                            </span>
                            <span className="shrink-0 font-extrabold tabular-nums">
                              {faMoney(it.price * it.qty, currency)}
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="mt-2.5 grid grid-cols-2 gap-2 text-[11px]">
                        <div className="rounded-lg bg-muted/40 p-2">
                          <span className="text-muted-foreground">دلیل: </span>
                          <span className="font-bold">{RETURN_REASON_LABEL[r.reason]}</span>
                        </div>
                        <div className="rounded-lg bg-muted/40 p-2">
                          <span className="text-muted-foreground">عودت وجه: </span>
                          <span className="font-bold">{REFUND_METHOD_LABEL[r.refundMethod]}</span>
                        </div>
                      </div>
                      {r.note && (
                        <p className="mt-2 rounded-lg bg-muted/40 p-2 text-[11px] leading-5 text-muted-foreground">
                          {r.note}
                        </p>
                      )}

                      <div className="mt-3 flex gap-2">
                        {invoiceExists(r.invoiceId) && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-9 flex-1 rounded-lg text-xs font-bold"
                            onClick={() => onOpenInvoice(r.invoiceId)}
                          >
                            <FileText className="h-3.5 w-3.5" />
                            مشاهده فاکتور مرجع
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          className={cn(
                            "h-9 rounded-lg text-xs font-bold text-destructive hover:bg-destructive/10",
                            !invoiceExists(r.invoiceId) && "flex-1"
                          )}
                          onClick={() => setDeleting(r)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          حذف سند
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* تأیید حذف */}
      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent aria-describedby={undefined} className="mx-auto max-w-sm rounded-3xl">
          <AlertDialogHeader>
            <AlertDialogTitle>حذف سند مرجوعی</AlertDialogTitle>
            <AlertDialogDescription>
              سند مرجوعی {deleting ? faNum(Number(deleting.number)) : ""} حذف شود؟
              {deleting?.restock
                ? " کالاهای برگشتی از انبار کم می‌شوند (مطابق حذف سند)."
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>انصراف</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={() => {
                if (deleting) {
                  useStore.getState().deleteReturn(deleting.id);
                  toast.success("سند مرجوعی حذف شد");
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
