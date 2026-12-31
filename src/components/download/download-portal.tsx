"use client";

/* فروش‌یار — صفحه دریافت نسخه ویندوز
   نمایش چهار فایل تحویلی (ZIP / EXE / BAT / MD) با پیش‌نمایش،
   گالری تصاویر برنامه، راهنمای نصب و امکان اجرای زنده برنامه */

import { useEffect, useState } from "react";
import Image from "next/image";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  FileArchive,
  AppWindow,
  FileText,
  TerminalSquare,
  Download,
  Copy,
  Check,
  MonitorPlay,
  ShieldAlert,
  Printer,
  BarChart3,
  LayoutDashboard,
  FileSpreadsheet,
  Warehouse,
  Undo2,
  Coins,
  Palette,
  Command,
  Loader2,
  X,
  PackageOpen,
  Globe,
  MonitorCog,
  ReceiptText,
  BadgeCheck,
  HardDrive,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { DirectionProvider } from "@radix-ui/react-direction";
import { ProApp } from "@/components/pro/pro-app";

const toFa = (v: string | number) =>
  String(v).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);

type FileKey = "zip" | "exe" | "bat" | "md";

interface Deliverable {
  key: FileKey;
  name: string;
  href: string;
  title: string;
  desc: string;
  size: string;
  kind: string;
  sha: string;
  recommended?: boolean;
}

const FILES: Deliverable[] = [
  {
    key: "zip",
    name: "ForoshYar-Windows-x64-v1.0.0.zip",
    href: "/download/ForoshYar-Windows-x64-v1.0.0.zip",
    title: "بسته کامل ویندوز (پیشنهادی)",
    desc: "همه چیز در یک بسته؛ پس از استخراج، برنامه بدون هیچ نصب اضافه‌ای آماده اجراست. این گزینه برای بیشتر کاربران مناسب‌ترین انتخاب است.",
    size: "۱۵۵ مگابایت",
    kind: "ZIP Archive",
    sha: "e9492b668fe5269af6c12623b280775d6d966b5e0c72cc2eaf5606da56e9e6ac",
    recommended: true,
  },
  {
    key: "exe",
    name: "ForoshYar.exe",
    href: "/download/ForoshYar.exe",
    title: "برنامه میزبان",
    desc: "فایل اجرایی حالت میزبان؛ با دوبار کلیک، پنجره اختصاصی «فروش‌یار» باز می‌شود. این فایل به فایل‌های همراه خود در بسته ZIP نیاز دارد و به‌تنهایی اجرا نمی‌شود.",
    size: "۲۳۹٫۵ مگابایت",
    kind: "Application",
    sha: "a8460689c175b13a1de276b9a6a5d6a7b7a4360d8877aa29d8ff00dae0af5312",
  },
  {
    key: "bat",
    name: "ForoshYar-Web.bat",
    href: "/download/ForoshYar-Web.bat",
    title: "راه‌انداز حالت وب",
    desc: "اجرای «فروش‌یار» در مرورگر روی localhost؛ فایل را کنار ForoshYar.exe در پوشه بسته قرار داده و دوبار کلیک کنید تا برنامه روی 127.0.0.1:8365 باز شود.",
    size: "۴۸ بایت",
    kind: "Batch Script",
    sha: "63d10edf7dfb0e55a8c7acaa7e062e9d91a731cc8e0cc070dddef1fb6c051164",
  },
  {
    key: "md",
    name: "ForoshYar-RAHNAMA.md",
    href: "/download/ForoshYar-RAHNAMA.md",
    title: "راهنمای کامل (متنی)",
    desc: "راهنمای نصب، راه‌اندازی، پشتیبان‌گیری و فهرست امکانات به زبان فارسی؛ قابل مطالعه در هر ویرایشگر متن و نمایشگر مارک‌داون.",
    size: "۷٫۶ کیلوبایت",
    kind: "Markdown",
    sha: "b99a56005afac449d905da037f49f5b1b96df62b5cbc16d77e197c583f5b2f4a",
  },
];

const SHOTS = [
  { src: "/download/preview/1-dashboard.png", caption: "داشبورد مدیریتی" },
  { src: "/download/preview/2-editor.png", caption: "صدور فاکتور" },
  { src: "/download/preview/3-invoice-preview.png", caption: "پیش‌نمایش و چاپ فاکتور" },
  { src: "/download/preview/4-invoices.png", caption: "فهرست فاکتورها" },
  { src: "/download/preview/5-profit.png", caption: "گزارش سود" },
  { src: "/download/preview/6-club.png", caption: "باشگاه مشتریان" },
  { src: "/download/preview/7-themes.png", caption: "۱۲ تم رنگی با حالت شب و روز" },
];

const FEATURES = [
  { icon: ReceiptText, title: "فاکتور و فروش", desc: "صدور سریع با جست‌وجوی فرمان، تخفیف، مالیات و پیگیری تسویه" },
  { icon: Printer, title: "چاپ هم‌اندازه", desc: "برگه چاپ دقیقاً همان پیش‌نمایش فاکتور است" },
  { icon: Warehouse, title: "انبار هوشمند", desc: "کسر خودکار موجودی با فروش و افزودن با خرید و مرجوع" },
  { icon: Undo2, title: "مرجوع فروشگاه‌محور", desc: "پرداخت مبلغ مرجوع از سوی فروشگاه با کسر خسارت درصدی" },
  { icon: Coins, title: "باشگاه مشتریان", desc: "امتیاز خودکار بر پایه مبلغ خرید و مصرف در خرید بعدی" },
  { icon: BarChart3, title: "گزارش سود", desc: "سود بر پایه بهای خریدِ لحظه فروش؛ روز، هفته، ماه، سال و دلخواه" },
  { icon: LayoutDashboard, title: "داشبورد مدیریتی", desc: "فروش، مطالبات، ارزش انبار و روند فروشگاه در یک نگاه" },
  { icon: FileSpreadsheet, title: "خروجی اکسل", desc: "همه سلول‌ها متنی؛ خروجی تک‌فاکتور و گزارش سود حرفه‌ای" },
  { icon: Palette, title: "۱۲ تم رنگی", desc: "حالت شب و روز مستقل برای هر تم، متناسب با سلیقه شما" },
  { icon: Command, title: "جست‌وجوی فرمان", desc: "دسترسی سریع به همه امکانات با Ctrl+K" },
  { icon: Globe, title: "حالت وب localhost", desc: "اجرای برنامه در مرورگر روی 127.0.0.1:8365 با یک دوبار کلیک" },
  { icon: MonitorCog, title: "دو حالت اجرا", desc: "پنجره اختصاصی میزبان یا مرورگر؛ انتخاب با شماست" },
];

const FILE_ICONS: Record<FileKey, typeof FileArchive> = {
  zip: FileArchive,
  exe: AppWindow,
  bat: TerminalSquare,
  md: FileText,
};

const ZIP_TREE = `ForoshYar/
├─ ForoshYar.exe          ← برنامه اصلی (حالت میزبان)
├─ ForoshYar-Web.bat      ← حالت وب (مرورگر روی localhost)
├─ README.txt             ← راهنمای کوتاه
├─ resources/
│  └─ app/
│     ├─ main.js          ← هسته پوسته ویندوزی
│     ├─ preload.js
│     └─ out/             ← رابط کاربری فارسی
└─ locales/               ← زبان‌های پوسته (شامل فارسی)`;

const BAT_CODE = `@echo off
start "" "%~dp0ForoshYar.exe" --web`;

function ShaRow({ sha }: { sha: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(sha);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* بی‌صدا */
    }
  };
  return (
    <button
      type="button"
      onClick={copy}
      className="flex items-center gap-1.5 rounded-md bg-muted/60 px-2 py-1 font-mono text-[11px] text-muted-foreground transition-colors hover:bg-muted"
      dir="ltr"
      title="کپی صحت فایل (SHA-256)"
    >
      <span>{sha.slice(0, 10)}…{sha.slice(-8)}</span>
      {copied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
    </button>
  );
}

function FilePreview({ fileKey }: { fileKey: FileKey }) {
  const [mdText, setMdText] = useState<string | null>(null);

  useEffect(() => {
    if (fileKey !== "md") return;
    let alive = true;
    fetch("/download/ForoshYar-RAHNAMA.md")
      .then((r) => r.text())
      .then((t) => { if (alive) setMdText(t); })
      .catch(() => { if (alive) setMdText("خواندن فایل ممکن نشد."); });
    return () => { alive = false; };
  }, [fileKey]);

  if (fileKey === "md") {
    return (
      <div className="max-h-[60vh] overflow-y-auto rounded-lg border bg-white p-5 leading-7 [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_h1]:mt-4 [&_h1]:mb-3 [&_h1]:text-xl [&_h1]:font-extrabold [&_h2]:mt-5 [&_h2]:mb-2 [&_h2]:border-b [&_h2]:pb-1.5 [&_h2]:text-lg [&_h2]:font-bold [&_h3]:mt-4 [&_h3]:mb-2 [&_h3]:font-bold [&_hr]:my-4 [&_li]:my-1 [&_p]:my-2 [&_table]:w-full [&_td]:border [&_td]:p-2 [&_th]:border [&_th]:bg-muted [&_th]:p-2 [&_ul]:list-disc [&_ul]:pr-5">
        {mdText ? (
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{mdText}</ReactMarkdown>
        ) : (
          <div className="flex items-center justify-center gap-2 py-10 text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> در حال بارگذاری…
          </div>
        )}
      </div>
    );
  }
  if (fileKey === "bat") {
    return (
      <div className="space-y-3">
        <pre dir="ltr" className="overflow-x-auto rounded-lg border bg-zinc-950 p-4 font-mono text-[13px] leading-6 text-emerald-300">
          {BAT_CODE}
        </pre>
        <p className="text-sm leading-6 text-muted-foreground">
          این فایل، برنامه را در حالت وب راه‌اندازی می‌کند: مرورگر پیش‌فرض شما به‌طور خودکار روی
          <span dir="ltr" className="mx-1 font-mono">http://127.0.0.1:8365</span>
          باز می‌شود. فایل باید کنار ForoshYar.exe داخل پوشه بسته ZIP قرار داشته باشد.
        </p>
      </div>
    );
  }
  if (fileKey === "zip") {
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap gap-2 text-sm">
          <Badge variant="secondary" className="gap-1"><PackageOpen className="h-3 w-3" /> {toFa(133)} فایل</Badge>
          <Badge variant="secondary" className="gap-1"><HardDrive className="h-3 w-3" /> {toFa(380)} مگابایت پس از استخراج</Badge>
          <Badge variant="secondary" className="gap-1"><BadgeCheck className="h-3 w-3" /> بدون نیاز به نصب</Badge>
        </div>
        <pre dir="ltr" className="overflow-x-auto rounded-lg border bg-zinc-950 p-4 font-mono text-[12.5px] leading-6 text-emerald-300">
          {ZIP_TREE}
        </pre>
        <p className="text-sm leading-6 text-muted-foreground">
          کافی است بسته را استخراج کنید و روی ForoshYar.exe دوبار کلیک کنید؛ برای حالت وب هم ForoshYar-Web.bat در همان پوشه اجرا می‌شود.
        </p>
      </div>
    );
  }
  return (
    <div className="space-y-3 text-sm leading-7">
      <div className="flex items-center gap-3 rounded-lg border bg-muted/40 p-3">
        <AppWindow className="h-8 w-8 text-emerald-600" />
        <div>
          <div className="font-bold">ForoshYar.exe — پوسته ویندوزی «فروش‌یار»</div>
          <div className="text-muted-foreground">حالت میزبان: پنجره اختصاصی برنامه، مخصوص Windows 10 و 11 (۶۴ بیت)</div>
        </div>
      </div>
      <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
        <div>
          این فایل به‌تنهایی اجرا نمی‌شود؛ پوشه <span dir="ltr" className="font-mono">resources</span> و فایل‌های کنارش لازم است.
          پیشنهاد ما دانلود <b>بسته کامل ZIP</b> است.
        </div>
      </div>
      <div className="flex items-start gap-2 rounded-lg border bg-muted/40 p-3 text-muted-foreground">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
        <div>
          در اولین اجرا ممکن است هشدار SmartScreen نمایش داده شود؛ روی <b>More info</b> و سپس <b>Run anyway</b> کلیک کنید.
        </div>
      </div>
    </div>
  );
}

function PreviewDialog({ fileKey, onClose }: { fileKey: FileKey | null; onClose: () => void }) {
  const file = FILES.find((f) => f.key === fileKey);
  return (
    <Dialog open={!!fileKey} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        {file && (
          <>
            <DialogTitle className="flex flex-wrap items-center gap-2">
              <span className="text-base font-extrabold">پیش‌نمایش {file.title}</span>
              <span dir="ltr" className="font-mono text-xs font-normal text-muted-foreground">{file.name}</span>
            </DialogTitle>
            <DialogDescription className="sr-only">پیش‌نمایش محتوای فایل {file.name}</DialogDescription>
            <FilePreview fileKey={file.key} />
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function ShotDialog({ idx, onClose }: { idx: number | null; onClose: () => void }) {
  const shot = idx === null ? null : SHOTS[idx];
  return (
    <Dialog open={idx !== null} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-6xl">
        {shot && (
          <>
            <DialogTitle className="sr-only">{shot.caption}</DialogTitle>
            <DialogDescription className="sr-only">نمای بزرگ‌تر تصویر {shot.caption}</DialogDescription>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-base font-extrabold">{shot.caption}</span>
                <Button variant="ghost" size="icon" onClick={onClose} aria-label="بستن">
                  <X className="h-4 w-4" />
                </Button>
              </div>
              <div className="relative w-full overflow-hidden rounded-xl border">
                <Image
                  src={shot.src}
                  alt={shot.caption}
                  width={1280}
                  height={800}
                  className="h-auto w-full"
                  priority
                />
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function DownloadPortal() {
  const [mode, setMode] = useState<"portal" | "app">("portal");
  const [previewKey, setPreviewKey] = useState<FileKey | null>(null);
  const [shotIdx, setShotIdx] = useState<number | null>(null);

  if (mode === "app") {
    return (
      <div className="min-h-screen">
        <DirectionProvider dir="rtl">
          <ProApp />
        </DirectionProvider>
        <Button
          onClick={() => setMode("portal")}
          className="fixed bottom-4 left-4 z-[100] gap-2 rounded-full shadow-lg"
          size="sm"
        >
          <X className="h-4 w-4" /> بازگشت به صفحه دریافت
        </Button>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#FAFAF9]">
      {/* نوار بالایی */}
      <header className="sticky top-0 z-40 border-b bg-white/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Image src="/icon.png" alt="آیکون فروش‌یار" width={40} height={40} className="rounded-xl" />
            <div>
              <div className="text-lg font-extrabold leading-5">فروش‌یار</div>
              <div className="text-xs text-muted-foreground">نسخه ویندوز {toFa("1.0.0")}</div>
            </div>
            <Badge className="mr-2 hidden bg-emerald-700 hover:bg-emerald-700 sm:inline-flex">آماده دریافت</Badge>
          </div>
          <Button variant="outline" onClick={() => setMode("app")} className="gap-2">
            <MonitorPlay className="h-4 w-4" /> اجرای زنده برنامه
          </Button>
        </div>
      </header>

      <main className="flex-1">
        {/* قهرمان */}
        <section className="border-b bg-gradient-to-b from-emerald-950 via-emerald-900 to-emerald-800 text-white">
          <div className="mx-auto max-w-6xl px-4 py-14 text-center sm:px-6 sm:py-16">
            <div className="mx-auto mb-5 flex w-fit items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-sm">
              <PackageOpen className="h-4 w-4" /> چهار فایل تحویلی + پیش‌نمایش کامل
            </div>
            <h1 className="text-3xl font-black leading-snug sm:text-4xl">
              فروش‌یار برای ویندوز
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-base leading-7 text-emerald-100/90">
              سامانه مدیریت فاکتور، فروش، انبار و مشتریان؛ با دو حالت اجرا روی ویندوز:
              پنجره اختصاصی برنامه یا مرورگر روی localhost. همه داده‌ها روی همین دستگاه ذخیره می‌شود.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-2 text-sm">
              {["Windows 10 و 11 — ۶۴ بیت", "بدون نیاز به نصب", `${toFa(4)} فایل تحویلی`, `${toFa(12)} تم رنگی`, "چاپ هم‌اندازه با پیش‌نمایش"].map((chip) => (
                <span key={chip} className="rounded-full bg-white/10 px-3.5 py-1.5">{chip}</span>
              ))}
            </div>
          </div>
        </section>

        {/* فایل‌های دریافت */}
        <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <div className="mb-6">
            <h2 className="text-2xl font-extrabold">فایل‌های دریافت</h2>
            <p className="mt-1 text-sm text-muted-foreground">هر چهار فایل تحویلی، با پیش‌نمایش و عدد صحت (SHA-256)</p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {FILES.map((f) => {
              const Icon = FILE_ICONS[f.key];
              return (
                <div
                  key={f.key}
                  className="flex flex-col rounded-2xl border bg-white p-5 shadow-sm transition-shadow hover:shadow-md"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                        <Icon className="h-6 w-6" />
                      </div>
                      <div>
                        <div className="font-extrabold">{f.title}</div>
                        <div dir="ltr" className="font-mono text-xs text-muted-foreground">{f.name}</div>
                      </div>
                    </div>
                    {f.recommended && (
                      <Badge className="shrink-0 bg-emerald-700 hover:bg-emerald-700">پیشنهادی</Badge>
                    )}
                  </div>
                  <p className="mt-3 flex-1 text-sm leading-6 text-muted-foreground">{f.desc}</p>
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <Badge variant="secondary">{f.kind}</Badge>
                    <Badge variant="secondary">{f.size}</Badge>
                    <ShaRow sha={f.sha} />
                  </div>
                  <div className="mt-4 flex gap-2">
                    <a href={f.href} download className="flex-1">
                      <Button className="w-full gap-2 bg-emerald-700 hover:bg-emerald-800">
                        <Download className="h-4 w-4" /> دانلود
                      </Button>
                    </a>
                    <Button variant="outline" onClick={() => setPreviewKey(f.key)} className="gap-2">
                      پیش‌نمایش
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* راهنمای نصب */}
        <section className="border-y bg-white">
          <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
            <h2 className="text-2xl font-extrabold">نصب در سه گام</h2>
            <div className="mt-6 grid gap-4 md:grid-cols-3">
              {[
                { n: "۱", t: "دانلود بسته کامل", d: "فایل ForoshYar-Windows-x64-v1.0.0.zip را از همین صفحه دریافت کنید." },
                { n: "۲", t: "استخراج ZIP", d: "روی فایل راست‌کلیک و «Extract All» را بزنید؛ همه اجزای برنامه در یک پوشه قرار می‌گیرد." },
                { n: "۳", t: "اجرا", d: "حالت میزبان: دوبار کلیک روی ForoshYar.exe — حالت وب: دوبار کلیک روی ForoshYar-Web.bat" },
              ].map((s) => (
                <div key={s.n} className="rounded-2xl border p-5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-700 font-extrabold text-white">{s.n}</div>
                  <div className="mt-3 font-bold">{s.t}</div>
                  <p className="mt-1.5 text-sm leading-6 text-muted-foreground">{s.d}</p>
                </div>
              ))}
            </div>
            <div className="mt-6 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <b>هشدار اولین اجرا:</b> چون برنامه امضای دیجیتال تجاری ندارد، ممکن است ویندوز هشدار SmartScreen نمایش دهد؛
                روی <b>More info</b> و سپس <b>Run anyway</b> کلیک کنید. این پیام فقط یک‌بار ظاهر می‌شود.
              </div>
            </div>
          </div>
        </section>

        {/* گالری برنامه */}
        <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <div className="mb-6">
            <h2 className="text-2xl font-extrabold">پیش‌نمایش برنامه</h2>
            <p className="mt-1 text-sm text-muted-foreground">تصاویر واقعی از نسخه ویندوز؛ روی هر تصویر کلیک کنید تا بزرگ‌تر دیده شود.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {SHOTS.map((s, i) => (
              <button
                key={s.src}
                type="button"
                onClick={() => setShotIdx(i)}
                className="group overflow-hidden rounded-2xl border bg-white text-right shadow-sm transition-shadow hover:shadow-md"
              >
                <div className="relative aspect-[16/10] overflow-hidden bg-muted">
                  <Image
                    src={s.src}
                    alt={s.caption}
                    width={1280}
                    height={800}
                    className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                </div>
                <div className="px-4 py-3 text-sm font-bold">{s.caption}</div>
              </button>
            ))}
          </div>
        </section>

        {/* امکانات */}
        <section className="border-y bg-white">
          <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
            <h2 className="text-2xl font-extrabold">امکانات کلیدی نسخه ویندوز</h2>
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((f) => (
                <div key={f.title} className="rounded-2xl border p-4">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                      <f.icon className="h-4.5 w-4.5" />
                    </div>
                    <div className="font-bold">{f.title}</div>
                  </div>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{f.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* جدول صحت فایل‌ها */}
        <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <h2 className="text-2xl font-extrabold">مشخصات فایل‌ها</h2>
          <p className="mt-1 text-sm text-muted-foreground">برای اطمینان از سلامت دانلود، می‌توانید عدد SHA-256 هر فایل را با خروجی فرمان <span dir="ltr" className="font-mono">certutil -hashfile</span> مقایسه کنید.</p>
          <div className="mt-6 max-h-96 overflow-y-auto rounded-2xl border">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-muted/90 backdrop-blur">
                <tr className="text-right">
                  <th className="p-3 font-bold">فایل</th>
                  <th className="p-3 font-bold">حجم</th>
                  <th className="hidden p-3 font-bold sm:table-cell">SHA-256</th>
                </tr>
              </thead>
              <tbody>
                {FILES.map((f) => (
                  <tr key={f.key} className="border-t">
                    <td dir="ltr" className="p-3 text-left font-mono text-xs">{f.name}</td>
                    <td className="p-3">{f.size}</td>
                    <td dir="ltr" className="hidden break-all p-3 text-left font-mono text-[11px] text-muted-foreground sm:table-cell">{f.sha}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      {/* پانوشت چسبیده */}
      <footer className="mt-auto border-t bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-5 text-sm text-muted-foreground sm:flex-row sm:px-6">
          <div className="font-bold text-foreground">فروش‌یار — ساخته‌شده توسط محمدامین محبتی</div>
          <div>نسخه ویندوز {toFa("1.0.0")} • آذر {toFa(1405)}</div>
        </div>
      </footer>

      <PreviewDialog fileKey={previewKey} onClose={() => setPreviewKey(null)} />
      <ShotDialog idx={shotIdx} onClose={() => setShotIdx(null)} />
    </div>
  );
}
