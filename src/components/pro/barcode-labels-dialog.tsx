"use client";

/* فروش‌یار — چاپ برگه برچسب بارکد کالاها
   برگه سفید A4 با شبکه سلول‌های برچسب (نام کالا + بارکد CODE128 + قیمت).
   چاپ دقیقاً مطابق الگوی پیش‌نمایش فاکتور: نسخه چاپی به نگه‌دارنده
   fy-print-mount زیر body منتقل می‌شود و window.print فراخوانی می‌شود. */

import { useEffect, useMemo, useRef, useState } from "react";
import JsBarcode from "jsbarcode";
import { Printer } from "lucide-react";
import type { Currency, Product } from "@/lib/pro/types";
import { faNum, faMoney } from "@/lib/persian";
import { useStore } from "@/lib/pro/store";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EmptyState, PrintMount } from "@/components/pro/ui";

/* ---------------- بارکد SVG یک برچسب ---------------- */

function BarcodeSvg({ value }: { value: string }) {
  const ref = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    const svg = ref.current;
    if (!svg || !value) return;
    try {
      JsBarcode(svg, value, {
        format: "CODE128",
        width: 1.6,
        height: 40,
        fontSize: 12,
        margin: 2,
      });
      /* نسبت واقعی میله‌ها با viewBox حفظ می‌شود تا بارکد در عرض سلول جا شود */
      const w = parseFloat(svg.getAttribute("width") || "");
      const h = parseFloat(svg.getAttribute("height") || "");
      if (w > 0 && h > 0) {
        svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
        svg.removeAttribute("width");
        svg.removeAttribute("height");
        svg.setAttribute("width", "100%");
        svg.style.maxWidth = "100%";
        svg.style.height = "auto";
        svg.style.display = "block";
      }
    } catch {
      /* کد ناسازگار با CODE128 (مثلاً حروف فارسی) — بی‌صدا رد می‌شود */
    }
  }, [value]);

  return <svg ref={ref} aria-hidden />;
}

/* ---------------- یک سلول برچسب ---------------- */

function BarcodeLabel({
  product,
  showPrice,
  currency,
  height,
}: {
  product: Product;
  showPrice: boolean;
  currency: Currency;
  height: string;
}) {
  const hasCode = product.code.trim() !== "";
  return (
    <div
      className="flex flex-col items-center justify-center gap-1 overflow-hidden rounded-md border border-dashed border-neutral-300 px-2 py-1.5"
      style={{ height, breakInside: "avoid" }}
    >
      <div dir="rtl" className="line-clamp-2 w-full text-center text-[11px] font-bold leading-4 text-black">
        {product.name}
      </div>
      <div className="flex w-full items-center justify-center px-0.5">
        {hasCode ? (
          <BarcodeSvg value={product.code || product.id} />
        ) : (
          <span dir="rtl" className="text-[11px] font-bold text-neutral-400">
            بدون کد
          </span>
        )}
      </div>
      {showPrice && (
        <div dir="rtl" className="w-full text-center text-[11px] font-extrabold text-black">
          {faMoney(product.salePrice, currency)}
        </div>
      )}
    </div>
  );
}

/* ---------------- برگه برچسب‌ها — سفید و آماده چاپ ---------------- */

function LabelsSheet({
  id,
  labels,
  cols,
  rows,
  showPrice,
  currency,
}: {
  id?: string;
  labels: Product[];
  cols: number;
  rows: number;
  showPrice: boolean;
  currency: Currency;
}) {
  /* ارتفاع هر سلول طوری که شبکه دقیقاً در یک صفحه A4 جا شود */
  const cellHeight = `calc((286mm - ${(rows - 1) * 3}mm) / ${rows})`;
  return (
    <div id={id} className="bg-white p-4 text-black" dir="ltr">
      <div
        className="grid"
        style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap: "3mm" }}
      >
        {labels.map((p) => (
          <BarcodeLabel
            key={p.id}
            product={p}
            showPrice={showPrice}
            currency={currency}
            height={cellHeight}
          />
        ))}
      </div>
    </div>
  );
}

/* ---------------- دیالوگ اصلی ---------------- */

export function BarcodeLabelsDialog({
  open,
  onOpenChange,
  productIds,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  productIds: string[];
}) {
  const products = useStore((s) => s.products);
  const currency = useStore((s) => s.profile.currency);

  /* گزینه‌های برگه */
  const [rows, setRows] = useState<number>(3);
  const [cols, setCols] = useState<number>(2);
  const [showPrice, setShowPrice] = useState(true);

  /* فقط کالاهای انتخاب‌شده */
  const selected = useMemo(() => {
    const ids = new Set(productIds);
    return products.filter((p) => ids.has(p.id));
  }, [products, productIds]);

  const noSelection = selected.length === 0;
  const noCodes = !noSelection && selected.every((p) => p.code.trim() === "");
  const ready = !noSelection && !noCodes;

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="grid gap-0 p-0 sm:max-w-3xl">
          {/* نوار عنوان و چاپ */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-6 py-4">
            <DialogHeader className="text-right">
              <DialogTitle>چاپ برچسب بارکد</DialogTitle>
              <DialogDescription>برگه برچسب‌های بارکد برای چاپ روی برچسب‌خوان</DialogDescription>
            </DialogHeader>
            <Button size="sm" className="gap-1.5 text-xs" disabled={!ready} onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              چاپ
            </Button>
          </div>

          {/* گزینه‌های برگه */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 border-b px-6 py-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-muted-foreground">تعداد ردیف</span>
              <Select value={String(rows)} onValueChange={(v) => setRows(Number(v))}>
                <SelectTrigger className="h-9 w-[72px] text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[2, 3, 4].map((n) => (
                    <SelectItem key={n} value={String(n)}>
                      {faNum(n)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-muted-foreground">تعداد ستون</span>
              <Select value={String(cols)} onValueChange={(v) => setCols(Number(v))}>
                <SelectTrigger className="h-9 w-[72px] text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[2, 3].map((n) => (
                    <SelectItem key={n} value={String(n)}>
                      {faNum(n)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-muted-foreground">نمایش قیمت</span>
              <Switch checked={showPrice} onCheckedChange={setShowPrice} />
            </div>
            <span className="ms-auto rounded-lg bg-tint px-3 py-1.5 text-[11px] font-bold text-brand">
              چاپ فقط کالاهای انتخاب‌شده: {faNum(selected.length)} کالا
            </span>
          </div>

          {/* پیش‌نمایش برگه */}
          <div className="fy-scrollbar max-h-[70vh] overflow-y-auto bg-muted/50 p-4 md:p-6">
            {noSelection ? (
              <EmptyState
                title="کالایی برای چاپ برچسب انتخاب نشده است"
                desc="از جدول کالاها کالاهای موردنظر را انتخاب و دوباره این پنجره را باز کنید."
              />
            ) : noCodes ? (
              <EmptyState
                title="کالاهای انتخاب‌شده کد بارکد ندارند"
                desc="برای چاپ برچسب، ابتدا کد بارکد کالاها را در بخش «کالاها و خدمات» وارد کنید."
              />
            ) : (
              <LabelsSheet
                id="barcode-sheet"
                labels={selected}
                cols={cols}
                rows={rows}
                showPrice={showPrice}
                currency={currency}
              />
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* نسخه چاپی — همان برگه، مستقیم زیر body مطابق الگوی چاپ فاکتور */}
      {open && ready && (
        <PrintMount>
          <div className="fy-print-sheet">
            <LabelsSheet
              labels={selected}
              cols={cols}
              rows={rows}
              showPrice={showPrice}
              currency={currency}
            />
          </div>
        </PrintMount>
      )}
    </>
  );
}
