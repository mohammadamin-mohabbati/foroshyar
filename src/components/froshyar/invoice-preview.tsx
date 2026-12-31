"use client";

/* پیش‌نمایش فاکتور + اشتراک‌گذاری و دانلود */

import { useEffect, useRef, useState } from "react";
import {
  Download,
  FileDown,
  FileImage,
  FileText,
  Image as ImageIcon,
  Loader2,
  Pencil,
  Printer,
  RotateCcw,
  Share2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Capacitor } from "@capacitor/core";
import {
  downloadInvoice,
  PORTRAIT_PAPER_WIDTH,
  resolveShareCaption,
  shareInvoice,
  type ExportFormat,
} from "@/lib/exporter";
import { useStore, invoiceTotals } from "@/lib/store";
import { faDate, faMoney, faNum } from "@/lib/persian";
import { cn } from "@/lib/utils";
import { ScreenHeader } from "./ui-bits";
import { InvoicePaper } from "./invoice-paper";
import { ReturnDialog } from "./return-dialog";
import { PrintMount } from "@/components/print-mount";
import { toast } from "sonner";

export function InvoicePreview({
  invoiceId,
  onBack,
  onEdit,
}: {
  invoiceId: string;
  onBack: () => void;
  onEdit: (id: string) => void;
}) {
  const paperRef = useRef<HTMLDivElement>(null);
  const fitWrapRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [busy, setBusy] = useState<ExportFormat | null>(null);
  const invoice = useStore((s) => s.invoices.find((i) => i.id === invoiceId));
  const orientation = useStore((s) => s.profile.exportOrientation) || "portrait";
  const shareCaptionTemplate = useStore((s) => s.profile.shareCaption || "");
  const [captionDraft, setCaptionDraft] = useState<string | null>(null);
  const [returnOpen, setReturnOpen] = useState(false);
  const isNative = Capacitor.isNativePlatform();

  /* پیش‌نمایش عمودی = عیناً همان برگه خروجی (هم‌عرض کلون خروجی، ۵۶۰px)
     با مقیاس‌شدن به عرض صفحه — چیزی که می‌بینید دقیقاً همان چیزی است
     که در خروجی PNG/JPG/PDF چاپ می‌شود
     + بزرگ‌نمایی دلخواه (پینچ دو انگشت / دکمه / دوبار-ضربه) قبل از اشتراک */
  const [fitScale, setFitScale] = useState(1);
  const [paperH, setPaperH] = useState(0);
  const [zoom, setZoom] = useState(1);
  const zoomRef = useRef(1);

  const MIN_ZOOM = 1;
  const MAX_ZOOM = 4;

  function clampZoom(z: number) {
    return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));
  }

  function applyZoom(z: number) {
    const next = clampZoom(z);
    zoomRef.current = next;
    setZoom(next);
  }

  useEffect(() => {
    if (orientation !== "portrait") return;
    const wrap = fitWrapRef.current;
    const paper = paperRef.current;
    if (!wrap) return;
    const measure = () => {
      const w = wrap.clientWidth;
      if (w > 0) setFitScale(w / PORTRAIT_PAPER_WIDTH);
      if (paper) setPaperH(paper.offsetHeight);
    };
    const ro = new ResizeObserver(measure);
    ro.observe(wrap);
    let ro2: ResizeObserver | null = null;
    if (paper) {
      ro2 = new ResizeObserver(measure);
      ro2.observe(paper);
    }
    measure();
    return () => {
      ro.disconnect();
      ro2?.disconnect();
    };
  }, [orientation, invoice]);

  /* ریست بزرگ‌نمایی با تغییر فاکتور یا جهت برگه */
  useEffect(() => {
    applyZoom(1);
  }, [invoiceId, orientation]);

  /* بزرگ‌نمایی با پینچ دو انگشت + دوبار-ضربه + چرخ موس با Ctrl
     — شنونده‌های بومی غیرفعال-همزمان تا preventDefault کار کند */
  useEffect(() => {
    if (orientation !== "portrait") return;
    const el = viewRef.current;
    if (!el) return;

    let pinch: { dist: number; zoom: number } | null = null;
    let solo = true; // ژست تک‌انگشتی (برای تشخیص دوبار-ضربه)
    let lastTap = 0;
    let tapX = 0;
    let tapY = 0;

    const touchDist = (t: TouchList) =>
      Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);

    const onStart = (e: TouchEvent) => {
      if (e.touches.length >= 2) {
        solo = false;
        pinch = { dist: touchDist(e.touches), zoom: zoomRef.current };
      } else {
        solo = true;
        tapX = e.touches[0].clientX;
        tapY = e.touches[0].clientY;
      }
    };

    const onMove = (e: TouchEvent) => {
      if (e.touches.length >= 2 && pinch && pinch.dist > 0) {
        e.preventDefault();
        const next = clampZoom(pinch.zoom * (touchDist(e.touches) / pinch.dist));
        zoomRef.current = next;
        setZoom(next);
      } else if (
        e.touches.length === 1 &&
        Math.hypot(e.touches[0].clientX - tapX, e.touches[0].clientY - tapY) > 12
      ) {
        solo = false; // کشیدن، نه ضربه
      }
    };

    const onEnd = () => {
      pinch = null;
      if (solo) {
        const now = Date.now();
        if (now - lastTap < 320) {
          // دوبار-ضربه: بین «جای‌گیری عرض» و «بزرگ ۲.۵ برابر» جابه‌جا شو
          const target = zoomRef.current > 1.05 ? 1 : 2.5;
          zoomRef.current = target;
          setZoom(target);
          lastTap = 0;
        } else {
          lastTap = now;
        }
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      const next = clampZoom(zoomRef.current * (e.deltaY < 0 ? 1.12 : 0.89));
      zoomRef.current = next;
      setZoom(next);
    };

    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: false });
    el.addEventListener("touchend", onEnd);
    el.addEventListener("touchcancel", onEnd);
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
      el.removeEventListener("touchcancel", onEnd);
      el.removeEventListener("wheel", onWheel);
    };
  }, [orientation]);

  if (!invoice) {
    return (
      <div className="min-h-screen">
        <ScreenHeader title="پیش‌نمایش فاکتور" onBack={onBack} />
        <p className="p-8 text-center text-sm text-muted-foreground">فاکتور یافت نشد</p>
      </div>
    );
  }

  // نام فایل انگلیسی تا در همه‌ی اپ‌ها (جیمیل، واتساپ و…) سالم بماند
  const fileBase = `ForoshYar-Invoice-${invoice.number || invoice.id.slice(0, 6)}`;

  /* کپشن اشتراک — از الگوی تنظیمات با مشخصات همین فاکتور پر می‌شود */
  const resolvedCaption = invoice
    ? resolveShareCaption(shareCaptionTemplate, {
        number: invoice.number ? faNum(Number(invoice.number)) : "—",
        customer: invoice.customerName || "مشتری عمومی",
        total: faMoney(invoiceTotals(invoice).total, useStore.getState().profile.currency),
        date: faDate(invoice.createdAt),
        shop: useStore.getState().profile.businessName || "فروش‌یار",
      })
    : "";
  const activeCaption = captionDraft !== null ? captionDraft : resolvedCaption;

  async function runShare(format: ExportFormat) {
    if (!paperRef.current || busy) return;
    setBusy(format);
    setShareOpen(false);
    try {
      const result = await shareInvoice(
        paperRef.current,
        fileBase,
        format,
        orientation,
        activeCaption || undefined
      );
      if (result === "shared") {
        toast.success("پنجره اشتراک‌گذاری باز شد");
      } else if (result === "downloaded") {
        toast.info("اشتراک‌گذاری مستقیم در این دستگاه پشتیبانی نمی‌شود؛ فاکتور دانلود شد");
      }
    } catch {
      toast.error("خطا در ساخت فایل فاکتور");
    } finally {
      setBusy(null);
    }
  }

  async function runDownload(format: ExportFormat) {
    if (!paperRef.current || busy) return;
    setBusy(format);
    try {
      const { result, path } = await downloadInvoice(
        paperRef.current,
        fileBase,
        format,
        orientation
      );
      if (result === "downloaded") {
        toast.success(
          isNative && path
            ? `فاکتور دانلود و در «${path}» ذخیره شد`
            : isNative
              ? "فاکتور آماده شد — از پنجره باز شده ذخیره کنید"
              : `فاکتور دانلود شد (${path})`
        );
      }
    } catch {
      toast.error("خطا در ذخیره فاکتور");
    } finally {
      setBusy(null);
    }
  }

  async function copyCaption() {
    try {
      await navigator.clipboard.writeText(activeCaption);
      toast.success("کپشن کپی شد؛ در پیام‌رسان بچسبانید");
    } catch {
      toast.error("کپی ممکن نشد");
    }
  }

  return (
    <div className="min-h-screen bg-muted/60">
      <ScreenHeader
        title="پیش‌نمایش فاکتور"
        onBack={onBack}
        left={
          <Button
            size="sm"
            variant="secondary"
            className="h-8 rounded-full text-xs"
            onClick={() => onEdit(invoice.id)}
          >
            <Pencil className="h-3.5 w-3.5" />
            ویرایش
          </Button>
        }
      />

      <div
        className={cn(
          "mx-auto w-full px-4 pb-40 pt-4",
          orientation === "landscape" ? "max-w-6xl" : "max-w-2xl"
        )
      }>
        {orientation === "landscape" ? (
          <div className="space-y-2">
            <p className="flex items-center justify-center gap-1.5 rounded-full bg-tint px-3 py-1 text-center text-[10.5px] font-bold text-[var(--deep)]">
              حالت افقی — برای دیدن تمام عرض بکشید
            </p>
            <div className="overflow-x-auto pb-2">
              <div className="w-[1123px] max-w-none">
                <InvoicePaper ref={paperRef} invoice={invoice} orientation="landscape" />
              </div>
            </div>
          </div>
        ) : (
          <div ref={fitWrapRef} className="w-full">
            <p className="mb-2 flex items-center justify-center gap-1.5 rounded-full bg-tint px-3 py-1 text-center text-[10.5px] font-bold text-[var(--deep)]">
              برای بزرگ‌نمایی، دو انگشت را باز کنید یا دوبار ضربه بزنید
            </p>
            <div
              ref={viewRef}
              className="overflow-x-auto pb-2"
              style={{ touchAction: "pan-x pan-y" }}
            >
              {/* جای‌گیر مقیاس‌شده — عرض/ارتفاعش با زوم بزرگ‌تر می‌شود تا اسکرول افقی فعال شود */}
              <div
                style={{
                  position: "relative",
                  width: zoom > 1.001 ? `${zoom * 100}%` : "100%",
                  height:
                    paperH > 0 && fitScale > 0 ? paperH * fitScale * zoom : undefined,
                }}
              >
                <div
                  style={{
                    width: PORTRAIT_PAPER_WIDTH,
                    position: "absolute",
                    top: 0,
                    right: 0,
                    transform: `scale(${fitScale * zoom})`,
                    transformOrigin: "top right",
                  }}
                >
                  <InvoicePaper ref={paperRef} invoice={invoice} orientation="portrait" />
                </div>
              </div>
            </div>

            {/* کنترل بزرگ‌نمایی */}
            <div className="mt-1 flex items-center justify-center gap-2">
              <Button
                variant="outline"
                size="icon"
                className="h-11 w-11 rounded-full"
                onClick={() => applyZoom(zoom - 0.25)}
                disabled={zoom <= MIN_ZOOM + 0.001}
                aria-label="کوچک‌نمایی"
              >
                <ZoomOut className="h-5 w-5" />
              </Button>
              <button
                type="button"
                onClick={() => applyZoom(1)}
                className="h-11 min-w-20 rounded-full bg-tint px-3 text-xs font-extrabold text-brand tabular-nums active:scale-95"
                aria-label="بازگشت به اندازه معمول"
                title="بازگشت به اندازه معمول"
              >
                {faNum(Math.round(zoom * 100))}٪
              </button>
              <Button
                variant="outline"
                size="icon"
                className="h-11 w-11 rounded-full"
                onClick={() => applyZoom(zoom + 0.25)}
                disabled={zoom >= MAX_ZOOM - 0.001}
                aria-label="بزرگ‌نمایی"
              >
                <ZoomIn className="h-5 w-5" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* نوار عملیات */}
      <div className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-md items-center gap-2 p-3">
          <Button
            className="h-12 flex-1 rounded-xl font-bold shadow-md shadow-primary/25"
            disabled={!!busy}
            onClick={() => setShareOpen(true)}
          >
            {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Share2 className="h-5 w-5" />}
            اشتراک‌گذاری
          </Button>

          <Button
            variant="outline"
            className="h-12 w-14 rounded-xl p-0"
            disabled={!!busy}
            aria-label="ثبت مرجوعی"
            title="ثبت مرجوعی"
            onClick={() => setReturnOpen(true)}
          >
            <RotateCcw className="h-5 w-5 text-warning" />
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                className="h-12 w-14 rounded-xl p-0"
                disabled={!!busy}
                aria-label="دانلود فاکتور"
              >
                <Download className="h-5 w-5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="center" className="w-44">
              <DropdownMenuItem onClick={() => runDownload("png")}>
                <ImageIcon className="h-4 w-4" /> دانلود PNG
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => runDownload("jpg")}>
                <FileImage className="h-4 w-4" /> دانلود JPG
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => runDownload("pdf")}>
                <FileDown className="h-4 w-4" /> دانلود PDF
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {!isNative && (
            <Button
              variant="outline"
              className="h-12 w-14 rounded-xl p-0"
              aria-label="چاپ فاکتور"
              onClick={() => window.print()}
            >
              <Printer className="h-5 w-5" />
            </Button>
          )}
        </div>
      </div>

      {/* انتخاب فرمت اشتراک‌گذاری */}
      <Drawer
        open={shareOpen}
        onOpenChange={(o) => {
          setShareOpen(o);
          if (!o) setCaptionDraft(null);
        }}
      >
        <DrawerContent aria-describedby={undefined} className="mx-auto max-w-md rounded-t-3xl">
          <DrawerHeader className="pb-1">
            <DrawerTitle className="text-center text-sm">
              اشتراک‌گذاری فاکتور در چه قالبی؟
            </DrawerTitle>
          </DrawerHeader>
          <div className="grid grid-cols-3 gap-2 px-4">
            <ShareOption
              icon={ImageIcon}
              title="PNG"
              subtitle="کیفیت بالا"
              onClick={() => runShare("png")}
              busy={busy === "png"}
              disabled={!!busy}
            />
            <ShareOption
              icon={FileImage}
              title="JPG"
              subtitle="حجم کمتر"
              onClick={() => runShare("jpg")}
              busy={busy === "jpg"}
              disabled={!!busy}
            />
            <ShareOption
              icon={FileText}
              title="PDF"
              subtitle="مناسب چاپ"
              onClick={() => runShare("pdf")}
              busy={busy === "pdf"}
              disabled={!!busy}
            />
          </div>

          {/* کپشن همراه فایل — قابل ویرایش */}
          <div className="space-y-2 p-4 pt-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold">کپشن همراه فاکتور</p>
              <button
                type="button"
                onClick={copyCaption}
                className="rounded-full bg-tint px-3 py-1 text-[10.5px] font-bold text-brand active:scale-95"
              >
                کپی کپشن
              </button>
            </div>
            <textarea
              value={activeCaption}
              onChange={(e) => setCaptionDraft(e.target.value)}
              rows={3}
              placeholder="متنی برای ارسال کنار فاکتور بنویسید..."
              className="w-full resize-none rounded-xl border bg-muted/40 px-3 py-2 text-xs leading-6 outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring"
            />
            <p className="text-[10px] leading-4 text-muted-foreground">
              متن همراه فایل ارسال می‌شود؛ اگر فایل در بعضی اپ‌ها نیامد، از «کپی کپشن» استفاده کنید.
            </p>
          </div>
        </DrawerContent>
      </Drawer>

      {/* ثبت مرجوعی */}
      {returnOpen && (
        <ReturnDialog
          invoiceId={invoice.id}
          onClose={() => setReturnOpen(false)}
        />
      )}

      {/* نسخه چاپی — همان برگه پیش‌نمایش، دقیقاً مطابق آنچه دیده می‌شود */}
      {!isNative && (
        <PrintMount>
          <div className="fy-print-sheet">
            <InvoicePaper invoice={invoice} orientation="portrait" />
          </div>
        </PrintMount>
      )}
    </div>
  );
}

function ShareOption({
  icon: Icon,
  title,
  subtitle,
  onClick,
  busy,
  disabled,
}: {
  icon: typeof FileText;
  title: string;
  subtitle: string;
  onClick: () => void;
  busy: boolean;
  disabled: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="flex flex-col items-center gap-1.5 rounded-2xl border bg-card p-4 transition-colors hover:border-primary/50 hover:bg-tint/50 disabled:opacity-60 active:scale-95"
    >
      {busy ? (
        <Loader2 className="h-6 w-6 animate-spin text-brand" />
      ) : (
        <Icon className="h-6 w-6 text-brand" />
      )}
      <span className="text-sm font-extrabold">{title}</span>
      <span className="text-[10px] text-muted-foreground">{subtitle}</span>
    </button>
  );
}
