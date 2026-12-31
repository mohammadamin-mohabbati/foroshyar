"use client";

/* فروش‌یار — ماژول درباره‌ما
   شناسنامه برنامه، توسعه‌دهنده، امنیت و حریم خصوصی، مجوزهای متن‌باز — کاملاً کلاینت-محلی */

import { useEffect, useState } from "react";
import {
  Check,
  Copy,
  Info,
  Mail,
  ScrollText,
  ShieldCheck,
  Store,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useStore } from "@/lib/pro/store";
import { faNum, faDateLong, toFa } from "@/lib/persian";
import { APP_VERSION, APP_BUILD, APP_RELEASE_TS } from "@/lib/version";
import { PageHeader, SectionCard } from "@/components/pro/ui";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

declare global {
  interface Window {
    foroshyar?: { desktop?: boolean };
  }
}

const DEV_NAME = "محمدامین محبتی";
const DEV_EMAIL = "mohammadaminmohabbatii@gmail.com";

/* کتابخانه‌های متن‌باز استفاده‌شده در فروش‌یار */
const LIBS: { name: string }[] = [
  { name: "React" },
  { name: "Next.js" },
  { name: "Tailwind CSS" },
  { name: "shadcn/ui" },
  { name: "Radix UI" },
  { name: "Zustand" },
  { name: "ExcelJS" },
  { name: "jsPDF" },
  { name: "html2canvas-pro" },
  { name: "JsBarcode" },
  { name: "Recharts" },
  { name: "Lucide Icons" },
];

const PRIVACY_POINTS = [
  "همه داده‌ها فقط روی همین دستگاه ذخیره می‌شود",
  "بدون نیاز به اینترنت",
  "پشتیبان‌گیری دستی و بازیابی کامل",
  "ابطال مستند اسناد مالی به‌جای حذف",
];

/* ---------------- ردیف اطلاعات ---------------- */

function InfoRow({
  label,
  value,
  ltr = false,
  first = false,
}: {
  label: string;
  value: string;
  ltr?: boolean;
  first?: boolean;
}) {
  return (
    <div>
      {!first && <Separator className="my-2" />}
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="text-muted-foreground">{label}</span>
        <span
          className={cn("font-bold", ltr && "font-mono text-xs tabular-nums")}
          dir={ltr ? "ltr" : undefined}
        >
          {value}
        </span>
      </div>
    </div>
  );
}

/* ---------------- کارت شناسنامه برنامه ---------------- */

function HeroSection({ logo, platform }: { logo: string; platform: string }) {
  return (
    <SectionCard>
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
        {logo ? (
          <img
            src={logo}
            alt="لوگوی فروش‌یار"
            className="h-16 w-16 shrink-0 rounded-2xl border bg-background object-contain p-1"
          />
        ) : (
          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-tint">
            <Store className="h-8 w-8 text-brand" />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-black md:text-2xl">فروش‌یار</h2>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground md:text-[13px]">
            سامانه مدیریت فروش و انبارداری — کاملاً آفلاین
          </p>
        </div>
      </div>
      <div className="mt-4 grid gap-1 border-t pt-4">
        <InfoRow first label="نسخه برنامه" value={toFa(APP_VERSION)} />
        <InfoRow label="شماره ساخت" value={faNum(APP_BUILD)} />
        <InfoRow label="تاریخ انتشار این نسخه" value={faDateLong(APP_RELEASE_TS)} />
        <InfoRow label="پلتفرم" value={platform} />
      </div>
    </SectionCard>
  );
}

/* ---------------- کارت توسعه‌دهنده ---------------- */

function DeveloperSection() {
  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(DEV_EMAIL);
      toast.success("ایمیل کپی شد");
    } catch {
      toast.error("کپی انجام نشد");
    }
  };

  const sendEmail = () => {
    window.location.href = `mailto:${DEV_EMAIL}?subject=${encodeURIComponent("فروش‌یار")}`;
  };

  return (
    <SectionCard title="طراح و توسعه‌دهنده" icon={UserRound}>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="text-muted-foreground">طراح و توسعه‌دهنده</span>
        <span className="font-bold">{DEV_NAME}</span>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="text-muted-foreground">ایمیل</span>
        <span dir="ltr" className="font-mono text-xs font-bold tabular-nums">
          {DEV_EMAIL}
        </span>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm" className="gap-1.5" onClick={copyEmail}>
          <Copy className="h-3.5 w-3.5" />
          کپی ایمیل
        </Button>
        <Button variant="outline" size="sm" className="gap-1.5" onClick={sendEmail}>
          <Mail className="h-3.5 w-3.5" />
          ارسال ایمیل
        </Button>
      </div>
    </SectionCard>
  );
}

/* ---------------- کارت امنیت و حریم خصوصی ---------------- */

function PrivacySection() {
  return (
    <SectionCard title="امنیت و حریم خصوصی" icon={ShieldCheck}>
      <ul className="grid gap-2.5">
        {PRIVACY_POINTS.map((point) => (
          <li key={point} className="flex items-start gap-2 text-sm leading-relaxed">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
            <span>{point}</span>
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}

/* ---------------- کارت مجوزها و کتابخانه‌های متن‌باز ---------------- */

function LicensesSection() {
  return (
    <SectionCard title="مجوزها و کتابخانه‌های متن‌باز" icon={ScrollText}>
      <div className="overflow-hidden rounded-xl border">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-muted/60 text-muted-foreground">
              <th className="px-3 py-2 text-right font-bold">کتابخانه</th>
              <th className="w-24 px-3 py-2 text-left font-bold">مجوز</th>
            </tr>
          </thead>
          <tbody>
            {LIBS.map((lib) => (
              <tr key={lib.name} className="border-t">
                <td className="px-3 py-2">
                  <span dir="ltr" className="font-mono font-bold">
                    {lib.name}
                  </span>
                </td>
                <td className="px-3 py-2 text-left">
                  <span dir="ltr" className="font-mono text-muted-foreground">
                    MIT
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
        از تلاش توسعه‌دهندگان متن‌باز سپاسگزاریم
      </p>
    </SectionCard>
  );
}

/* ---------------- صفحه درباره‌ما ---------------- */

export function AboutScreen() {
  const profile = useStore((s) => s.profile);
  const [platform, setPlatform] = useState("مرورگر");

  useEffect(() => {
    if (typeof window !== "undefined" && window.foroshyar?.desktop) {
      setPlatform("ویندوز (اپلیکیشن دسکتاپ)");
    }
  }, []);

  return (
    <div>
      <PageHeader
        title="درباره‌ما"
        subtitle="شناسنامه برنامه، توسعه‌دهنده و مجوزها"
        icon={Info}
      />
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
        <HeroSection logo={profile.logo} platform={platform} />
        <DeveloperSection />
        <PrivacySection />
        <LicensesSection />
        <p className="pb-2 text-center text-[11px] text-muted-foreground">
          ارتباط با توسعه‌دهنده:{" "}
          <span dir="ltr" className="font-mono">
            {DEV_EMAIL}
          </span>
        </p>
      </div>
    </div>
  );
}
