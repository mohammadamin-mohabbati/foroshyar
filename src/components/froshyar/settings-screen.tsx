"use client";

/* تنظیمات — پروفایل، عکس‌ها، تم، واحد پول، مالیات، شماره‌گذاری */

import { useRef, useState } from "react";
import {
  Check,
  CreditCard,
  FileSpreadsheet,
  Moon,
  MoreVertical,
  Palette,
  Plus,
  Receipt,
  Save,
  Sun,
  Trash2,
  Upload,
  UserRound,
} from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { faNum } from "@/lib/persian";
import { digitsOnly } from "@/lib/format";
import {
  backupFileName,
  buildBackup,
  saveToDevice,
  validateBackup,
  type SaveResult,
} from "@/lib/backup";
import { buildExcelFromStore, excelFileName } from "@/lib/excel-export";
import {
  DEFAULT_SHARE_CAPTION,
  nextInvoiceNumber,
  THEMES,
  useStore,
  type ThemeId,
} from "@/lib/store";
import {
  MAX_ACCOUNTS,
  useAccounts,
  type AccountMeta,
} from "@/lib/accounts";
import { AvatarPicker, ImagePickRow, MoneyInput, ScreenHeader } from "./ui-bits";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export function SettingsScreen({ onBack }: { onBack: () => void }) {
  const profile = useStore((s) => s.profile);
  const invoices = useStore((s) => s.invoices);
  const products = useStore((s) => s.products);
  const customers = useStore((s) => s.customers);
  const updateProfile = useStore((s) => s.updateProfile);
  const resetAll = useStore((s) => s.resetAll);
  const restoreAll = useStore((s) => s.restoreAll);
  const [resetOpen, setResetOpen] = useState(false);
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [pendingRestore, setPendingRestore] = useState<{
    data: ReturnType<typeof buildBackup>["data"];
    counts: { invoices: number; customers: number; products: number };
  } | null>(null);
  const restoreInputRef = useRef<HTMLInputElement>(null);
  const [busySave, setBusySave] = useState<string | null>(null);

  const nextNum = nextInvoiceNumber({ invoices, profile });

  // شماره تماس — دقیقاً ۱۱ رقم؛ بیشتر از ۱۱ رقم تایپ نمی‌شود و کمتر خطا می‌گیرد
  const phoneDigits = digitsOnly(profile.businessPhone).slice(0, 11);
  const phoneError = phoneDigits.length > 0 && phoneDigits.length !== 11;

  /* ------- پشتیبان‌گیری و خروجی‌ها ------- */

  async function saveBlob(blob: Blob, fileName: string, label: string) {
    setBusySave(label);
    try {
      const res: SaveResult = await saveToDevice(blob, fileName, "ذخیره یا اشتراک فایل");
      if (res.status === "saved") {
        // پیام با مسیر کامل ذخیره — کاربر بداند فایل کجاست
        toast.success(`فایل دانلود و در «${res.path}» ذخیره شد`, {
          duration: 6000,
        });
      } else if (res.status === "shared") {
        toast.info("فایل آماده شد — از پنجره باز شده ذخیره یا ارسال کنید");
      }
    } catch {
      toast.error("ذخیره فایل ممکن نشد");
    } finally {
      setBusySave(null);
    }
  }

  async function downloadBackup() {
    const backup = buildBackup();
    await saveBlob(
      new Blob([JSON.stringify(backup, null, 2)], {
        type: "application/json",
      }),
      backupFileName(),
      "backup"
    );
  }

  function pickRestoreFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const raw = JSON.parse(String(reader.result || ""));
        const result = validateBackup(raw);
        if (typeof result === "string") {
          toast.error(result);
          return;
        }
        const d = result.data;
        setPendingRestore({
          data: d,
          counts: {
            invoices: Array.isArray(d.invoices) ? d.invoices.length : 0,
            customers: Array.isArray(d.customers) ? d.customers.length : 0,
            products: Array.isArray(d.products) ? d.products.length : 0,
          },
        });
        setRestoreOpen(true);
      } catch {
        toast.error("فایل قابل خواندن نیست");
      }
    };
    reader.onerror = () => toast.error("خواندن فایل ممکن نشد");
    reader.readAsText(file);
  }

  function confirmRestore() {
    if (!pendingRestore) return;
    restoreAll(pendingRestore.data);
    toast.success("اطلاعات با موفقیت بازیابی شد");
    setRestoreOpen(false);
    setPendingRestore(null);
  }

  async function exportExcel() {
    setBusySave("excel");
    try {
      toast.info("در حال ساخت فایل اکسل...");
      const blob = await buildExcelFromStore();
      const res = await saveToDevice(blob, excelFileName(), "ذخیره یا اشتراک فایل اکسل");
      if (res.status === "saved") {
        toast.success(`خروجی اکسل دانلود و در «${res.path}» ذخیره شد`, {
          duration: 7000,
        });
      } else if (res.status === "shared") {
        toast.info("فایل اکسل آماده شد — از پنجره باز شده ذخیره یا ارسال کنید");
      }
    } catch {
      toast.error("ساخت خروجی اکسل ممکن نشد");
    } finally {
      setBusySave(null);
    }
  }

  return (
    <div className="min-h-screen">
      <ScreenHeader
        title="تنظیمات"
        onBack={onBack}
        left={<AccountsMenu />}
      />

      <div className="mx-auto w-full max-w-md space-y-4 px-4 pb-28 pt-4">
        {/* پروفایل */}
        <section className="rounded-2xl border bg-card p-4">
          <h2 className="mb-4 flex items-center gap-2 text-sm font-extrabold">
            <UserRound className="h-4 w-4 text-brand" />
            پروفایل
          </h2>
          <div className="mb-4">
            <AvatarPicker
              value={profile.avatar}
              onChange={(d) => updateProfile({ avatar: d })}
              fallback={profile.name.trim()[0] || "ف"}
            />
          </div>
          <div className="space-y-3">
            <Field label="نام شما">
              <Input
                value={profile.name}
                onChange={(e) => updateProfile({ name: e.target.value })}
                className="h-11 rounded-xl bg-muted/40"
              />
            </Field>
            <Field label="نام کسب‌وکار">
              <Input
                value={profile.businessName}
                onChange={(e) => updateProfile({ businessName: e.target.value })}
                className="h-11 rounded-xl bg-muted/40"
              />
            </Field>
            <Field label="شماره تماس کسب‌وکار">
              <Input
                value={profile.businessPhone}
                onChange={(e) =>
                  updateProfile({ businessPhone: digitsOnly(e.target.value).slice(0, 11) })
                }
                inputMode="numeric"
                dir="ltr"
                maxLength={11}
                aria-invalid={phoneError}
                className={cn(
                  "h-11 rounded-xl bg-muted/40 text-left",
                  phoneError && "border-destructive focus-visible:ring-destructive"
                )}
                placeholder="02112345678"
              />
              {phoneError ? (
                <p className="text-[10.5px] font-bold text-destructive">
                  شماره باید دقیقاً ۱۱ رقم باشد — {faNum(phoneDigits.length)} رقم وارد شده
                </p>
              ) : (
                <p className="text-[10.5px] text-muted-foreground">
                  ۱۱ رقم — موبایل یا ثابت با کد شهر
                </p>
              )}
            </Field>
            <Field label="آدرس کسب‌وکار (اختیاری)">
              <Input
                value={profile.businessAddress}
                onChange={(e) => updateProfile({ businessAddress: e.target.value })}
                className="h-11 rounded-xl bg-muted/40"
                placeholder="تهران، خیابان..."
              />
            </Field>
          </div>
        </section>

        {/* تصاویر فاکتور */}
        <section className="rounded-2xl border bg-card p-4">
          <h2 className="mb-4 flex items-center gap-2 text-sm font-extrabold">
            <Palette className="h-4 w-4 text-brand" />
            تصاویر فاکتور
          </h2>
          <div className="space-y-4">
            <ImagePickRow
              label="لوگو"
              hint="نمایش در بالای فاکتور"
              value={profile.logo}
              onChange={(d) => updateProfile({ logo: d })}
              max={480}
            />
            <ImagePickRow
              label="مهر و امضا"
              hint="نمایش در پایین فاکتور"
              value={profile.stamp || profile.signature}
              onChange={(d) => updateProfile({ stamp: d, signature: "" })}
              max={560}
            />
          </div>
        </section>

        {/* اطلاعات پرداخت فاکتور */}
        <section className="rounded-2xl border bg-card p-4">
          <h2 className="mb-1 flex items-center gap-2 text-sm font-extrabold">
            <CreditCard className="h-4 w-4 text-brand" />
            اطلاعات پرداخت فاکتور
          </h2>
          <p className="mb-4 text-[11px] text-muted-foreground">
            این اطلاعات در کادر پرداخت فاکتور نمایش داده می‌شود
          </p>
          <div className="space-y-3">
            <Field label="شماره کارت">
              <Input
                value={profile.cardNumber}
                onChange={(e) =>
                  updateProfile({ cardNumber: digitsOnly(e.target.value).slice(0, 16) })
                }
                inputMode="numeric"
                dir="ltr"
                className="h-11 rounded-xl bg-muted/40 text-left"
                placeholder="5022291613768470"
              />
            </Field>
            <Field label="کد ملی (اختیاری)">
              <Input
                value={profile.nationalId || ""}
                onChange={(e) =>
                  updateProfile({ nationalId: digitsOnly(e.target.value).slice(0, 10) })
                }
                inputMode="numeric"
                dir="ltr"
                maxLength={10}
                aria-label="کد ملی — حداکثر ۱۰ رقم"
                className="h-11 rounded-xl bg-muted/40 text-left"
                placeholder="0012345678"
              />
              <p className="text-[10.5px] text-muted-foreground">
                حداکثر ۱۰ رقم
              </p>
            </Field>
            <Field label="شماره شبا (IR خودکار اضافه می‌شود)">
              <div
                dir="ltr"
                className="flex h-11 items-stretch overflow-hidden rounded-xl border border-input bg-muted/40 transition-colors focus-within:border-ring"
              >
                <span className="flex select-none items-center border-r border-input bg-muted px-3 text-sm font-extrabold tracking-wide text-muted-foreground">
                  IR
                </span>
                <input
                  value={digitsOnly(profile.sheba)}
                  onChange={(e) =>
                    updateProfile({ sheba: digitsOnly(e.target.value).slice(0, 24) })
                  }
                  inputMode="numeric"
                  dir="ltr"
                  aria-label="شماره شبا بدون پیشوند IR"
                  placeholder="240570077700013977128001"
                  className="h-full w-full bg-transparent px-3 text-left text-sm tabular-nums outline-none placeholder:text-muted-foreground"
                />
              </div>
            </Field>
            <Field label="شماره حساب">
              <Input
                value={profile.accountNumber}
                onChange={(e) =>
                  updateProfile({ accountNumber: digitsOnly(e.target.value).slice(0, 20) })
                }
                inputMode="numeric"
                dir="ltr"
                className="h-11 rounded-xl bg-muted/40 text-left"
                placeholder="1234567890"
              />
            </Field>
            <Field label="نام بانک">
              <Input
                value={profile.bankName}
                onChange={(e) => updateProfile({ bankName: e.target.value })}
                className="h-11 rounded-xl bg-muted/40"
                placeholder="پارسیان"
              />
            </Field>
            <Field label="صاحب حساب">
              <Input
                value={profile.accountHolder}
                onChange={(e) => updateProfile({ accountHolder: e.target.value })}
                className="h-11 rounded-xl bg-muted/40"
                placeholder="نام صاحب حساب"
              />
            </Field>
          </div>
        </section>

        {/* فاکتور و پرداخت */}
        <section className="rounded-2xl border bg-card p-4">
          <h2 className="mb-4 flex items-center gap-2 text-sm font-extrabold">
            <Receipt className="h-4 w-4 text-brand" />
            فاکتور و پرداخت
          </h2>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Label className="text-xs text-muted-foreground">واحد پول</Label>
              <div className="flex overflow-hidden rounded-lg border">
                {(["toman", "rial"] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => updateProfile({ currency: c })}
                    className={cn(
                      "px-5 py-2 text-xs font-bold transition-colors",
                      profile.currency === c
                        ? "bg-primary text-primary-foreground"
                        : "bg-card text-muted-foreground"
                    )}
                  >
                    {c === "toman" ? "تومان" : "ریال"}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <Label className="text-xs font-bold">مالیات بر ارزش افزوده (٪)</Label>
              <div className="flex items-center gap-2">
                <MoneyInput
                  value={profile.taxRate}
                  onChange={(n) => updateProfile({ taxRate: Math.min(100, n) })}
                  disabled={!profile.taxEnabled}
                  className="h-9 w-16 rounded-lg bg-muted/40 text-left"
                />
                <span className={cn("text-xs font-bold", !profile.taxEnabled && "opacity-40")}>
                  ٪
                </span>
                <Switch
                  checked={profile.taxEnabled}
                  onCheckedChange={(v) => updateProfile({ taxEnabled: v })}
                  aria-label="فعال‌سازی مالیات"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div>
                <Label className="text-xs font-bold">شماره شروع فاکتور</Label>
                <p className="text-[11px] text-muted-foreground">
                  شماره بعدی: {faNum(nextNum)}
                </p>
              </div>
              <MoneyInput
                value={profile.invoiceStart}
                onChange={(n) => updateProfile({ invoiceStart: Math.max(1, n) })}
                className="h-9 w-24 rounded-lg bg-muted/40 text-left"
              />
            </div>

            <Field label="متن تشکر پای فاکتور">
              <Input
                value={profile.footerThanks || ""}
                onChange={(e) => updateProfile({ footerThanks: e.target.value })}
                className="h-11 rounded-xl bg-muted/40"
                placeholder="با تشکر از اعتماد شما"
              />
            </Field>

            <Field label="متن دلخواه اضافه پای فاکتور (اختیاری)">
              <Input
                value={profile.footerNote || ""}
                onChange={(e) => updateProfile({ footerNote: e.target.value })}
                className="h-11 rounded-xl bg-muted/40"
                placeholder="مثلاً: کالای فروخته‌شده تا ۷ روز قابل مرجوع است"
              />
            </Field>

            <Field label="کپشن اشتراک‌گذاری فاکتور">
              <Textarea
                value={profile.shareCaption || ""}
                onChange={(e) => updateProfile({ shareCaption: e.target.value })}
                rows={2}
                className="resize-none rounded-xl bg-muted/40 text-xs leading-6"
                placeholder={DEFAULT_SHARE_CAPTION}
              />
              <p className="text-[10.5px] leading-5 text-muted-foreground">
                همراه فایل فاکتور ارسال می‌شود؛ علامت‌ها:
                {" "}
                <span dir="ltr" className="font-bold">{"{number} {customer} {total} {date} {shop}"}</span>
              </p>
            </Field>

            <div className="flex items-center justify-between gap-2">
              <Label className="text-xs font-bold">جهت برگه خروجی</Label>
              <div className="flex overflow-hidden rounded-lg border">
                {(["portrait", "landscape"] as const).map((o) => (
                  <button
                    key={o}
                    type="button"
                    onClick={() => updateProfile({ exportOrientation: o })}
                    className={cn(
                      "px-5 py-2 text-xs font-bold transition-colors",
                      (profile.exportOrientation || "portrait") === o
                        ? "bg-primary text-primary-foreground"
                        : "bg-card text-muted-foreground"
                    )}
                  >
                    {o === "portrait" ? "عمودی" : "افقی"}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ظاهر */}
        <section className="rounded-2xl border bg-card p-4">
          <h2 className="mb-4 flex items-center gap-2 text-sm font-extrabold">
            <Palette className="h-4 w-4 text-brand" />
            ظاهر برنامه
          </h2>

          <p className="mb-2 text-xs text-muted-foreground">تم رنگی</p>
          <div className="mb-5 grid grid-cols-3 gap-2.5">
            {THEMES.map((t) => {
              const active = profile.theme === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => updateProfile({ theme: t.id })}
                  className={cn(
                    "relative flex flex-col items-center gap-2 rounded-2xl border p-3 transition-all active:scale-95",
                    active ? "border-primary bg-tint" : "border-border bg-background"
                  )}
                  aria-pressed={active}
                >
                  <span
                    className="flex h-9 w-9 items-center justify-center rounded-full shadow-inner"
                    style={{ background: `linear-gradient(135deg, ${t.color}, ${t.deep})` }}
                  >
                    {active && <Check className="h-4 w-4 text-white" strokeWidth={3} />}
                  </span>
                  <span
                    className={cn(
                      "text-[11px] font-bold",
                      active ? "text-brand" : "text-muted-foreground"
                    )}
                  >
                    {t.label}
                  </span>
                </button>
              );
            })}
          </div>

          <p className="mb-2 text-xs text-muted-foreground">حالت نمایش</p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => updateProfile({ dark: false })}
              className={cn(
                "flex h-11 items-center justify-center gap-2 rounded-xl border text-xs font-bold transition-colors",
                !profile.dark ? "border-primary bg-tint text-brand" : "text-muted-foreground"
              )}
            >
              <Sun className="h-4 w-4" /> روشن
            </button>
            <button
              type="button"
              onClick={() => updateProfile({ dark: true })}
              className={cn(
                "flex h-11 items-center justify-center gap-2 rounded-xl border text-xs font-bold transition-colors",
                profile.dark ? "border-primary bg-tint text-brand" : "text-muted-foreground"
              )}
            >
              <Moon className="h-4 w-4" /> تیره
            </button>
          </div>
        </section>

        {/* پشتیبان‌گیری و خروجی‌ها */}
        <section className="rounded-2xl border bg-card p-4">
          <h2 className="mb-4 flex items-center gap-2 text-sm font-extrabold">
            <Save className="h-4 w-4 text-brand" />
            پشتیبان‌گیری و خروجی‌ها
          </h2>
          <div className="space-y-2">
            <BackupRow
              icon={Save}
              title="نسخه پشتیبان (فایل JSON)"
              subtitle="همه فاکتورها، مشتریان، کالاها و تنظیمات"
              actionLabel="دانلود پشتیبان"
              busy={busySave === "backup"}
              onClick={downloadBackup}
            />
            <BackupRow
              icon={Upload}
              title="بازیابی از نسخه پشتیبان"
              subtitle="اطلاعات فعلی با محتوای فایل پشتیبان جایگزین می‌شود"
              actionLabel="انتخاب فایل"
              busy={false}
              onClick={() => restoreInputRef.current?.click()}
            />
            <BackupRow
              icon={FileSpreadsheet}
              title="خروجی اکسل حرفه‌ای (۳ شیت)"
              subtitle="فاکتورها · باشگاه مشتریان · انبارداری — تم سبز، RTL، فونت وزیرمتن"
              actionLabel="خروجی Excel"
              busy={busySave === "excel"}
              onClick={exportExcel}
              disabled={invoices.length === 0 && products.length === 0 && customers.length === 0}
            />
          </div>
          <input
            ref={restoreInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={pickRestoreFile}
            aria-label="انتخاب فایل پشتیبان"
          />
        </section>

        {/* داده‌ها */}
        <section className="rounded-2xl border bg-card p-4">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-extrabold">
            <Trash2 className="h-4 w-4 text-destructive" />
            داده‌ها
          </h2>
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold">پاک کردن همه داده‌ها</p>
              <p className="mt-0.5 text-[11px] leading-5 text-muted-foreground">
                همه فاکتورها، کالاها، مشتریان و تنظیمات حذف می‌شوند
              </p>
            </div>
            <AlertDialog open={resetOpen} onOpenChange={setResetOpen}>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" size="sm" className="shrink-0 rounded-lg">
                  پاک‌سازی
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent aria-describedby={undefined} className="mx-auto max-w-sm rounded-3xl">
                <AlertDialogHeader>
                  <AlertDialogTitle>پاک کردن همه داده‌ها؟</AlertDialogTitle>
                  <AlertDialogDescription>
                    این عملیات قابل بازگشت نیست و همه اطلاعات برنامه حذف می‌شود.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>انصراف</AlertDialogCancel>
                  <AlertDialogAction
                    className="bg-destructive text-white hover:bg-destructive/90"
                    onClick={() => {
                      resetAll();
                      toast.success("همه داده‌ها پاک شد");
                    }}
                  >
                    بله، پاک کن
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </section>
      </div>
      {/* دیالوگ تایید بازیابی */}
      <AlertDialog open={restoreOpen} onOpenChange={setRestoreOpen}>
        <AlertDialogContent aria-describedby={undefined} className="mx-auto max-w-sm rounded-3xl">
          <AlertDialogHeader>
            <AlertDialogTitle>بازیابی نسخه پشتیبان؟</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingRestore && (
                <>
                  اطلاعات فعلی با نسخه پشتیبان جایگزین می‌شود:
                  <br />
                  {faNum(pendingRestore.counts.invoices)} فاکتور، {" "}
                  {faNum(pendingRestore.counts.customers)} مشتری، {" "}
                  {faNum(pendingRestore.counts.products)} کالا
                  <br />
                  این عملیات قابل بازگشت نیست.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>انصراف</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={confirmRestore}
            >
              بازیابی کن
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/* ---------- منوی حساب‌های کاربری (سه‌نقطه بالای صفحه) ----------
   ترتیب: حساب فعلی ← سایر حساب‌ها ← افزودن حساب (همیشه آخرین گزینه) */

function AccountsMenu() {
  const accounts = useAccounts((s) => s.accounts);
  const activeId = useAccounts((s) => s.activeId);
  const addAccount = useAccounts((s) => s.addAccount);
  const switchAccount = useAccounts((s) => s.switchAccount);
  const deleteAccount = useAccounts((s) => s.deleteAccount);
  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AccountMeta | null>(null);

  const active = accounts.find((a) => a.id === activeId);
  const others = accounts.filter((a) => a.id !== activeId);
  const atLimit = accounts.length >= MAX_ACCOUNTS;

  function openAdd() {
    setName(`حساب ${faNum(accounts.length + 1)}`);
    setAddOpen(true);
  }

  function confirmAdd() {
    const label = name.trim();
    if (!label) return;
    if (!addAccount(label)) {
      toast.error(`حداکثر ${faNum(MAX_ACCOUNTS)} حساب می‌توانید بسازید`);
      return;
    }
    toast.success(`حساب «${label}» ساخته شد — تنظیمات آن را کامل کنید`);
    setAddOpen(false);
  }

  function doSwitch(acc: AccountMeta) {
    if (switchAccount(acc.id)) {
      toast.info(`به حساب «${acc.name}» وارد شدید`);
    }
  }

  /* حذف حساب — با تایید جداگانه؛ منو بسته می‌شود تا پنجره تایید بالا بیاید */
  function requestDelete(acc: AccountMeta) {
    setMenuOpen(false);
    setDeleteTarget(acc);
  }

  function confirmDelete() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    const wasActive = target.id === activeId;
    if (!deleteAccount(target.id)) {
      toast.error("حذف حساب ممکن نشد");
      setDeleteTarget(null);
      return;
    }
    toast.success(`حساب «${target.name}» حذف شد`);
    if (wasActive) {
      const st = useAccounts.getState();
      const next = st.accounts.find((a) => a.id === st.activeId);
      if (next) toast.info(`به حساب «${next.name}» جابه‌جا شدید`);
    }
    setDeleteTarget(null);
  }

  return (
    <>
      <DropdownMenu dir="rtl" open={menuOpen} onOpenChange={setMenuOpen}>
        <DropdownMenuTrigger asChild>
          <button
            aria-label="حساب‌های کاربری"
            className="flex h-9 w-9 items-center justify-center rounded-full border bg-background text-foreground transition-colors hover:bg-accent active:scale-95"
          >
            <MoreVertical className="h-5 w-5" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64 rounded-2xl p-1.5">
          {/* حساب فعلی — همیشه نخستین گزینه */}
          <div className="flex items-center gap-2.5 rounded-xl bg-tint px-2.5 py-2">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-card text-brand shadow-sm">
              <UserRound className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[10px] font-bold text-muted-foreground">
                حساب فعلی
              </span>
              <span className="block truncate text-xs font-extrabold text-brand">
                {active?.name ?? "حساب ۱"}
              </span>
            </span>
            {/* حذف حساب فعلی — فقط وقتی حساب دیگری هم وجود دارد */}
            {others.length > 0 && (
              <button
                type="button"
                aria-label="حذف حساب فعلی"
                title="حذف حساب فعلی"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive active:scale-95"
                onClick={() => requestDelete(active!)}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
            <Check
              className="h-4 w-4 shrink-0 text-brand"
              strokeWidth={3}
              aria-hidden="true"
            />
          </div>

          {/* سایر حساب‌ها — با لمس جابه‌جا شوید */}
          {others.length > 0 && <DropdownMenuSeparator className="my-1.5" />}
          {others.map((acc) => (
            <DropdownMenuItem
              key={acc.id}
              onClick={() => doSwitch(acc)}
              className="gap-2.5 rounded-xl px-2.5 py-2.5 text-xs font-bold"
            >
              <UserRound
                className="h-4 w-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <span className="min-w-0 flex-1 truncate">{acc.name}</span>
              {/* حذف این حساب — توقف انتشار رویداد تا انتخاب حساب اجرا نشود */}
              <button
                type="button"
                aria-label={`حذف حساب ${acc.name}`}
                title="حذف حساب"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive active:scale-95"
                onClick={(e) => {
                  e.stopPropagation();
                  requestDelete(acc);
                }}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </DropdownMenuItem>
          ))}

          {/* افزودن حساب — همیشه آخرین گزینه */}
          <DropdownMenuSeparator className="my-1.5" />
          <DropdownMenuItem
            onClick={openAdd}
            disabled={atLimit}
            className="gap-2.5 rounded-xl px-2.5 py-2.5 text-xs font-bold text-brand focus:text-brand"
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="flex-1">افزودن حساب</span>
            <span
              dir="ltr"
              className="shrink-0 text-[10px] font-bold text-muted-foreground"
            >
              {faNum(accounts.length)}/{faNum(MAX_ACCOUNTS)}
            </span>
          </DropdownMenuItem>
          {atLimit && (
            <p className="px-3 pb-1 pt-0.5 text-[10px] leading-4 text-muted-foreground">
              به سقف {faNum(MAX_ACCOUNTS)} حساب رسیده‌اید
            </p>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {/* پنجره افزودن حساب */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="mx-auto max-w-sm rounded-3xl">
          <DialogHeader>
            <DialogTitle>افزودن حساب</DialogTitle>
            <DialogDescription>
              یک حساب خالی و بدون داده ساخته می‌شود؛ فاکتورها، مشتریان و تنظیمات حساب
              فعلی دست‌نخورده می‌مانند.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="acc-name" className="text-xs text-muted-foreground">
              نام حساب
            </Label>
            <Input
              id="acc-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") confirmAdd();
              }}
              maxLength={40}
              placeholder="مثلاً: فروشگاه دوم"
              className="h-11 rounded-xl bg-muted/40"
            />
            <p className="text-[10.5px] text-muted-foreground">
              {faNum(accounts.length)} حساب ساخته‌اید — سقف: {faNum(MAX_ACCOUNTS)} حساب
            </p>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="secondary" onClick={() => setAddOpen(false)}>
              انصراف
            </Button>
            <Button onClick={confirmAdd} disabled={!name.trim()}>
              افزودن
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* تایید حذف حساب — حساب آخر قابل حذف نیست و دکمه‌اش اصلاً نشان داده نمی‌شود */}
      <AlertDialog
        open={!!deleteTarget}
        onOpenChange={(o) => {
          if (!o) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent className="mx-auto max-w-sm rounded-3xl">
          <AlertDialogHeader>
            <AlertDialogTitle>حذف حساب «{deleteTarget?.name}»؟</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteTarget?.id === activeId
                ? `همه داده‌های این حساب — فاکتورها، مشتریان، کالاها و تنظیمات — برای همیشه حذف می‌شود و به حساب «${accounts.filter((a) => a.id !== deleteTarget.id)[0]?.name}» جابه‌جا می‌شوید.`
                : "همه داده‌های ذخیره‌شده این حساب برای همیشه حذف می‌شود."}
              <br />
              این کار قابل بازگشت نیست.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel>انصراف</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={confirmDelete}
            >
              حذف کن
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

/* ردیف اقدامات پشتیبان‌گیری */
function BackupRow({
  icon: Icon,
  title,
  subtitle,
  actionLabel,
  onClick,
  busy,
  disabled,
}: {
  icon: typeof Save;
  title: string;
  subtitle: string;
  actionLabel: string;
  onClick: () => void;
  busy: boolean;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border bg-background p-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-tint">
        <Icon className="h-5 w-5 text-brand" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-bold">{title}</p>
        <p className="mt-0.5 text-[10.5px] leading-4 text-muted-foreground">{subtitle}</p>
      </div>
      <Button
        size="sm"
        variant="secondary"
        className="h-9 shrink-0 rounded-lg text-xs font-bold"
        onClick={onClick}
        disabled={busy || disabled}
      >
        {actionLabel}
      </Button>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}
