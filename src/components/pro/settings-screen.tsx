"use client";

/* فروش‌یار — ماژول تنظیمات
   پروفایل، تصاویر برگه‌ها، اطلاعات پرداخت، فاکتور و باشگاه، ظاهر،
   پشتیبان‌گیری و بازیابی، خروجی اکسل، داده‌ها و درباره — کاملاً کلاینت-محلی */

import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, Dispatch, SetStateAction } from "react";
import {
  CloudUpload,
  CreditCard,
  Database,
  Download,
  FileSpreadsheet,
  ImageUp,
  Moon,
  Palette,
  Puzzle,
  Receipt,
  FolderOpen,
  Settings,
  Smartphone,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useStore, type ProData } from "@/lib/pro/store";
import { MODULES, THEMES, defaultModules, moduleEnabled, type Currency, type ModuleId, type Profile } from "@/lib/pro/types";
import { downloadProBackup, downloadProDataBackup, readBackupFile } from "@/lib/pro/backup";
import { currentProData } from "@/lib/pro/user-accounts";
import { exportProExcel } from "@/lib/pro/excel";
import { faNum, faDateLong, faTime, toFa } from "@/lib/persian";
import { digitsOnly, formatCardNumber } from "@/lib/format";
import { fileToDataUrl } from "@/lib/image";
import { PageHeader, SectionCard, ConfirmDialog, QtyInput, MoneyInput } from "@/components/pro/ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

/* فیلد محلی که با تغییر فیلد متناظر در استور همگام می‌شود */
function useSyncField<T>(value: T): [T, Dispatch<SetStateAction<T>>] {
  const [v, setV] = useState<T>(value);
  useEffect(() => {
    setV(value);
  }, [value]);
  return [v, setV];
}

/* گردش‌های انبار داخل فایل پشتیبان — خوانش امن در همه حالت‌ها */
function countMovements(d: ProData): number {
  const mv = (d as { stockMovements?: unknown[] }).stockMovements;
  return Array.isArray(mv) ? mv.length : 0;
}

type PendingRestore = { kind: "pro" | "mobile"; data: ProData; summary: string };

/* ---------------- صفحه تنظیمات ---------------- */

export function SettingsScreen() {
  return (
    <div>
      <PageHeader
        title="تنظیمات"
        subtitle="شخصی‌سازی برنامه، ظاهر، پشتیبان‌گیری و مدیریت داده‌ها"
        icon={Settings}
      />
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
        <ProfileSection />
        <ImagesSection />
        <PayInfoSection />
        <InvoiceSection />
        <ModulesSection />
        <AppearanceSection />
        <BackupSection />
        <ExcelSection />
        <DataSection />
      </div>
    </div>
  );
}

/* ---------------- ۱) پروفایل کاربر ---------------- */

function ProfileSection() {
  const profile = useStore((s) => s.profile);
  const updateProfile = useStore((s) => s.updateProfile);
  const avatarRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const [name, setName] = useSyncField(profile.name);
  const [businessName, setBusinessName] = useSyncField(profile.businessName);
  const [phone, setPhone] = useSyncField(profile.businessPhone);
  const [address, setAddress] = useSyncField(profile.businessAddress);

  const pickAvatar = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setBusy(true);
    try {
      const url = await fileToDataUrl(f, 400);
      updateProfile({ avatar: url });
      toast.success("تصویر پروفایل ذخیره شد");
    } catch {
      toast.error("انتخاب تصویر ممکن نشد");
    } finally {
      setBusy(false);
    }
  };

  const save = () => {
    const digits = digitsOnly(phone);
    if (digits && digits.length !== 11) {
      toast.error("شماره تماس باید دقیقاً ۱۱ رقم باشد");
      return;
    }
    updateProfile({
      name: name.trim(),
      businessName: businessName.trim(),
      businessPhone: digits,
      businessAddress: address.trim(),
    });
    toast.success("ذخیره شد");
  };

  return (
    <SectionCard title="پروفایل کاربر" icon={UserRound}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-4">
          {profile.avatar ? (
            <img src={profile.avatar} alt="تصویر کاربر" className="h-16 w-16 rounded-full border object-cover" />
          ) : (
            <span
              aria-hidden
              className="flex h-16 w-16 items-center justify-center rounded-full bg-muted text-muted-foreground"
            >
              <UserRound className="h-7 w-7" />
            </span>
          )}
          <input ref={avatarRef} type="file" accept="image/*" className="hidden" onChange={pickAvatar} />
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => avatarRef.current?.click()}>
              <CloudUpload className="h-4 w-4" />
              {busy ? "در حال پردازش..." : "انتخاب تصویر"}
            </Button>
            {profile.avatar && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-danger-text hover:bg-danger-soft hover:text-danger-text"
                onClick={() => {
                  updateProfile({ avatar: "" });
                  toast.success("تصویر پروفایل حذف شد");
                }}
              >
                <Trash2 className="h-4 w-4" />
                حذف
              </Button>
            )}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="pf-name">نام شما</Label>
            <Input id="pf-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="نام و نام خانوادگی" />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="pf-biz">نام کسب‌وکار</Label>
            <Input
              id="pf-biz"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="مثلاً فروشگاه نمونه"
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="pf-phone">شماره تماس</Label>
            <Input
              id="pf-phone"
              dir="ltr"
              inputMode="numeric"
              value={phone}
              onChange={(e) => setPhone(digitsOnly(e.target.value).slice(0, 11))}
              placeholder="09121234567"
              className="text-left tabular-nums"
            />
          </div>
          <div className="grid gap-1.5 sm:col-span-2">
            <Label htmlFor="pf-addr">آدرس کسب‌وکار</Label>
            <Textarea
              id="pf-addr"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              rows={2}
              placeholder="نشانی کامل برای درج در برگه‌ها"
            />
          </div>
        </div>
        <div className="flex justify-end">
          <Button onClick={save}>ذخیره</Button>
        </div>
      </div>
    </SectionCard>
  );
}

/* ---------------- ۲) تصاویر برگه‌ها ---------------- */

function ImageSlot({
  label,
  hint,
  value,
  max,
  onPick,
  onRemove,
}: {
  label: string;
  hint: string;
  value: string;
  max: number;
  onPick: (f: File) => Promise<void>;
  onRemove: () => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const handle = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setBusy(true);
    try {
      await onPick(f);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border p-3">
      <span className="flex h-16 w-28 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted">
        {value ? (
          <img src={value} alt={label} className="h-full w-full object-contain" />
        ) : (
          <ImageUp className="h-6 w-6 text-muted-foreground/60" />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold">{label}</p>
        <p className="text-[11px] text-muted-foreground">{hint}</p>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <input ref={ref} type="file" accept="image/*" className="hidden" onChange={handle} />
        <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => ref.current?.click()}>
          <CloudUpload className="h-4 w-4" />
          {busy ? "در حال پردازش..." : "انتخاب"}
        </Button>
        {value && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-danger-text hover:bg-danger-soft hover:text-danger-text"
            onClick={onRemove}
            aria-label={`حذف ${label}`}
          >
            <Trash2 className="h-4 w-4" />
            حذف
          </Button>
        )}
      </div>
    </div>
  );
}

function ImagesSection() {
  const logo = useStore((s) => s.profile.logo);
  const stamp = useStore((s) => s.profile.stamp);
  const signature = useStore((s) => s.profile.signature);
  const updateProfile = useStore((s) => s.updateProfile);

  const pick = (field: "logo" | "stamp" | "signature", max: number) => async (f: File) => {
    try {
      const url = await fileToDataUrl(f, max);
      updateProfile({ [field]: url });
      toast.success("تصویر ذخیره شد");
    } catch {
      toast.error("انتخاب تصویر ممکن نشد");
    }
  };

  return (
    <SectionCard title="تصاویر برگه‌ها" icon={ImageUp}>
      <p className="mb-3 text-xs leading-relaxed text-muted-foreground">
        این تصاویر در سربرگ و پایین فاکتورها و برگه‌های چاپی درج می‌شوند.
      </p>
      <div className="flex flex-col gap-3">
        <ImageSlot
          label="لوگو"
          hint="تصویر لوگوی کسب‌وکار — بالای برگه‌ها"
          value={logo}
          max={480}
          onPick={pick("logo", 480)}
          onRemove={() => {
            updateProfile({ logo: "" });
            toast.success("لوگو حذف شد");
          }}
        />
        <ImageSlot
          label="مهر"
          hint="مهر کسب‌وکار — پایین برگه‌ها"
          value={stamp}
          max={560}
          onPick={pick("stamp", 560)}
          onRemove={() => {
            updateProfile({ stamp: "" });
            toast.success("مهر حذف شد");
          }}
        />
        <ImageSlot
          label="امضا"
          hint="امضای مجاز — پایین برگه‌ها کنار مهر"
          value={signature}
          max={560}
          onPick={pick("signature", 560)}
          onRemove={() => {
            updateProfile({ signature: "" });
            toast.success("امضا حذف شد");
          }}
        />
      </div>
    </SectionCard>
  );
}

/* ---------------- ۳) اطلاعات پرداخت برگه ---------------- */

function PayInfoSection() {
  const profile = useStore((s) => s.profile);
  const updateProfile = useStore((s) => s.updateProfile);

  const [card, setCard] = useSyncField(profile.cardNumber);
  const [nationalId, setNationalId] = useSyncField(profile.nationalId);
  const [sheba, setSheba] = useSyncField(profile.sheba);
  const [accountNumber, setAccountNumber] = useSyncField(profile.accountNumber);
  const [bankName, setBankName] = useSyncField(profile.bankName);
  const [accountHolder, setAccountHolder] = useSyncField(profile.accountHolder);

  const save = () => {
    const nid = digitsOnly(nationalId);
    const sh = digitsOnly(sheba);
    if (nid && nid.length !== 10) {
      toast.error("کد ملی باید دقیقاً ۱۰ رقم باشد");
      return;
    }
    if (sh && sh.length !== 24) {
      toast.error("شماره شبا باید دقیقاً ۲۴ رقم باشد (بدون IR)");
      return;
    }
    updateProfile({
      cardNumber: digitsOnly(card).slice(0, 16),
      nationalId: nid,
      sheba: sh,
      accountNumber: digitsOnly(accountNumber),
      bankName: bankName.trim(),
      accountHolder: accountHolder.trim(),
    });
    toast.success("ذخیره شد");
  };

  return (
    <SectionCard title="اطلاعات پرداخت برگه" icon={CreditCard}>
      <p className="mb-3 text-xs leading-relaxed text-muted-foreground">
        این اطلاعات در بخش کارت به کارت فاکتورهای فروش درج می‌شود.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label htmlFor="pay-card">شماره کارت</Label>
          <Input
            id="pay-card"
            dir="ltr"
            inputMode="numeric"
            value={formatCardNumber(card)}
            onChange={(e) => setCard(digitsOnly(e.target.value).slice(0, 16))}
            placeholder="0000 0000 0000 0000"
            className="text-left tabular-nums"
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="pay-nid">کد ملی</Label>
          <Input
            id="pay-nid"
            dir="ltr"
            inputMode="numeric"
            value={nationalId}
            onChange={(e) => setNationalId(digitsOnly(e.target.value).slice(0, 10))}
            className="text-left tabular-nums"
          />
        </div>
        <div className="grid gap-1.5 sm:col-span-2">
          <Label htmlFor="pay-sheba">شماره شبا</Label>
          <div
            dir="ltr"
            className="flex h-10 items-center gap-2 rounded-md border border-input bg-transparent px-3 focus-within:border-ring"
          >
            <span className="select-none text-xs font-bold text-muted-foreground">IR</span>
            <Input
              id="pay-sheba"
              inputMode="numeric"
              value={sheba}
              onChange={(e) => setSheba(digitsOnly(e.target.value).slice(0, 24))}
              className="h-8 border-0 bg-transparent p-0 text-left tabular-nums shadow-none focus-visible:ring-0"
            />
          </div>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="pay-acc">شماره حساب</Label>
          <Input
            id="pay-acc"
            dir="ltr"
            inputMode="numeric"
            value={accountNumber}
            onChange={(e) => setAccountNumber(digitsOnly(e.target.value))}
            className="text-left tabular-nums"
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="pay-bank">نام بانک</Label>
          <Input id="pay-bank" value={bankName} onChange={(e) => setBankName(e.target.value)} />
        </div>
        <div className="grid gap-1.5 sm:col-span-2">
          <Label htmlFor="pay-holder">صاحب حساب</Label>
          <Input id="pay-holder" value={accountHolder} onChange={(e) => setAccountHolder(e.target.value)} />
        </div>
      </div>
      <div className="mt-4 flex justify-end">
        <Button onClick={save}>ذخیره</Button>
      </div>
    </SectionCard>
  );
}

/* ---------------- ۴) فاکتور و باشگاه ---------------- */

function InvoiceSection() {
  const profile = useStore((s) => s.profile);
  const updateProfile = useStore((s) => s.updateProfile);

  const [currency, setCurrency] = useSyncField<Currency>(profile.currency);
  const [taxEnabled, setTaxEnabled] = useSyncField(profile.taxEnabled);
  const [taxRate, setTaxRate] = useSyncField(profile.taxRate);
  const [invoiceStart, setInvoiceStart] = useSyncField(profile.invoiceStart);
  const [purchaseStart, setPurchaseStart] = useSyncField(profile.purchaseStart);
  const [loyaltyPer, setLoyaltyPer] = useSyncField(profile.loyaltyPer);
  const [loyaltyPointValue, setLoyaltyPointValue] = useSyncField(profile.loyaltyPointValue);
  const [footerThanks, setFooterThanks] = useSyncField(profile.footerThanks);
  const [footerNote, setFooterNote] = useSyncField(profile.footerNote);

  const save = () => {
    updateProfile({
      currency,
      taxEnabled,
      taxRate: Math.min(100, Math.max(0, Math.round(taxRate))),
      invoiceStart: Math.max(1, Math.round(invoiceStart) || 1),
      purchaseStart: Math.max(1, Math.round(purchaseStart) || 1),
      loyaltyPer: Math.max(0, Math.round(loyaltyPer)),
      loyaltyPointValue: Math.max(1, Math.round(loyaltyPointValue)),
      footerThanks: footerThanks.trim(),
      footerNote: footerNote.trim(),
    });
    toast.success("ذخیره شد");
  };

  return (
    <SectionCard title="فاکتور و باشگاه" icon={Receipt}>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label>واحد پول</Label>
          <Select value={currency} onValueChange={(v) => setCurrency(v === "rial" ? "rial" : "toman")}>
            <SelectTrigger className="h-10" aria-label="واحد پول">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="toman">تومان</SelectItem>
              <SelectItem value="rial">ریال</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="set-tax">نرخ مالیات (٪)</Label>
          <Input
            id="set-tax"
            dir="ltr"
            inputMode="numeric"
            disabled={!taxEnabled}
            value={taxRate > 0 ? faNum(taxRate) : ""}
            onChange={(e) => setTaxRate(Math.min(100, Math.max(0, Number(digitsOnly(e.target.value)) || 0)))}
            placeholder="10"
            className="text-left tabular-nums"
          />
        </div>
        <div className="flex items-center justify-between gap-3 rounded-xl border p-3 sm:col-span-2">
          <div className="flex flex-col gap-0.5">
            <span className="text-sm font-bold">مالیات بر ارزش افزوده</span>
            <span className="text-[11px] text-muted-foreground">محاسبه خودکار مالیات در فاکتورهای فروش و خرید</span>
          </div>
          <Switch checked={taxEnabled} onCheckedChange={(v) => setTaxEnabled(v)} aria-label="فعال‌سازی مالیات" />
        </div>
        <div className="grid gap-1.5">
          <span className="text-sm font-medium">شماره شروع فاکتور فروش</span>
          <QtyInput value={invoiceStart} onChange={setInvoiceStart} min={1} className="w-full" />
        </div>
        <div className="grid gap-1.5">
          <span className="text-sm font-medium">شماره شروع خرید</span>
          <QtyInput value={purchaseStart} onChange={setPurchaseStart} min={1} className="w-full" />
        </div>
        <div className="grid gap-1.5 sm:col-span-2">
          <span className="text-sm font-medium">امتیاز باشگاه مشتریان</span>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-muted-foreground">هر</span>
            <MoneyInput id="set-loyalty" value={loyaltyPer} onChange={setLoyaltyPer} className="w-44" />
            <span className="text-sm text-muted-foreground">تومان خرید = ۱ امتیاز باشگاه</span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <span className="text-sm text-muted-foreground">ارزش تخفیف هر امتیاز هنگام مصرف:</span>
            <MoneyInput id="set-point-value" value={loyaltyPointValue} onChange={setLoyaltyPointValue} className="w-44" />
            <span className="text-sm text-muted-foreground">تومان</span>
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground">
            در فاکتور فروش می‌توانید تا سقف موجود، امتیاز مشتری را به تخفیف تبدیل کنید؛ تخفیف امتیازی پیش از محاسبه مالیات اعمال می‌شود.
          </p>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="set-thanks">متن تشکر پای فاکتور</Label>
          <Input id="set-thanks" value={footerThanks} onChange={(e) => setFooterThanks(e.target.value)} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="set-note">متن دلخواه پای فاکتور</Label>
          <Input
            id="set-note"
            value={footerNote}
            onChange={(e) => setFooterNote(e.target.value)}
            placeholder="مثلاً کالای فروخته‌شده بدون ضمانت مرجوعی است"
          />
        </div>
      </div>
      <div className="mt-4 flex justify-end">
        <Button onClick={save}>ذخیره</Button>
      </div>
    </SectionCard>
  );
}

/* ---------------- ۴.۵) مدیریت ماژول‌ها ---------------- */

function ModulesSection() {
  const modules = useStore((s) => s.profile.modules);
  const setModuleEnabled = useStore((s) => s.setModuleEnabled);
  const logActivity = useStore((s) => s.logActivity);

  const toggle = (id: ModuleId, enabled: boolean, label: string) => {
    if (!enabled) {
      /* وابستگی‌ها — ماژول‌هایی که به این ماژول وابسته‌اند */
      const dependents = MODULES.filter((m) => m.deps.includes(id) && moduleEnabled(modules, m.id));
      if (dependents.length > 0) {
        toast.warning(
          `ماژول‌های وابسته غیرفعال می‌شوند: ${dependents.map((d) => d.label).join("، ")}`,
          { duration: 6000 }
        );
      }
      const info = MODULES.find((m) => m.id === id);
      if (info?.deps.length) {
        const offDeps = info.deps.filter((d) => !moduleEnabled(modules, d));
        if (offDeps.length > 0) {
          toast.error("ابتدا ماژول‌های وابسته این ماژول را فعال کنید");
          return;
        }
      }
    }
    setModuleEnabled(id, enabled);
    logActivity(enabled ? "فعال‌سازی ماژول" : "غیرفعال‌سازی ماژول", label);
    toast.success(enabled ? `ماژول «${label}» فعال شد` : `ماژول «${label}» غیرفعال شد — اطلاعات آن حفظ می‌شود`);
  };

  return (
    <SectionCard title="مدیریت ماژول‌ها" icon={Puzzle}>
      <p className="text-[11px] leading-relaxed text-muted-foreground">
        امکانات برنامه به ماژول‌های مستقل تقسیم شده‌اند؛ غیرفعال‌کردن ماژول اطلاعات آن را حذف نمی‌کند و با فعال‌سازی مجدد همه داده‌ها برمی‌گردد. ماژول‌های پایه همیشه فعال هستند.
      </p>
      <div className="mt-3 grid gap-2">
        {MODULES.map((m) => {
          const on = moduleEnabled(modules, m.id);
          return (
            <div
              key={m.id}
              className={cn(
                "flex items-center justify-between gap-3 rounded-xl border p-3 transition-colors",
                on ? "bg-card" : "bg-muted/40"
              )}
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold">{m.label}</span>
                  <Badge variant="secondary" className="border-transparent bg-tint text-[10px] text-brand">
                    نسخه {toFa(m.version)}
                  </Badge>
                  {m.core && (
                    <Badge variant="secondary" className="border-transparent bg-tint text-[10px] text-brand">
                      پایه
                    </Badge>
                  )}
                  {!on && (
                    <Badge variant="secondary" className="border-transparent bg-muted text-[10px] text-muted-foreground">
                      غیرفعال
                    </Badge>
                  )}
                </div>
                <p className="mt-0.5 truncate text-[11px] text-muted-foreground" title={m.desc}>{m.desc}</p>
                {m.deps.length > 0 && (
                  <p className="mt-0.5 text-[10px] text-muted-foreground">
                    وابسته به: {m.deps.map((d) => MODULES.find((x) => x.id === d)?.label ?? d).join("، ")}
                  </p>
                )}
              </div>
              <Switch
                checked={on}
                disabled={Boolean(m.core)}
                aria-label={`فعال/غیرفعال ماژول ${m.label}`}
                onCheckedChange={(v) => toggle(m.id, v, m.label)}
              />
            </div>
          );
        })}
      </div>
    </SectionCard>
  );
}

/* ---------------- ۵) ظاهر ---------------- */

function AppearanceSection() {
  const theme = useStore((s) => s.profile.theme);
  const dark = useStore((s) => s.profile.dark);
  const setTheme = useStore((s) => s.setTheme);
  const setDark = useStore((s) => s.setDark);
  const calendar = useStore((s) => s.profile.calendar);
  const updateProfile = useStore((s) => s.updateProfile);

  return (
    <SectionCard title="ظاهر و زبان" icon={Palette}>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label className="text-xs">زبان و چیدمان رابط کاربری</Label>
          <div className="flex h-10 items-center rounded-md border bg-muted/40 px-3 text-sm font-bold">
            فارسی — راست‌به‌چپ
          </div>
          <p className="text-[11px] text-muted-foreground">
            کل فروش‌یار همیشه راست‌به‌چپ و از سمت راست چیده می‌شود.
          </p>
        </div>
        <div className="grid gap-1.5">
          <Label className="text-xs">تقویم نمایش تاریخ‌ها</Label>
          <Select
            value={calendar}
            onValueChange={(v) => {
              updateProfile({ calendar: v === "gregorian" ? "gregorian" : "persian" });
            }}
          >
            <SelectTrigger className="h-10" aria-label="تقویم نمایش">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="persian">شمسی (جلالی)</SelectItem>
              <SelectItem value="gregorian">میلادی (گرگوری)</SelectItem>
            </SelectContent>
          </Select>
          <p className="text-[11px] text-muted-foreground">
            روی همه تاریخ‌های برنامه اعمال می‌شود.
          </p>
        </div>
      </div>
      <div className="mt-4 border-t pt-4">
        <div className="flex flex-col gap-4">
        <div>
          <p className="mb-2 text-sm font-bold">تم رنگی</p>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
            {THEMES.map((t) => {
              const active = theme === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTheme(t.id)}
                  aria-label={`تم ${t.label}`}
                  aria-pressed={active}
                  className={cn(
                    "flex flex-col items-center gap-2 rounded-2xl border p-3 transition-all hover:border-primary/40",
                    active && "border-transparent ring-2 ring-primary"
                  )}
                >
                  <span className="h-8 w-8 rounded-full shadow-inner" style={{ backgroundColor: t.color }} />
                  <span className={cn("text-xs font-bold", active ? "text-brand" : "text-muted-foreground")}>
                    {t.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
        <Separator />
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {dark ? <Moon className="h-4 w-4 text-brand" /> : <Sun className="h-4 w-4 text-brand" />}
            <div className="flex flex-col gap-0.5">
              <span className="text-sm font-bold">حالت تاریک</span>
              <span className="text-[11px] text-muted-foreground">نمایش تیره محیط برنامه برای شب</span>
            </div>
          </div>
          <Switch checked={dark} onCheckedChange={(v) => setDark(v)} aria-label="حالت تاریک" />
        </div>
        </div>
      </div>
    </SectionCard>
  );
}

/* ---------------- ۶) پشتیبان‌گیری و بازیابی ---------------- */

function BackupSection() {
  const lastBackupAt = useStore((s) => s.profile.lastBackupAt);
  const restoreAll = useStore((s) => s.restoreAll);
  const autoBackupMode = useStore((s) => s.profile.autoBackupMode);
  const autoBackupMinutes = useStore((s) => s.profile.autoBackupMinutes);
  const autoBackupDir = useStore((s) => s.profile.autoBackupDir);
  const lastAutoBackupAt = useStore((s) => s.profile.lastAutoBackupAt);
  const updateProfile = useStore((s) => s.updateProfile);
  const isDesktop = typeof window !== "undefined" && !!window.foroshyar?.desktop;
  const [choosingDir, setChoosingDir] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<PendingRestore | null>(null);
  const [confirmRestore, setConfirmRestore] = useState(false);

  /* ترکیب mode+minutes به یک مقدار سلکت برای نمایش */
  const modeValue =
    autoBackupMode === "minutes" ? `m${autoBackupMinutes}` : autoBackupMode;

  const applyModeValue = (v: string) => {
    if (v === "off") {
      updateProfile({ autoBackupMode: "off" });
      return;
    }
    if (v.startsWith("m")) {
      updateProfile({ autoBackupMode: "minutes", autoBackupMinutes: parseInt(v.slice(1), 10) || 30 });
      return;
    }
    updateProfile({ autoBackupMode: v as Profile["autoBackupMode"] });
  };

  const pickBackupDir = async () => {
    const bridge = window.foroshyar;
    if (!bridge?.chooseBackupDir) return;
    setChoosingDir(true);
    try {
      const dir = await bridge.chooseBackupDir();
      if (dir) updateProfile({ autoBackupDir: dir });
    } finally {
      setChoosingDir(false);
    }
  };

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    try {
      const res = await readBackupFile(f);
      if (res.kind === "error") {
        toast.error(res.message);
        return;
      }
      setPending({ kind: res.kind, data: res.data, summary: res.kind === "mobile" ? res.summary : "" });
    } catch {
      toast.error("خواندن فایل ممکن نشد");
    }
  };

  const doRestore = () => {
    if (!pending) return;
    /* حفظ وضعیت فعلی: قبل از جایگزینی، یک پشتیبان اضطراری از همین حساب دانلود می‌شود
       تا اگر بازیابی ناقص بود یا پشیمان شد، داده‌ها قابل بازیابی باشند */
    try {
      downloadProDataBackup(currentProData(), "PreRestore");
    } catch {
      /* اگر پشتیبان اضطراری دانلود نشد، بازیابی را متوقف نکن — کاربر قبلاً تایید کرده است */
    }
    restoreAll(pending.data);
    toast.success(pending.kind === "mobile" ? pending.summary : "بازیابی انجام شد");
    setPending(null);
    setConfirmRestore(false);
  };

  const counts =
    pending && pending.kind === "pro"
      ? [
          { label: "کالا", n: pending.data.products.length },
          { label: "مشتری", n: pending.data.customers.length },
          { label: "تأمین‌کننده", n: pending.data.suppliers.length },
          { label: "فاکتور فروش", n: pending.data.invoices.filter((i) => i.type === "sale").length },
          { label: "خرید", n: pending.data.purchases.length },
          { label: "مرجوعی", n: pending.data.returns.length },
          { label: "گردش انبار", n: countMovements(pending.data) },
          { label: "تراکنش", n: pending.data.transactions.length },
        ]
      : [];

  return (
    <SectionCard title="پشتیبان‌گیری و بازیابی" icon={Database}>
      <div className="flex flex-col gap-4">
        {/* پشتیبان‌گیری خودکار */}
        <div className="rounded-xl border p-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-bold">پشتیبان‌گیری خودکار</p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
                برنامه به‌صورت خودکار در بازه انتخاب‌شده یک نسخه پشتیبان کامل می‌سازد؛ در ویندوز در پوشه
                دلخواه شما ذخیره می‌شود و در مرورگر به‌صورت خودکار دانلود می‌شود.
              </p>
            </div>
            <Select value={modeValue} onValueChange={applyModeValue}>
              <SelectTrigger className="h-9 w-44" aria-label="بازه پشتیبان‌گیری خودکار">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="off">خاموش</SelectItem>
                <SelectItem value="m15">هر ۱۵ دقیقه</SelectItem>
                <SelectItem value="m30">هر ۳۰ دقیقه</SelectItem>
                <SelectItem value="m60">هر ساعت (۶۰ دقیقه)</SelectItem>
                <SelectItem value="m120">هر ۲ ساعت</SelectItem>
                <SelectItem value="m360">هر ۶ ساعت</SelectItem>
                <SelectItem value="daily">روزی</SelectItem>
                <SelectItem value="weekly">هفتگی</SelectItem>
                <SelectItem value="monthly">ماهی</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {autoBackupMode !== "off" && (
            <div className="mt-3 space-y-2 border-t pt-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold">پوشه مقصد (هارد)</p>
                  <p
                    className="mt-0.5 max-w-md truncate font-mono text-[11px] text-muted-foreground"
                    dir="ltr"
                    title={autoBackupDir || undefined}
                  >
                    {autoBackupDir || (isDesktop ? "پوشه‌ای انتخاب نشده — به‌جای آن دانلود می‌شود" : "مرورگر: دانلود خودکار")}
                  </p>
                </div>
                {isDesktop && (
                  <Button variant="outline" size="sm" className="h-8 text-xs" disabled={choosingDir} onClick={pickBackupDir}>
                    <FolderOpen className="ml-1 h-3.5 w-3.5" />
                    {autoBackupDir ? "تغییر پوشه..." : "انتخاب پوشه..."}
                  </Button>
                )}
              </div>
              <p className="text-[11px] text-muted-foreground" aria-live="polite">
                {lastAutoBackupAt
                  ? `آخرین پشتیبان خودکار: ${faDateLong(lastAutoBackupAt)} ساعت ${faTime(lastAutoBackupAt)}`
                  : "هنوز پشتیبان خودکاری گرفته نشده است — به‌محض رسیدن بازه ساخته می‌شود."}
              </p>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                فایل‌ها با نام «ForoshYar-Pro-Backup-&lt;تاریخ&gt;.json» در پوشه انتخابی انباشته می‌شوند؛ فایل قدیمی‌تر را می‌توانید دستی پاک کنید.
              </p>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={() => downloadProBackup()}>
            <Download />
            دانلود نسخه پشتیبان
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={handleFile}
          />
          <Button variant="outline" onClick={() => fileRef.current?.click()}>
            <Upload />
            بازیابی از فایل
          </Button>
        </div>
        <p className="text-xs text-muted-foreground" aria-live="polite">
          {lastBackupAt
            ? `آخرین پشتیبان: ${faDateLong(lastBackupAt)} ساعت ${faTime(lastBackupAt)}`
            : "آخرین پشتیبان: —"}
        </p>

        {pending?.kind === "mobile" && (
          <Alert className="border-primary/30 bg-tint">
            <Smartphone className="h-4 w-4 text-brand" />
            <AlertTitle>فایل پشتیبان نسخه اندروید شناسایی شد</AlertTitle>
            <AlertDescription>
              <p className="leading-relaxed">{pending.summary}</p>
              <Button size="sm" className="mt-2" onClick={() => setConfirmRestore(true)}>
                ادامه و بازیابی
              </Button>
            </AlertDescription>
          </Alert>
        )}

        <p className="text-[11px] leading-relaxed text-muted-foreground">
          نسخه پشتیبان شامل همه داده‌هاست؛ فایل دانلودشده را برای انتقال به دستگاه دیگر در بخش «بازیابی از فایل» انتخاب کنید.
        </p>
      </div>

      <Dialog
        open={pending?.kind === "pro"}
        onOpenChange={(o) => {
          if (!o) setPending(null);
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>پیش‌نمایش نسخه پشتیبان</DialogTitle>
            <DialogDescription>محتوای فایل پشتیبان — با بازیابی، همه داده‌های فعلی جایگزین می‌شود</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {counts.map((c) => (
              <div key={c.label} className="rounded-xl bg-muted p-3 text-center">
                <p className="text-lg font-extrabold tabular-nums">{faNum(c.n)}</p>
                <p className="text-[11px] text-muted-foreground">{c.label}</p>
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPending(null)}>
              انصراف
            </Button>
            <Button variant="destructive" onClick={() => setConfirmRestore(true)}>
              بازیابی و جایگزینی
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmRestore && pending !== null}
        onOpenChange={setConfirmRestore}
        title="بازیابی نسخه پشتیبان"
        message={
          pending?.kind === "mobile"
            ? "جایگزینی کامل داده‌های فعلی با داده‌های مهاجرت‌شده از نسخه اندروید انجام شود؟ این عملیات قابل بازگشت نیست."
            : "جایگزینی کامل داده‌های فعلی با محتوای نسخه پشتیبان انتخاب‌شده انجام شود؟ این عملیات قابل بازگشت نیست."
        }
        confirmLabel="بازیابی"
        danger={false}
        onConfirm={doRestore}
      />
    </SectionCard>
  );
}

/* ---------------- ۷) خروجی اکسل حرفه‌ای ---------------- */

function ExcelSection() {
  const [busy, setBusy] = useState(false);

  const run = () => {
    setBusy(true);
    const id = toast.loading("در حال ساخت فایل اکسل...");
    exportProExcel()
      .then(() => toast.success("خروجی اکسل آماده و دانلود شد", { id }))
      .catch(() => toast.error("ساخت خروجی اکسل انجام نشد", { id }))
      .finally(() => setBusy(false));
  };

  return (
    <SectionCard title="خروجی اکسل حرفه‌ای" icon={FileSpreadsheet}>
      <div className="flex flex-col gap-3">
        <p className="text-xs leading-relaxed text-muted-foreground">
          خروجی چندشیتی با قالب‌بندی کامل شامل ۱۰ شیت: خلاصه، فاکتورهای فروش، خریدها، باشگاه مشتریان، تأمین‌کنندگان،
          موجودی انبار، گردش انبار، صندوق و بانک، مرجوعی‌ها و تغییرات قیمت.
        </p>
        <div>
          <Button onClick={run} disabled={busy}>
            <FileSpreadsheet className="h-4 w-4" />
            {busy ? "در حال ساخت فایل..." : "دانلود خروجی اکسل"}
          </Button>
        </div>
      </div>
    </SectionCard>
  );
}

/* ---------------- ۸) داده‌ها ---------------- */

function DataSection() {
  const resetAll = useStore((s) => s.resetAll);
  const loadDemoData = useStore((s) => s.loadDemoData);
  const profile = useStore((s) => s.profile);
  const [confirm1, setConfirm1] = useState(false);
  const [confirm2, setConfirm2] = useState(false);
  const [confirmDemo, setConfirmDemo] = useState(false);

  const runDemo = () => {
    loadDemoData({
      name: profile.name,
      businessName: profile.businessName,
      theme: profile.theme,
      dark: profile.dark,
    });
    toast.success("داده‌های نمونه بارگذاری شد");
  };

  return (
    <SectionCard title="داده‌ها" icon={Trash2}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-3 rounded-2xl border p-4">
          <p className="text-xs leading-relaxed text-muted-foreground">
            داده‌های نمونه جایگزین داده‌های فعلی می‌شوند.
          </p>
          <div>
            <Button variant="outline" onClick={() => setConfirmDemo(true)}>
              <Sparkles className="h-4 w-4" />
              بارگذاری داده‌های نمونه
            </Button>
          </div>
        </div>
        <div className="flex flex-col gap-3">
          <p className="text-xs leading-relaxed text-muted-foreground">
            همه داده‌ها پاک می‌شوند؛ پیش از ادامه در صورت نیاز نسخه پشتیبان تهیه کنید. این عملیات قابل بازگشت نیست.
          </p>
          <div>
            <Button variant="destructive" onClick={() => setConfirm1(true)}>
              <Trash2 className="h-4 w-4" />
              پاک‌سازی کامل داده‌ها
            </Button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmDemo}
        onOpenChange={(o) => {
          if (!o) setConfirmDemo(false);
        }}
        title="بارگذاری داده‌های نمونه"
        message="داده‌های فعلی با مجموعه نمونه جایگزین می‌شود. ادامه می‌دهید؟"
        confirmLabel="بارگذاری"
        onConfirm={runDemo}
      />

      <ConfirmDialog
        open={confirm1}
        onOpenChange={(o) => {
          if (!o) setConfirm1(false);
        }}
        title="پاک‌سازی کامل داده‌ها"
        message="همه کالاها، فاکتورها، مشتریان، تأمین‌کنندگان و تنظیمات پاک می‌شوند. آیا مطمئن هستید؟"
        confirmLabel="ادامه"
        onConfirm={() => setConfirm2(true)}
      />

      <ConfirmDialog
        open={confirm2}
        onOpenChange={(o) => {
          if (!o) setConfirm2(false);
        }}
        title="آخرین تأیید"
        message="آخرین تأیید: همه داده‌ها برای همیشه پاک می‌شوند و قابل بازیابی نیستند."
        confirmLabel="پاک‌سازی کامل"
        onConfirm={() => {
          resetAll();
          toast.success("همه داده‌ها پاک شد");
        }}
      />
    </SectionCard>
  );
}
