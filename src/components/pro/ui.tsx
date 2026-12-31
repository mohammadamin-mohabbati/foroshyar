"use client";

/* فروش‌یار — اجزای مشترک رابط کاربری همه ماژول‌ها */

import { useMemo, useState } from "react";
import {
  Calendar as CalendarIcon,
  ChevronDown,
  Inbox,
  Search,
  X,
} from "lucide-react";
import { faNum, faDate } from "@/lib/persian";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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
import { FA_MONTHS, jalaliMonthLength, toJalali, jalaliToDate } from "@/lib/pro/jalali";
import { PAY_STATE_LABEL, type PaymentState } from "@/lib/pro/helpers";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/* ---------------- فرمت پول با جداکننده ---------------- */

function groupDigits(en: string): string {
  return en.replace(/\B(?=(\d{3})+(?!\d))/g, "٬");
}

const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
export function faGroup(n: number): string {
  if (!Number.isFinite(n) || n === 0) return "۰";
  return groupDigits(String(Math.round(n))).replace(/\d/g, (d) => FA_DIGITS[Number(d)]);
}

export function parseDigits(s: string): number {
  const en = s.replace(/[۰-۹]/g, (d) => String(FA_DIGITS.indexOf(d))).replace(/[^\d]/g, "");
  return en ? parseInt(en, 10) : 0;
}

/* ---------------- سربرگ صفحه ---------------- */

export function PageHeader({
  title,
  subtitle,
  icon: Icon,
  actions,
}: {
  title: string;
  subtitle?: string;
  icon?: LucideIcon;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        {Icon && (
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-tint">
            <Icon className="h-5.5 w-5.5 text-brand" />
          </span>
        )}
        <div>
          <h1 className="text-lg font-extrabold md:text-xl">{title}</h1>
          {subtitle && <p className="mt-0.5 text-xs text-muted-foreground md:text-[13px]">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/* ---------------- کارت بخش ---------------- */

export function SectionCard({
  title,
  icon: Icon,
  actions,
  children,
  className,
  contentClassName,
}: {
  title?: string;
  icon?: LucideIcon;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
}) {
  return (
    <div className={cn("rounded-2xl border bg-card", className)}>
      {title && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
          <h2 className="flex items-center gap-2 text-sm font-extrabold">
            {Icon && <Icon className="h-4 w-4 text-brand" />}
            {title}
          </h2>
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className={cn("p-4", contentClassName)}>{children}</div>
    </div>
  );
}

/* ---------------- کارت آماری ---------------- */

export type StatTone = "brand" | "success" | "warning" | "danger" | "neutral";

const TONE_BG: Record<StatTone, string> = {
  brand: "bg-tint text-brand",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger-text",
  neutral: "bg-muted text-muted-foreground",
};

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "brand",
  onClick,
}: {
  label: string;
  value: string;
  hint?: string;
  icon?: LucideIcon;
  tone?: StatTone;
  onClick?: () => void;
}) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-3 rounded-2xl border bg-card p-4 text-right",
        onClick && "transition-transform hover:border-primary/40 active:scale-[0.98]"
      )}
    >
      {Icon && (
        <span className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-xl", TONE_BG[tone])}>
          <Icon className="h-5 w-5" />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block text-xs text-muted-foreground">{label}</span>
        <span className="mt-0.5 block truncate text-base font-extrabold tabular-nums md:text-lg">{value}</span>
        {hint && <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">{hint}</span>}
      </span>
    </Tag>
  );
}

/* ---------------- حالت خالی ---------------- */

export function EmptyState({
  icon: Icon = Inbox,
  title,
  desc,
  action,
}: {
  icon?: LucideIcon;
  title: string;
  desc?: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-dashed bg-card p-8 text-center">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-muted">
        <Icon className="h-6 w-6 text-muted-foreground/70" />
      </span>
      <p className="mt-3 text-sm font-bold">{title}</p>
      {desc && <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{desc}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

/* ---------------- جستجو ---------------- */

export function SearchInput({
  value,
  onChange,
  placeholder = "جستجو...",
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className={cn("relative", className)}>
      <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-10 bg-background ps-9 pe-8"
      />
      {value && (
        <button
          onClick={() => onChange("")}
          aria-label="پاک‌کردن جستجو"
          className="absolute end-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted-foreground hover:bg-muted"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

/* ---------------- چیپ فیلتر ---------------- */

export function Chip({
  active,
  onClick,
  children,
  count,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
  count?: number;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors",
        active
          ? "border-transparent bg-primary text-primary-foreground"
          : "bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground"
      )}
    >
      {children}
      {typeof count === "number" && (
        <span
          className={cn(
            "rounded-full px-1.5 py-px text-[10px]",
            active ? "bg-white/20" : "bg-muted"
          )}
        >
          {faNum(count)}
        </span>
      )}
    </button>
  );
}

/* ---------------- ورودی مبلغ ---------------- */

export function MoneyInput({
  value,
  onChange,
  placeholder = "۰",
  disabled,
  className,
  id,
}: {
  value: number;
  onChange: (n: number) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  id?: string;
}) {
  return (
    <Input
      id={id}
      inputMode="numeric"
      dir="ltr"
      disabled={disabled}
      value={value > 0 ? faGroup(value) : ""}
      placeholder={placeholder}
      onChange={(e) => onChange(parseDigits(e.target.value))}
      className={cn("h-10 text-left tabular-nums", className)}
    />
  );
}

/* ---------------- ورودی تعداد ---------------- */

export function QtyInput({
  value,
  onChange,
  disabled,
  className,
  min = 0,
}: {
  value: number;
  onChange: (n: number) => void;
  disabled?: boolean;
  className?: string;
  min?: number;
}) {
  return (
    <Input
      inputMode="numeric"
      dir="ltr"
      disabled={disabled}
      value={value > 0 ? faNum(value) : ""}
      placeholder="۱"
      onChange={(e) => onChange(Math.max(min, parseDigits(e.target.value)))}
      className={cn("h-10 text-center tabular-nums", className)}
    />
  );
}

/* ---------------- انتخابگر تاریخ شمسی ---------------- */

export function JalaliDatePicker({
  value,
  onChange,
  clearable = false,
  placeholder = "انتخاب تاریخ",
  className,
}: {
  value: number | null;
  onChange: (v: number | null) => void;
  clearable?: boolean;
  placeholder?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const base = value !== null ? toJalali(new Date(value)) : toJalali(new Date());
  const [jy, setJy] = useState(base.jy);
  const [jm, setJm] = useState(base.jm);
  const [jd, setJd] = useState(base.jd);

  const years = useMemo(() => {
    const list: number[] = [];
    for (let y = 1390; y <= 1420; y++) list.push(y);
    return list;
  }, []);

  const maxDay = jalaliMonthLength(jy, jm);
  const day = Math.min(jd, maxDay);

  const commit = (y: number, m: number, d: number) => {
    onChange(jalaliToDate(y, m, d).getTime());
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={(o) => { setOpen(o); if (o && value !== null) { const j = toJalali(new Date(value)); setJy(j.jy); setJm(j.jm); setJd(j.jd); } }}>
      <PopoverTrigger asChild>
        <Button variant="outline" className={cn("h-10 justify-between gap-2 font-normal", className)}>
          <span className="flex items-center gap-2 truncate">
            <CalendarIcon className="h-4 w-4 text-muted-foreground" />
            {value !== null ? faDate(value) : <span className="text-muted-foreground">{placeholder}</span>}
          </span>
          <ChevronDown className="h-3.5 w-3.5 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72 p-3" align="start">
        <div className="grid grid-cols-3 gap-2">
          <Select value={String(jy)} onValueChange={(v) => setJy(Number(v))}>
            <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent className="max-h-56">
              {years.map((y) => (
                <SelectItem key={y} value={String(y)}>{faNum(y)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={String(jm)} onValueChange={(v) => setJm(Number(v))}>
            <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              {FA_MONTHS.map((m, i) => (
                <SelectItem key={i + 1} value={String(i + 1)}>{m}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={String(Math.min(jd, maxDay))} onValueChange={(v) => setJd(Number(v))}>
            <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent className="max-h-56">
              {Array.from({ length: maxDay }, (_, i) => i + 1).map((d) => (
                <SelectItem key={d} value={String(d)}>{faNum(d)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="mt-3 flex items-center justify-between gap-2">
          <Button
            size="sm"
            className="h-8 flex-1 text-xs"
            onClick={() => commit(jy, jm, Math.min(jd, maxDay))}
          >
            تأیید
          </Button>
          <Button
            size="sm"
            variant="secondary"
            className="h-8 flex-1 text-xs"
            onClick={() => {
              const now = new Date();
              onChange(now.setHours(0, 0, 0, 0));
              setOpen(false);
            }}
          >
            امروز
          </Button>
          {clearable && value !== null && (
            <Button
              size="sm"
              variant="ghost"
              className="h-8 flex-1 text-xs text-danger-text hover:text-danger-text"
              onClick={() => { onChange(null); setOpen(false); }}
            >
              پاک‌کردن
            </Button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

/* ---------------- نشان وضعیت پرداخت ---------------- */

const PAY_TONE: Record<PaymentState, string> = {
  paid: "bg-success-soft text-success",
  partial: "bg-warning-soft text-warning",
  pending: "bg-danger-soft text-danger-text",
  quotation: "bg-muted text-muted-foreground",
};

export function StatusBadge({ state }: { state: PaymentState }) {
  return (
    <Badge className={cn("border-transparent font-bold", PAY_TONE[state])} variant="secondary">
      {PAY_STATE_LABEL[state]}
    </Badge>
  );
}

/* ---------------- نشان نوع کالا ---------------- */

export function TypeBadge({ type }: { type: "goods" | "service" }) {
  return (
    <Badge variant="secondary" className="border-transparent bg-tint font-bold text-brand">
      {type === "goods" ? "کالا" : "خدمات"}
    </Badge>
  );
}

/* ---------------- نمودار میله‌ای ساده ---------------- */

export function MiniBars({
  data,
  height = 120,
  formatValue,
}: {
  data: { label: string; value: number }[];
  height?: number;
  formatValue?: (v: number) => string;
}) {
  const max = Math.max(...data.map((d) => d.value), 0);
  return (
    <div className="flex items-end gap-1.5 md:gap-2" style={{ height }}>
      {data.map((d) => {
        const h = max > 0 ? Math.max(3, Math.round((d.value / max) * (height - 26))) : 3;
        return (
          <div key={d.label} className="flex h-full min-w-0 flex-1 flex-col items-center gap-1">
            <div className="flex w-full flex-1 items-end justify-center">
              <span
                className="w-full max-w-9 rounded-t-md bg-gradient-to-t from-deep to-[var(--brand)] transition-all"
                style={{ height: h }}
                title={formatValue ? `${d.label}: ${formatValue(d.value)}` : undefined}
              />
            </div>
            <span className="truncate text-[9px] font-bold text-muted-foreground">{d.label}</span>
          </div>
        );
      })}
    </div>
  );
}

/* ---------------- خط روند ساده ---------------- */

export function Sparkline({
  data,
  height = 64,
}: {
  data: { value: number }[];
  height?: number;
}) {
  const w = 300;
  const max = Math.max(...data.map((d) => d.value), 1);
  const pts = data.map((d, i) => {
    const x = (i / Math.max(1, data.length - 1)) * w;
    const y = height - 6 - (d.value / max) * (height - 12);
    return `${x},${y}`;
  });
  return (
    <svg viewBox={`0 0 ${w} ${height}`} className="w-full" style={{ height }} preserveAspectRatio="none" aria-hidden>
      <polyline
        points={pts.join(" ")}
        fill="none"
        stroke="var(--brand)"
        strokeWidth="2.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <polyline
        points={`${w},${height} ${pts.join(" ")} 0,${height}`}
        fill="var(--tint)"
        stroke="none"
        opacity="0.7"
      />
    </svg>
  );
}

/* ---------------- چاپ — دقیقاً مطابق پیش‌نمایش ---------------- */

export { PrintMount } from "@/components/print-mount";

/* ---------------- دیالوگ تأیید ---------------- */

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  message,
  confirmLabel = "حذف",
  danger = true,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{message}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>انصراف</AlertDialogCancel>
          <AlertDialogAction
            className={danger ? "bg-destructive text-white hover:bg-destructive/90" : ""}
            onClick={() => {
              onConfirm();
              onOpenChange(false);
            }}
          >
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
