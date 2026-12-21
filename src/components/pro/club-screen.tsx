"use client";

/* فروش‌یار پرو — صفحه باشگاه مشتریان
   سطوح وفاداری بر اساس تعداد فاکتور، امتیاز بر اساس مبلغ خرید */

import { useEffect, useMemo, useState } from "react";
import { Award, Coins, Gift, Info, Sparkles, Users } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, PageHeader, QtyInput, SectionCard, StatCard } from "@/components/pro/ui";
import { customerStats, fmtMoney, type CustomerStat } from "@/lib/pro/helpers";
import { useStore } from "@/lib/pro/store";
import { LOYALTY_LEVELS, type LoyaltyLevel } from "@/lib/pro/types";
import { faNum } from "@/lib/persian";
import { cn } from "@/lib/utils";

/* ---------------- پالت سطوح ---------------- */

const LEVEL_TONE: Record<LoyaltyLevel["tone"], string> = {
  gold: "bg-warning-soft text-warning font-bold",
  silver: "bg-muted text-foreground font-bold",
  bronze: "bg-warning-soft/50 text-warning-strong font-bold",
  neutral: "bg-muted text-muted-foreground font-bold",
};

const LEVEL_ICON_TONE: Record<LoyaltyLevel["tone"], string> = {
  gold: "bg-warning-soft text-warning",
  silver: "bg-muted text-foreground",
  bronze: "bg-warning-soft/50 text-warning-strong",
  neutral: "bg-muted text-muted-foreground",
};

const MEDAL_TONE: Record<number, string> = {
  1: "text-warning",
  2: "text-muted-foreground",
  3: "text-warning-strong",
};

/* توضیح آستانه هر سطح بر اساس LOYALTY_LEVELS */
const LEVEL_CARDS: { tone: LoyaltyLevel["tone"]; label: string; hint: string }[] = LOYALTY_LEVELS.map((l, i) => ({
  tone: l.tone,
  label: l.label,
  hint:
    i === 0
      ? `${faNum(l.min)} فاکتور و بیشتر`
      : l.tone === "neutral"
        ? `کمتر از ${faNum(LOYALTY_LEVELS[i - 1].min)} فاکتور`
        : `${faNum(l.min)} تا ${faNum(LOYALTY_LEVELS[i - 1].min - 1)} فاکتور`,
}));

/* ---------------- صفحه اصلی ---------------- */

export function ClubScreen() {
  const profile = useStore((s) => s.profile);
  const currency = useStore((s) => s.profile.currency);
  const customers = useStore((s) => s.customers);
  const invoices = useStore((s) => s.invoices);
  const returns = useStore((s) => s.returns);

  const [redeemTarget, setRedeemTarget] = useState<CustomerStat | null>(null);

  const stats = useMemo(
    () => customerStats(customers, invoices, returns, profile),
    [customers, invoices, returns, profile]
  );

  /* مرتب‌سازی بر اساس جمع خرید */
  const rows = useMemo(() => [...stats.values()].sort((a, b) => b.totalPurchases - a.totalPurchases), [stats]);

  const levelCounts = useMemo(() => {
    const c: Record<LoyaltyLevel["tone"], number> = { gold: 0, silver: 0, bronze: 0, neutral: 0 };
    for (const st of rows) c[st.level.tone] += 1;
    return c;
  }, [rows]);

  const totals = useMemo(() => {
    let points = 0;
    let available = 0;
    for (const st of rows) {
      points += st.points;
      available += st.availablePoints;
    }
    return { points, available };
  }, [rows]);

  return (
    <div className="space-y-4">
      <PageHeader
        title="باشگاه مشتریان"
        icon={Award}
        subtitle="سطح وفاداری و امتیاز مشتریان بر اساس خریدها"
      />

      {/* کارت‌های سطح وفاداری */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {LEVEL_CARDS.map((l) => (
          <div
            key={l.tone}
            className="flex items-center gap-3 rounded-2xl border bg-card p-4 transition-colors hover:border-primary/40"
          >
            <span
              className={cn(
                "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl",
                LEVEL_ICON_TONE[l.tone]
              )}
            >
              <Award className="h-5 w-5" />
            </span>
            <span className="min-w-0">
              <span className="block text-lg font-extrabold tabular-nums">{faNum(levelCounts[l.tone])}</span>
              <span className="mt-0.5 block truncate text-xs font-bold">{l.label}</span>
              <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">{l.hint}</span>
            </span>
          </div>
        ))}
      </div>

      {/* آمار امتیاز */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard label="جمع امتیاز اعطاشده" value={faNum(totals.points)} icon={Award} tone="brand" />
        <StatCard
          label="امتیاز قابل مصرف"
          value={faNum(totals.available)}
          hint="پس از کسر امتیازهای مصرف‌شده"
          icon={Coins}
          tone="success"
        />
        <div className="flex items-center gap-3 rounded-2xl border bg-card p-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-tint text-brand">
            <Sparkles className="h-5 w-5" />
          </span>
          <span className="min-w-0">
            <span className="block text-xs text-muted-foreground">نرخ امتیازدهی</span>
            <span className="mt-0.5 block text-sm font-extrabold">
              هر {fmtMoney(profile.loyaltyPer, currency)} خرید = ۱ امتیاز
            </span>
            <span className="mt-0.5 block text-[11px] text-muted-foreground">قابل تغییر در تنظیمات</span>
          </span>
        </div>
      </div>

      {/* جدول رتبه‌بندی */}
      <SectionCard title="مشتریان بر اساس جمع خرید" icon={Users}>
        {customers.length === 0 ? (
          <EmptyState
            icon={Users}
            title="هنوز مشتری‌ای ثبت نشده"
            desc="پس از ثبت مشتری و صدور فاکتور فروش، سطوح وفاداری و امتیازها اینجا نمایش داده می‌شوند."
          />
        ) : (
          <div className="overflow-x-auto">
            <Table className="min-w-[860px]">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-16">رتبه</TableHead>
                  <TableHead>مشتری</TableHead>
                  <TableHead>وفاداری</TableHead>
                  <TableHead>امتیاز کل</TableHead>
                  <TableHead>امتیاز قابل مصرف</TableHead>
                  <TableHead>جمع خرید</TableHead>
                  <TableHead>مانده</TableHead>
                  <TableHead className="w-36">عملیات</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((st, idx) => {
                  const rank = idx + 1;
                  const medal = MEDAL_TONE[rank];
                  return (
                    <TableRow key={st.customer.id} className="transition-colors hover:bg-muted/40">
                      <TableCell>
                        {medal ? (
                          <span className="flex items-center gap-1.5 text-sm font-extrabold tabular-nums">
                            <Award className={cn("h-4 w-4", medal)} />
                            {faNum(rank)}
                          </span>
                        ) : (
                          <span className="text-sm font-bold tabular-nums text-muted-foreground">{faNum(rank)}</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-tint text-sm font-extrabold text-brand">
                            {st.customer.name.trim().charAt(0) || "؟"}
                          </span>
                          <span className="text-sm font-bold">{st.customer.name}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className={cn("border-transparent", LEVEL_TONE[st.level.tone])}>
                          {st.level.label}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm font-bold tabular-nums">{faNum(st.points)}</TableCell>
                      <TableCell>
                        {st.availablePoints > 0 ? (
                          <span className="text-sm font-extrabold tabular-nums text-success">
                            {faNum(st.availablePoints)}
                          </span>
                        ) : (
                          <span className="text-sm tabular-nums text-muted-foreground">{faNum(0)}</span>
                        )}
                      </TableCell>
                      <TableCell className="text-sm font-bold tabular-nums">
                        {fmtMoney(st.totalPurchases, currency)}
                      </TableCell>
                      <TableCell>
                        {st.outstanding > 0 ? (
                          <span className="text-sm font-extrabold tabular-nums text-danger-text">
                            {fmtMoney(st.outstanding, currency)}
                          </span>
                        ) : (
                          <span className="text-xs font-bold text-success">تسویه شده</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-9 text-xs"
                          disabled={st.availablePoints <= 0}
                          onClick={() => setRedeemTarget(st)}
                          aria-label={`مصرف امتیاز ${st.customer.name}`}
                        >
                          <Gift className="h-4 w-4" />
                          مصرف امتیاز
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

      {/* قوانین باشگاه */}
      <SectionCard title="قوانین باشگاه" icon={Info}>
        <ul className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <li className="flex items-start gap-2">
            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
            سطح وفاداری بر اساس تعداد فاکتور فروش هر مشتری تعیین می‌شود؛ با رسیدن به آستانه هر سطح، نشان مشتری ارتقا می‌یابد.
          </li>
          <li className="flex items-start gap-2">
            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
            امتیاز بر اساس مبلغ خرید محاسبه می‌شود — هر {fmtMoney(profile.loyaltyPer, currency)} خرید معادل ۱ امتیاز است.
          </li>
          <li className="flex items-start gap-2">
            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
            امتیاز مصرف‌شده از «امتیاز قابل مصرف» کسر می‌شود اما در «امتیاز کل» مشتری باقی می‌ماند.
          </li>
        </ul>
      </SectionCard>

      {/* مصرف امتیاز */}
      <RedeemDialog stat={redeemTarget} open={redeemTarget !== null} onOpenChange={(o) => { if (!o) setRedeemTarget(null); }} />
    </div>
  );
}

/* ---------------- دیالوگ مصرف امتیاز ---------------- */

function RedeemDialog({
  stat,
  open,
  onOpenChange,
}: {
  stat: CustomerStat | null;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const updateCustomer = useStore((s) => s.updateCustomer);
  const [amount, setAmount] = useState(0);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- ریست فرم هنگام باز شدن دیالوگ/واکنش به فلگ فروشگاه
    if (open) setAmount(0);
  }, [open]);

  if (!stat) return null;

  const confirm = () => {
    if (amount < 1) {
      toast.error("مقدار امتیاز برای مصرف را وارد کنید");
      return;
    }
    if (amount > stat.availablePoints) {
      toast.error("مقدار واردشده بیش از امتیاز قابل مصرف است");
      return;
    }
    updateCustomer(stat.customer.id, { redeemedPoints: stat.customer.redeemedPoints + amount });
    toast.success(`امتیاز ${faNum(amount)} برای مشتری مصرف شد`);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>مصرف امتیاز</DialogTitle>
          <DialogDescription>امتیاز قابل مصرف مشتری «{stat.customer.name}»</DialogDescription>
        </DialogHeader>

        <div className="flex items-center justify-between rounded-xl border bg-muted/40 p-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-tint text-sm font-extrabold text-brand">
              {stat.customer.name.trim().charAt(0) || "؟"}
            </span>
            <div>
              <p className="text-sm font-extrabold">{stat.customer.name}</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">امتیاز کل: {faNum(stat.points)}</p>
            </div>
          </div>
          <div className="text-left">
            <p className="text-[11px] text-muted-foreground">قابل مصرف</p>
            <p className="mt-0.5 text-lg font-extrabold tabular-nums text-success">{faNum(stat.availablePoints)}</p>
          </div>
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-bold">مقدار امتیاز مصرف</p>
          <QtyInput value={amount} onChange={setAmount} min={0} />
          <p className="text-[11px] text-muted-foreground">حداکثر {faNum(stat.availablePoints)} امتیاز</p>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            انصراف
          </Button>
          <Button onClick={confirm}>تأیید مصرف</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
