"use client";

/* آمار تغییرات قیمت — تاریخچه قیمت کالاها با تحلیل روند */

import { useMemo, useState } from "react";
import {
  ChevronDown,
  MinusCircle,
  PlusCircle,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { faDate, faMoney, faNum, toFa } from "@/lib/persian";
import { useStore } from "@/lib/store";
import { EmptyState, ScreenHeader } from "./ui-bits";
import { cn } from "@/lib/utils";

export function PriceStatsScreen({ onBack }: { onBack: () => void }) {
  const priceChanges = useStore((s) => s.priceChanges);
  const products = useStore((s) => s.products);
  const currency = useStore((s) => s.profile.currency);
  const [expanded, setExpanded] = useState<string | null>(null);

  /* گروه‌بندی تغییرات بر اساس کالا */
  const byProduct = useMemo(() => {
    const map = new Map<string, typeof priceChanges>();
    for (const c of priceChanges) {
      const arr = map.get(c.productId) ?? [];
      arr.push(c);
      map.set(c.productId, arr);
    }
    return [...map.entries()];
  }, [priceChanges]);

  /* بیشترین افزایش و کاهش */
  const { maxUp, maxDown } = useMemo(() => {
    let up: (typeof priceChanges)[number] | null = null;
    let down: (typeof priceChanges)[number] | null = null;
    for (const c of priceChanges) {
      const pct = c.oldPrice > 0 ? ((c.newPrice - c.oldPrice) / c.oldPrice) * 100 : 0;
      if (pct > 0 && (!up || pct > maxUpPct(up))) up = c;
      if (pct < 0 && (!down || pct < maxUpPct(down))) down = c;
    }
    return { maxUp: up, maxDown: down };
  }, [priceChanges]);

  const upCount = priceChanges.filter((c) => c.newPrice > c.oldPrice).length;
  const downCount = priceChanges.filter((c) => c.newPrice < c.oldPrice).length;

  return (
    <div className="min-h-screen pb-24">
      <ScreenHeader title="آمار تغییرات قیمت" onBack={onBack} />

      <div className="mx-auto w-full max-w-md space-y-4 px-4 pt-4">
        {priceChanges.length === 0 ? (
          <EmptyState
            icon={TrendingUp}
            title="هنوز تغییری در قیمت‌ها ثبت نشده"
            subtitle="هر وقت قیمت یک کالا را در صفحه «کالاها» ویرایش کنید، تاریخچه و آمار تغییرات اینجا ثبت می‌شود"
          />
        ) : (
          <>
            {/* خلاصه آمار */}
            <section aria-label="خلاصه آمار" className="grid grid-cols-3 gap-2.5">
              <div className="rounded-2xl border bg-card p-3">
                <TrendingUp className="h-4.5 w-4.5 text-success" />
                <p className="mt-2 text-lg font-extrabold tabular-nums">{toFa(upCount)}</p>
                <p className="text-[10.5px] text-muted-foreground">افزایش قیمت</p>
              </div>
              <div className="rounded-2xl border bg-card p-3">
                <TrendingDown className="h-4.5 w-4.5 text-destructive" />
                <p className="mt-2 text-lg font-extrabold tabular-nums">{toFa(downCount)}</p>
                <p className="text-[10.5px] text-muted-foreground">کاهش قیمت</p>
              </div>
              <div className="rounded-2xl border bg-card p-3">
                <MinusCircle className="h-4.5 w-4.5 text-muted-foreground" />
                <p className="mt-2 text-lg font-extrabold tabular-nums">
                  {toFa(priceChanges.length - upCount - downCount)}
                </p>
                <p className="text-[10.5px] text-muted-foreground">بدون تغییر</p>
              </div>
            </section>

            {/* برترین‌ها */}
            {(maxUp || maxDown) && (
              <section className="space-y-2.5">
                {maxUp && <HighlightCard change={maxUp} kind="up" currency={currency} />}
                {maxDown && <HighlightCard change={maxDown} kind="down" currency={currency} />}
              </section>
            )}

            {/* کارت هر کالا */}
            <section className="space-y-2.5" aria-label="تاریخچه کالاها">
              <h2 className="text-sm font-extrabold">تاریخچه به تفکیک کالا</h2>
              {byProduct.map(([pid, changes]) => {
                const sorted = [...changes].sort((a, b) => b.createdAt - a.createdAt);
                const product = products.find((p) => p.id === pid);
                const currentPrice = product?.price ?? sorted[0].newPrice;
                const first = sorted[sorted.length - 1];
                const totalPct =
                  first.oldPrice > 0
                    ? ((currentPrice - first.oldPrice) / first.oldPrice) * 100
                    : 0;
                const open = expanded === pid;
                const minPrice = Math.min(...changes.map((c) => c.oldPrice), currentPrice);
                const maxPrice = Math.max(...changes.map((c) => c.newPrice), currentPrice);

                return (
                  <div key={pid} className="overflow-hidden rounded-2xl border bg-card">
                    <button
                      type="button"
                      onClick={() => setExpanded(open ? null : pid)}
                      className="flex w-full items-center gap-3 p-3.5 text-right"
                      aria-expanded={open}
                    >
                      <span
                        className={cn(
                          "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl",
                          totalPct > 0
                            ? "bg-success/10"
                            : totalPct < 0
                              ? "bg-destructive/10"
                              : "bg-tint"
                        )}
                      >
                        {totalPct > 0 ? (
                          <TrendingUp className="h-5 w-5 text-success" />
                        ) : totalPct < 0 ? (
                          <TrendingDown className="h-5 w-5 text-destructive" />
                        ) : (
                          <MinusCircle className="h-5 w-5 text-muted-foreground" />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold">{sorted[0].productName}</span>
                        <span className="mt-0.5 block text-[11px] text-muted-foreground">
                          {toFa(changes.length)} بار تغییر · فعلی: {faMoney(currentPrice, currency)}
                        </span>
                      </span>
                      <span className="shrink-0 text-left">
                        <span
                          className={cn(
                            "text-sm font-extrabold tabular-nums",
                            totalPct > 0
                              ? "text-success"
                              : totalPct < 0
                                ? "text-destructive"
                                : "text-muted-foreground"
                          )}
                        >
                          {totalPct > 0 ? "+" : ""}
                          {faNum(Math.round(totalPct))}٪
                        </span>
                        <span className="block text-[10px] text-muted-foreground">
                          {faDate(sorted[0].createdAt)}
                        </span>
                      </span>
                      <ChevronDown
                        className={cn(
                          "h-4 w-4 shrink-0 text-muted-foreground transition-transform",
                          open && "rotate-180"
                        )}
                      />
                    </button>

                    {open && (
                      <div className="border-t px-3.5 py-3">
                        <div className="mb-3 grid grid-cols-3 gap-2 text-center text-[10.5px]">
                          <div className="rounded-lg bg-muted/40 p-2">
                            <p className="text-muted-foreground">کمترین</p>
                            <p className="mt-0.5 font-extrabold tabular-nums text-success">
                              {faNum(minPrice)}
                            </p>
                          </div>
                          <div className="rounded-lg bg-muted/40 p-2">
                            <p className="text-muted-foreground">بیشترین</p>
                            <p className="mt-0.5 font-extrabold tabular-nums text-warning">
                              {faNum(maxPrice)}
                            </p>
                          </div>
                          <div className="rounded-lg bg-muted/40 p-2">
                            <p className="text-muted-foreground">تعداد تغییر</p>
                            <p className="mt-0.5 font-extrabold tabular-nums">
                              {toFa(changes.length)}
                            </p>
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          {sorted.map((c, i) => {
                            const pct =
                              c.oldPrice > 0
                                ? ((c.newPrice - c.oldPrice) / c.oldPrice) * 100
                                : 0;
                            const up = c.newPrice > c.oldPrice;
                            const same = c.newPrice === c.oldPrice;
                            return (
                              <div
                                key={c.id}
                                className="flex items-center gap-2.5 rounded-xl border bg-background p-2.5"
                              >
                                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-bold text-muted-foreground">
                                  {toFa(changes.length - i)}
                                </span>
                                <span dir="ltr" className="shrink-0 text-xs font-bold tabular-nums">
                                  {faNum(c.oldPrice)}
                                  <span className="mx-1 text-muted-foreground">←</span>
                                  <span className={cn(up ? "text-success" : same ? "" : "text-destructive")}>
                                    {faNum(c.newPrice)}
                                  </span>
                                </span>
                                <span
                                  className={cn(
                                    "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold",
                                    up
                                      ? "bg-success-soft text-success"
                                      : same
                                        ? "bg-muted text-muted-foreground"
                                        : "bg-destructive/10 text-destructive"
                                  )}
                                >
                                  {up ? "+" : ""}
                                  {faNum(Math.round(pct))}٪
                                </span>
                                <span className="flex-1 text-left text-[10px] text-muted-foreground">
                                  {faDate(c.createdAt)}
                                </span>
                              </div>
                            );
                          })}
                        </div>

                        <p className="mt-2.5 text-center text-[10px] text-muted-foreground">
                          قیمت‌ها با واحد {currency === "toman" ? "تومان" : "ریال"} است
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </section>

            {/* آخرین تغییرات — خط زمانی کلی */}
            <section className="rounded-2xl border bg-card p-4" aria-label="آخرین تغییرات">
              <h2 className="mb-3 text-sm font-extrabold">آخرین تغییرات قیمت</h2>
              <div className="space-y-1.5">
                {[...priceChanges]
                  .sort((a, b) => b.createdAt - a.createdAt)
                  .slice(0, 8)
                  .map((c) => {
                    const up = c.newPrice > c.oldPrice;
                    return (
                      <div
                        key={c.id}
                        className="flex items-center gap-2 rounded-lg bg-muted/40 px-2.5 py-1.5 text-[11px]"
                      >
                        {up ? (
                          <PlusCircle className="h-3.5 w-3.5 shrink-0 text-success" />
                        ) : (
                          <MinusCircle className="h-3.5 w-3.5 shrink-0 text-destructive" />
                        )}
                        <span className="min-w-0 flex-1 truncate font-bold">{c.productName}</span>
                        <span dir="ltr" className="shrink-0 font-extrabold tabular-nums">
                          {faNum(c.oldPrice)} ← {faNum(c.newPrice)}
                        </span>
                        <span className="shrink-0 text-muted-foreground">{faDate(c.createdAt)}</span>
                      </div>
                    );
                  })}
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}

function maxUpPct(c: { oldPrice: number; newPrice: number }): number {
  return c.oldPrice > 0 ? ((c.newPrice - c.oldPrice) / c.oldPrice) * 100 : 0;
}

function HighlightCard({
  change,
  kind,
  currency,
}: {
  change: { productName: string; oldPrice: number; newPrice: number; createdAt: number };
  kind: "up" | "down";
  currency: "toman" | "rial";
}) {
  const pct = Math.round(Math.abs(maxUpPct(change)));
  const isUp = kind === "up";
  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-2xl border p-3.5",
        isUp ? "border-success/40 bg-success/5" : "border-destructive/40 bg-destructive/5"
      )}
    >
      <span
        className={cn(
          "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
          isUp ? "bg-success/15" : "bg-destructive/15"
        )}
      >
        {isUp ? (
          <TrendingUp className="h-5 w-5 text-success" />
        ) : (
          <TrendingDown className="h-5 w-5 text-destructive" />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-bold text-muted-foreground">
          {isUp ? "بیشترین افزایش قیمت" : "بیشترین کاهش قیمت"}
        </p>
        <p className="mt-0.5 truncate text-sm font-extrabold">{change.productName}</p>
        <p dir="ltr" className="mt-0.5 text-right text-[11px] font-bold tabular-nums text-muted-foreground">
          {faNum(change.oldPrice)} ← {faNum(change.newPrice)}
        </p>
      </div>
      <span
        className={cn(
          "shrink-0 rounded-full px-2.5 py-1 text-xs font-extrabold",
          isUp ? "bg-success text-white" : "bg-destructive text-white"
        )}
      >
        {isUp ? "+" : "−"}
        {faNum(pct)}٪
      </span>
    </div>
  );
}
