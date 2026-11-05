"use client";

/* مانده‌حساب‌ها — جمع بدهی و پرداختی هر مشتری + پیام تسویه‌حساب آماده */

import { useMemo, useState } from "react";
import {
  Banknote,
  FileText,
  MessageCircle,
  Search,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { faMoney, faNum } from "@/lib/persian";
import {
  computeBalances,
  settlementMessage,
  shareText,
  type CustomerBalance,
} from "@/lib/backup";
import { useStore } from "@/lib/store";
import { EmptyState, ScreenHeader } from "./ui-bits";
import { toast } from "sonner";

export function BalancesScreen({
  onBack,
  onViewCustomerInvoices,
}: {
  onBack: () => void;
  onViewCustomerInvoices: (customerName: string) => void;
}) {
  const customers = useStore((s) => s.customers);
  const invoices = useStore((s) => s.invoices);
  const profile = useStore((s) => s.profile);

  const [query, setQuery] = useState("");
  const [messaging, setMessaging] = useState<CustomerBalance | null>(null);
  const [msgText, setMsgText] = useState("");

  const balances = useMemo(
    () => computeBalances(customers, invoices),
    [customers, invoices]
  );

  const filtered = useMemo(() => {
    const q = query.trim();
    if (!q) return balances;
    return balances.filter(
      (b) => b.name.includes(q) || (b.phone || "").includes(q)
    );
  }, [balances, query]);

  const totalOutstandingSum = balances.reduce((s, b) => s + b.remaining, 0);
  const debtorCount = balances.filter((b) => b.remaining > 0).length;

  function openMessage(b: CustomerBalance) {
    setMessaging(b);
    setMsgText(settlementMessage(b, profile));
  }

  async function send() {
    if (!messaging) return;
    const res = await shareText(msgText, `مانده حساب ${messaging.name}`);
    if (res === "shared") {
      toast.success("پیام آماده ارسال شد");
    } else if (res === "copied") {
      toast.success("پیام کپی شد — در پیام‌رسان Paste کنید");
    }
    setMessaging(null);
  }

  async function copyMessage() {
    try {
      await navigator.clipboard.writeText(msgText);
      toast.success("متن کپی شد");
    } catch {
      toast.error("کپی ممکن نشد");
    }
  }

  return (
    <div className="min-h-screen">
      <ScreenHeader title="مانده‌حساب‌ها" onBack={onBack} />

      <div className="mx-auto w-full max-w-md space-y-4 px-4 pb-28 pt-4">
        {/* خلاصه کل */}
        <section className="rounded-2xl bg-gradient-to-b from-deep to-brand p-5 text-white shadow-lg shadow-primary/20">
          <p className="text-xs text-white/80">مجموع مانده حساب مشتریان</p>
          <p className="mt-1 text-2xl font-black tabular-nums">
            {faMoney(totalOutstandingSum, profile.currency)}
          </p>
          <p className="mt-1 text-[11px] text-white/75">
            {debtorCount > 0
              ? `${faNum(debtorCount)} مشتری بدهی دارد`
              : "همه حساب‌ها تسویه شده است 🎉"}
          </p>
        </section>

        {/* جستجو */}
        {balances.length > 0 && (
          <div className="relative">
            <Search className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جستجو در مشتریان..."
              className="h-11 rounded-2xl bg-card pr-9"
            />
          </div>
        )}

        {/* لیست مشتریان */}
        {balances.length === 0 ? (
          <EmptyState
            icon={Users}
            title="هنوز فاکتوری ثبت نشده"
            subtitle="بعد از صدور فاکتور، مانده حساب هر مشتری اینجا نمایش داده می‌شود"
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={Users}
            title="موردی یافت نشد"
            subtitle="عبارت دیگری را جستجو کنید"
          />
        ) : (
          <div className="space-y-2.5">
            {filtered.map((b) => (
              <div
                key={b.name}
                className="rounded-2xl border bg-card p-4"
              >
                <div className="flex items-start gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-tint text-sm font-extrabold text-brand">
                    {b.name.trim()[0] || "؟"}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold">{b.name}</p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {faNum(b.invoiceCount)} فاکتور
                      {b.phone && (
                        <>
                          <span className="mx-1">•</span>
                          <span dir="ltr">{b.phone.replace(/^0?9/, "09")}</span>
                        </>
                      )}
                    </p>
                  </div>
                  <div className="shrink-0 text-left">
                    <p className="text-[10px] text-muted-foreground">مانده</p>
                    <p
                      className={
                        b.remaining > 0
                          ? "text-sm font-extrabold tabular-nums text-destructive"
                          : "text-sm font-extrabold tabular-nums text-[#0F8A6B] dark:text-[#7DD3B9]"
                      }
                    >
                      {b.remaining > 0
                        ? faMoney(b.remaining, profile.currency)
                        : "تسویه ✓"}
                    </p>
                  </div>
                </div>

                {/* جزئیات */}
                <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-muted/40 p-2.5 text-[11px]">
                  <div className="flex justify-between gap-1">
                    <span className="text-muted-foreground">جمع فاکتورها</span>
                    <span className="font-bold tabular-nums">
                      {faMoney(b.totalSum, profile.currency)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-1">
                    <span className="text-muted-foreground">پرداخت‌شده</span>
                    <span className="font-bold tabular-nums text-[#0F8A6B] dark:text-[#7DD3B9]">
                      {faMoney(b.paidSum, profile.currency)}
                    </span>
                  </div>
                </div>

                {/* اقدامات */}
                <div className="mt-3 flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-9 flex-1 rounded-xl text-xs font-bold"
                    onClick={() => onViewCustomerInvoices(b.name)}
                  >
                    <FileText className="h-3.5 w-3.5" />
                    فاکتورها
                  </Button>
                  <Button
                    size="sm"
                    className="h-9 flex-1 rounded-xl text-xs font-bold"
                    onClick={() => openMessage(b)}
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    پیام تسویه
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* توضیح پایین */}
        <p className="flex items-center justify-center gap-1.5 pb-2 text-center text-[11px] leading-5 text-muted-foreground">
          <Banknote className="h-3.5 w-3.5 shrink-0" />
          مانده هر مشتری از تفاضل جمع فاکتورها و پرداخت‌های ثبت‌شده محاسبه می‌شود
        </p>
      </div>

      {/* دیالوگ پیام تسویه */}
      <Dialog open={!!messaging} onOpenChange={(o) => !o && setMessaging(null)}>
        <DialogContent aria-describedby={undefined} className="mx-auto max-w-md rounded-3xl">
          <DialogHeader>
            <DialogTitle>پیام تسویه‌حساب — {messaging?.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 pt-2">
            <div className="space-y-1.5">
              <Label htmlFor="settle-msg">متن پیام (قابل ویرایش)</Label>
              <Textarea
                id="settle-msg"
                value={msgText}
                onChange={(e) => setMsgText(e.target.value)}
                rows={9}
                className="resize-none rounded-xl bg-muted/40 text-xs leading-6"
              />
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={copyMessage}
                className="h-11 flex-1 rounded-xl font-bold"
              >
                کپی متن
              </Button>
              <Button onClick={send} className="h-11 flex-1 rounded-xl font-bold">
                ارسال پیام
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
