"use client";

/* فروش‌یار — پوسته اصلی نسخه ویندوز: سایدبار، نوار بالا، نوار وضعیت، پالت فرمان */

import { useEffect, useMemo, useState } from "react";
import {
  Award,
  BarChart3,
  Boxes,
  ClipboardList,
  Download,
  FileText,
  Info,
  Landmark,
  LayoutDashboard,
  Moon,
  Package,
  PanelRightClose,
  PanelRightOpen,
  Pencil,
  Plus,
  RotateCcw,
  ScanBarcode,
  Settings,
  ShieldUser,
  ShoppingCart,
  Sun,
  Trash2,
  Truck,
  UserRound,
  Users,
  MoreVertical,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/pro/store";
import {
  useWorkAccounts,
  MAX_ACCOUNTS,
  currentProData,
  type WorkAccountMeta,
} from "@/lib/pro/user-accounts";
import { downloadProDataBackup } from "@/lib/pro/backup";
import { SCREEN_LABEL, THEMES, type ScreenId } from "@/lib/pro/types";
import { faDateLong, faNum, toFa, setCalendarMode } from "@/lib/persian";
import { APP_VERSION } from "@/lib/version";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Toaster } from "sonner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ConfirmDialog } from "./ui";

import { DashboardScreen } from "./dashboard-screen";
import { InvoicesScreen } from "./invoices-screen";
import { PurchasesScreen } from "./purchases-screen";
import { SuppliersScreen } from "./suppliers-screen";
import { CustomersScreen } from "./customers-screen";
import { ClubScreen } from "./club-screen";
import { ProductsScreen } from "./products-screen";
import { WarehouseScreen } from "./warehouse-screen";
import { ReturnsScreen } from "./returns-screen";
import { AccountingScreen } from "./accounting-screen";
import { ReportsScreen } from "./reports-screen";
import { SettingsScreen } from "./settings-screen";
import { OnboardingDialog } from "./onboarding";
import { PosScreen } from "./pos-screen";
import { ChecksScreen } from "./checks-screen";
import { UsersScreen } from "./users-screen";
import { AboutScreen } from "./about-screen";
import { moduleEnabled, type ModuleId } from "@/lib/pro/types";
import { downloadProBackup } from "@/lib/pro/backup";

type NavItem = { id: ScreenId; label: string; icon: typeof LayoutDashboard; mod?: ModuleId };
type NavSectionKey = "daily" | "warehouse" | "people" | "finance" | "data" | "system";

const NAV: { key: NavSectionKey; section: string; items: NavItem[] }[] = [
  {
    key: "daily",
    section: "عملیات روزانه",
    items: [
      { id: "dashboard", label: SCREEN_LABEL.dashboard, icon: LayoutDashboard },
      { id: "pos", label: SCREEN_LABEL.pos, icon: ScanBarcode, mod: "pos" },
      { id: "invoices", label: SCREEN_LABEL.invoices, icon: FileText, mod: "invoices" },
      { id: "quotations", label: SCREEN_LABEL.quotations, icon: ClipboardList, mod: "invoices" },
      { id: "purchases", label: SCREEN_LABEL.purchases, icon: ShoppingCart, mod: "purchases" },
      { id: "returns", label: SCREEN_LABEL.returns, icon: RotateCcw, mod: "invoices" },
    ],
  },
  {
    key: "warehouse",
    section: "انبار",
    items: [{ id: "warehouse", label: SCREEN_LABEL.warehouse, icon: Boxes, mod: "warehouse" }],
  },
  {
    key: "people",
    section: "افراد",
    items: [
      { id: "customers", label: SCREEN_LABEL.customers, icon: Users, mod: "customers" },
      { id: "club", label: SCREEN_LABEL.club, icon: Award, mod: "club" },
      { id: "suppliers", label: SCREEN_LABEL.suppliers, icon: Truck, mod: "suppliers" },
    ],
  },
  {
    key: "finance",
    section: "مالی و تحلیل",
    items: [
      { id: "accounting", label: SCREEN_LABEL.accounting, icon: Wallet, mod: "accounting" },
      { id: "checks", label: SCREEN_LABEL.checks, icon: Landmark, mod: "checks" },
      { id: "reports", label: SCREEN_LABEL.reports, icon: BarChart3, mod: "reports" },
    ],
  },
  {
    key: "data",
    section: "پایگاه داده",
    items: [{ id: "products", label: SCREEN_LABEL.products, icon: Package, mod: "products" }],
  },
  {
    key: "system",
    section: "سیستم",
    items: [
      { id: "users", label: SCREEN_LABEL.users, icon: ShieldUser, mod: "users" },
      { id: "about", label: SCREEN_LABEL.about, icon: Info },
      { id: "settings", label: SCREEN_LABEL.settings, icon: Settings },
    ],
  },
];

/* اعمال تم روی ریشه سند */
function useThemeApplier() {
  const theme = useStore((s) => s.profile.theme);
  const dark = useStore((s) => s.profile.dark);
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-theme", theme);
    root.classList.toggle("dark", dark);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      const t = THEMES.find((x) => x.id === theme);
      meta.setAttribute("content", dark ? "#0a1310" : (t?.color ?? "#0f8a6b"));
    }
  }, [theme, dark]);
}

function NavList({ compact }: { compact?: boolean }) {
  const screen = useStore((s) => s.screen);
  const setScreen = useStore((s) => s.setScreen);
  const modules = useStore((s) => s.profile.modules);
  const groups = useMemo(
    () =>
      NAV.map((g) => ({
        ...g,
        items: g.items.filter((item) => !item.mod || moduleEnabled(modules, item.mod)),
      })).filter((g) => g.items.length > 0),
    [modules]
  );
  return (
    <nav aria-label="ناوبری اصلی" className="flex-1 space-y-4 overflow-y-auto scroll-thin px-3 py-4">
      {groups.map((group) => (
        <div key={group.section}>
          {!compact && (
            <p className="mb-1.5 px-2.5 text-[10px] font-bold tracking-wide text-muted-foreground">
              {group.section}
            </p>
          )}
          <ul className="space-y-1">
            {group.items.map((item) => {
              const active = screen === item.id;
              const label = item.label;
              return (
                <li key={item.id}>
                  <button
                    onClick={() => setScreen(item.id)}
                    title={compact ? item.label : undefined}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "group flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-right text-[13px] font-bold transition-colors",
                      active
                        ? "bg-primary text-primary-foreground shadow-sm shadow-primary/25"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground",
                      compact && "justify-center px-0"
                    )}
                  >
                    <item.icon className={cn("h-4.5 w-4.5 shrink-0", active && "stroke-[2.2]")} />
                    {!compact && <span className="truncate">{item.label}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function SidebarBrand({ compact }: { compact?: boolean }) {
  const profile = useStore((s) => s.profile);
  return (
    <div className={cn("flex items-center gap-3 border-b px-4 py-4", compact && "justify-center px-2")}>
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-b from-deep to-brand text-white shadow-md shadow-primary/25">
        <Package className="h-5 w-5" />
      </span>
      {!compact && (
        <div className="min-w-0">
          <p className="truncate text-sm font-extrabold">فروش‌یار</p>
          <p className="truncate text-[11px] text-muted-foreground">
            {profile.businessName || "سامانه فروش و انبارداری"}
          </p>
        </div>
      )}
    </div>
  );
}

/* ---------------- منوی حساب‌های کاری ---------------- */

function AccountMenu() {
  const accounts = useWorkAccounts((s) => s.accounts);
  const activeId = useWorkAccounts((s) => s.activeId);
  const switchAccount = useWorkAccounts((s) => s.switchAccount);
  const addAccount = useWorkAccounts((s) => s.addAccount);
  const renameAccount = useWorkAccounts((s) => s.renameAccount);
  const deleteAccount = useWorkAccounts((s) => s.deleteAccount);
  const snapshots = useWorkAccounts((s) => s.snapshots);
  /* آمار داده‌ها برای نمایش در پنجره حذف — حساب فعال از استور اصلی */
  const activeProducts = useStore((s) => s.products.length);
  const activeInvoices = useStore((s) => s.invoices.length);
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameId, setRenameId] = useState("");
  const [renameName, setRenameName] = useState("");
  const [delOpen, setDelOpen] = useState(false);
  const [delTarget, setDelTarget] = useState<WorkAccountMeta | null>(null);
  const [delStep, setDelStep] = useState(false);
  const [delFinal, setDelFinal] = useState(false);

  const active = accounts.find((a) => a.id === activeId);
  const others = accounts.filter((a) => a.id !== activeId);
  const full = accounts.length >= MAX_ACCOUNTS;

  const submitAdd = () => {
    if (addAccount(newName)) {
      toast.success(`حساب «${newName.trim() || "جدید"}» ساخته شد — این حساب خالی است`);
      setAddOpen(false);
      setNewName("");
    }
  };

  const openRename = (id?: string) => {
    const target = id ?? activeId;
    const acc = accounts.find((a) => a.id === target);
    setRenameId(target);
    setRenameName(acc?.name ?? "");
    setRenameOpen(true);
  };

  const submitRename = () => {
    const label = renameName.trim();
    if (!label) return;
    if (renameAccount(renameId, label)) {
      toast.success(`نام حساب به «${label}» تغییر کرد — هیچ داده‌ای تغییر نکرده است`);
      setRenameOpen(false);
    }
  };

  const countsOf = (id: string) => {
    if (id === activeId) return { products: activeProducts, invoices: activeInvoices };
    const snap = snapshots[id];
    return { products: snap?.products.length ?? 0, invoices: snap?.invoices.length ?? 0 };
  };

  const backupTargetAccount = () => {
    if (!delTarget) return;
    const data = delTarget.id === activeId ? currentProData() : snapshots[delTarget.id];
    if (!data) {
      toast.error("داده‌های این حساب پیدا نشد");
      return;
    }
    const suffix = delTarget.name.replace(/[\\/:*?"<>|\s]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "hesab";
    downloadProDataBackup(data, suffix);
  };

  const performDelete = () => {
    if (!delTarget) return;
    const name = delTarget.name;
    if (deleteAccount(delTarget.id)) {
      toast.success(`حساب «${name}» و همه داده‌هایش حذف شد`);
      setDelOpen(false);
      setDelTarget(null);
      setDelStep(false);
      setDelFinal(false);
    } else {
      toast.error("آخرین حساب قابل حذف نیست — حداقل یک حساب باید بماند");
    }
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            aria-label="حساب‌های کاری"
            title="حساب‌های کاری"
            className="h-9 w-9"
          >
            <MoreVertical className="h-4.5 w-4.5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          {/* حساب فعلی — همیشه گزینه اول */}
          <DropdownMenuLabel className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-muted-foreground">
              <UserRound className="h-4 w-4 text-brand" />
              حساب فعلی
            </span>
            <span className="max-w-32 truncate font-extrabold text-foreground">
              {active?.name ?? "—"}
            </span>
          </DropdownMenuLabel>
          {others.length > 0 && <DropdownMenuSeparator />}
          {others.map((a) => (
            <DropdownMenuItem
              key={a.id}
              onClick={() => {
                if (switchAccount(a.id)) toast.success(`حساب «${a.name}» فعال شد`);
              }}
            >
              <span className="truncate">{a.name}</span>
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          {/* مدیریت حساب‌ها — تغییر نام، حذف و افزودن */}
          <DropdownMenuItem onClick={() => openRename()}>
            <Pencil className="h-4 w-4" />
            تغییر نام حساب
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={accounts.length <= 1}
            onClick={() => {
              setDelTarget(null);
              setDelStep(false);
              setDelFinal(false);
              setDelOpen(true);
            }}
          >
            <Trash2 className="h-4 w-4" />
            حذف حساب…
          </DropdownMenuItem>
          <DropdownMenuItem disabled={full} onClick={() => setAddOpen(true)}>
            <Plus className="h-4 w-4" />
            افزودن حساب
          </DropdownMenuItem>
          {full && (
            <p className="px-2 pb-1.5 pt-0 text-[11px] text-muted-foreground">
              سقف {faNum(MAX_ACCOUNTS)} حساب پر شده است
            </p>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {/* ساخت حساب جدید */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-sm" dir="rtl">
          <DialogHeader className="text-right">
            <DialogTitle>افزودن حساب</DialogTitle>
            <DialogDescription>
              حساب تازه بدون هیچ داده‌ای ساخته می‌شود؛ حساب فعلی و همه اطلاعات آن دست‌نخورده باقی می‌ماند.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="acc-name" className="text-xs">نام حساب (اختیاری)</Label>
              <Input
                id="acc-name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="مثلاً فروشگاه دوم"
                className="h-9 text-xs"
              />
            </div>
            <p className="text-[11px] text-muted-foreground">
              {faNum(accounts.length)} از {faNum(MAX_ACCOUNTS)} حساب ساخته شده است
            </p>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setAddOpen(false)}>انصراف</Button>
            <Button onClick={submitAdd} className="gap-1.5">
              <Plus className="h-4 w-4" />
              افزودن حساب
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* تغییر نام حساب — فقط نام عوض می‌شود */}
      <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
        <DialogContent className="sm:max-w-sm" dir="rtl">
          <DialogHeader className="text-right">
            <DialogTitle>تغییر نام حساب</DialogTitle>
            <DialogDescription>
              فقط نام حساب تغییر می‌کند؛ هیچ کالا، فاکتور یا تنظیماتی جابه‌جا یا حذف نمی‌شود.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs">انتخاب حساب</Label>
              <Select
                value={renameId}
                onValueChange={(v) => {
                  setRenameId(v);
                  setRenameName(accounts.find((a) => a.id === v)?.name ?? "");
                }}
              >
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {accounts.map((a) => (
                    <SelectItem key={a.id} value={a.id}>
                      {a.name}
                      {a.id === activeId ? " (فعلی)" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="acc-rename" className="text-xs">نام جدید</Label>
              <Input
                id="acc-rename"
                value={renameName}
                onChange={(e) => setRenameName(e.target.value)}
                className="h-9 text-xs"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setRenameOpen(false)}>انصراف</Button>
            <Button onClick={submitRename} disabled={!renameName.trim()}>ذخیره نام</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* حذف حساب — گام ۱: انتخاب حساب */}
      <Dialog open={delOpen} onOpenChange={setDelOpen}>
        <DialogContent className="sm:max-w-md" dir="rtl">
          <DialogHeader className="text-right">
            <DialogTitle>حذف حساب کاری</DialogTitle>
            <DialogDescription>
              حذف حساب، همه کالاها، مشتریان، فاکتورها، انبار و صندوق آن را برای همیشه پاک می‌کند. آخرین حساب قابل حذف نیست.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            {accounts.map((a) => {
              const c = countsOf(a.id);
              return (
                <div key={a.id} className="flex items-center justify-between gap-2 rounded-xl border p-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold">
                      {a.name}
                      {a.id === activeId && <span className="mr-1.5 text-[10px] font-bold text-brand">(فعلی)</span>}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {faNum(c.products)} کالا — {faNum(c.invoices)} فاکتور
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      aria-label={`تغییر نام ${a.name}`}
                      title="تغییر نام"
                      onClick={() => openRename(a.id)}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={accounts.length <= 1}
                      className="h-8 w-8 text-danger-text disabled:text-muted-foreground"
                      aria-label={`حذف ${a.name}`}
                      title="حذف"
                      onClick={() => {
                        setDelTarget(a);
                        setDelStep(true);
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              );
            })}
            {accounts.length <= 1 && (
              <p className="text-[11px] text-muted-foreground">
                حداقل یک حساب باید بماند — آخرین حساب قابل حذف نیست.
              </p>
            )}
          </div>
          <div className="flex justify-end">
            <Button variant="outline" onClick={() => setDelOpen(false)}>بستن</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* حذف حساب — گام ۲: هشدار و پیشنهاد پشتیبان */}
      <Dialog open={delStep && delTarget !== null} onOpenChange={(o) => setDelStep(o)}>
        <DialogContent className="sm:max-w-md" dir="rtl">
          <DialogHeader className="text-right">
            <DialogTitle className="text-danger-text">حذف حساب «{delTarget?.name ?? ""}»</DialogTitle>
            <DialogDescription>
              همه داده‌های این حساب برای همیشه از بین می‌رود و قابل بازگشت نیست.
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-xl bg-warning-soft p-3 text-xs font-bold leading-relaxed text-warning">
            پیشنهاد: قبل از حذف، یک نسخه پشتیبان از این حساب دانلود کنید تا در صورت نیاز قابل بازیابی باشد.
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setDelStep(false);
                setDelTarget(null);
              }}
            >
              انصراف
            </Button>
            <Button variant="outline" className="gap-1.5" onClick={backupTargetAccount}>
              <Download className="h-4 w-4" />
              دانلود پشتیبان
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                setDelStep(false);
                setDelFinal(true);
              }}
            >
              حذف می‌کنم…
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* حذف حساب — گام ۳: تأیید نهایی */}
      <ConfirmDialog
        open={delFinal}
        onOpenChange={(o) => {
          setDelFinal(o);
          if (!o && !delStep) setDelTarget(null);
        }}
        title="تأیید نهایی حذف"
        message={`حذف حساب «${delTarget?.name ?? ""}» برای همیشه انجام شود؟ همه اطلاعات آن از بین می‌رود و این عملیات قابل بازگشت نیست.`}
        confirmLabel="حذف همیشگی"
        danger
        onConfirm={performDelete}
      />
    </>
  );
}

function CommandPalette() {
  const open = useStore((s) => s.commandOpen);
  const setOpen = useStore((s) => s.setCommandOpen);
  const setScreen = useStore((s) => s.setScreen);
  const openNewInvoice = useStore((s) => s.openNewInvoice);
  const openNewPurchase = useStore((s) => s.openNewPurchase);
  const setDark = useStore((s) => s.setDark);
  const dark = useStore((s) => s.profile.dark);

  const run = (fn: () => void) => {
    setOpen(false);
    fn();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="overflow-hidden p-0" dir="rtl">
        <Command className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-bold [&_[cmdk-group-heading]]:text-muted-foreground">
          <CommandInput placeholder="جستجوی صفحه یا فرمان..." />
          <CommandList className="max-h-80">
            <CommandEmpty>موردی یافت نشد</CommandEmpty>
            <CommandGroup heading="فرمان‌های سریع">
              <CommandItem onSelect={() => run(openNewInvoice)}>
                <Plus className="h-4 w-4" /> صدور فاکتور جدید
              </CommandItem>
              <CommandItem onSelect={() => run(openNewPurchase)}>
                <ShoppingCart className="h-4 w-4" /> ثبت فاکتور خرید
              </CommandItem>
              <CommandItem onSelect={() => run(() => setDark(!dark))}>
                {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                تغییر حالت روشن/تاریک
              </CommandItem>
            </CommandGroup>
            <CommandGroup heading="صفحه‌ها">
              {NAV.flatMap((g) => g.items).map((item) => (
                <CommandItem key={item.id} onSelect={() => run(() => setScreen(item.id))}>
                  <item.icon className="h-4 w-4" />
                  {item.label}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}

/* بنر یادآور پشتیبان‌گیری دوره‌ای — فقط وقتی پشتیبان خودکار خاموش است */
function BackupReminderBanner() {
  const profile = useStore((s) => s.profile);
  const [dismissed, setDismissed] = useState(false);
  if (profile.autoBackupMode !== "off") return null;
  if (!profile.autoBackupDays || profile.autoBackupDays <= 0) return null;
  if (dismissed) return null;
  const last = profile.lastBackupAt ?? 0;
  const daysSince = Math.floor((Date.now() - last) / 86_400_000);
  if (last > 0 && daysSince < profile.autoBackupDays) return null;
  return (
    <div className="mx-auto mt-4 flex w-full max-w-7xl items-center justify-between gap-3 rounded-xl border border-warning/40 bg-warning-soft px-4 py-2.5">
      <p className="text-xs font-bold text-warning-strong">
        {last === 0
          ? "هنوز پشتیبانی از این حساب گرفته نشده است — از داده‌هایتان نسخه پشتیبان تهیه کنید."
          : `آخرین پشتیبان ${faNum(daysSince)} روز پیش بوده است — پیشنهاد می‌شود پشتیبان جدید بگیرید.`}
      </p>
      <div className="flex shrink-0 items-center gap-1.5">
        <Button
          size="sm"
          variant="outline"
          className="h-8 text-xs"
          onClick={() => {
            try {
              downloadProBackup();
            } catch {
              toast.error("تهیه پشتیبان ممکن نشد");
            }
          }}
        >
          تهیه پشتیبان
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="h-8 text-xs text-muted-foreground"
          onClick={() => setDismissed(true)}
          aria-label="بستن یادآور پشتیبان"
        >
          بستن
        </Button>
      </div>
    </div>
  );
}

/* ورود اولیه — نام و کسب‌وکار (خودش gating را انجام می‌دهد) */

export function ProApp() {
  useThemeApplier();
  const hydrated = useStore((s) => s.hydrated);
  const accountsReady = useWorkAccounts((s) => s.hydrated);
  const activeAccountId = useWorkAccounts((s) => s.activeId);
  const screen = useStore((s) => s.screen);
  const collapsed = useStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useStore((s) => s.toggleSidebar);
  const mobileOpen = useStore((s) => s.sidebarOpen);
  const setMobileSidebar = useStore((s) => s.setMobileSidebar);
  const setCommandOpen = useStore((s) => s.setCommandOpen);
  const setDark = useStore((s) => s.setDark);
  const dark = useStore((s) => s.profile.dark);
  const openNewInvoice = useStore((s) => s.openNewInvoice);
  const autoBackupMode = useStore((s) => s.profile.autoBackupMode);
  const calendar = useStore((s) => s.profile.calendar);
  /* چیدمان همیشه راست‌به‌چپ — کل برنامه از سمت راست چیده می‌شود */
  useEffect(() => {
    document.documentElement.dir = "rtl";
    document.documentElement.lang = "fa";
    setCalendarMode(calendar);
  }, [calendar]);

  /* موتور پشتیبان‌گیری خودکار — هر ۳۰ ثانیه بازه را بررسی می‌کند */
  useEffect(() => {
    if (autoBackupMode === "off") return;
    const tick = () => {
      import("@/lib/pro/backup").then(({ runAutoBackupIfDue }) => runAutoBackupIfDue());
    };
    tick();
    const iv = window.setInterval(tick, 30_000);
    return () => window.clearInterval(iv);
  }, [autoBackupMode]);

  /* ساخت نخستین حساب کاری — بعد از آماده‌شدن هر دو حافظه */
  useEffect(() => {
    if (hydrated && accountsReady) useWorkAccounts.getState().bootstrap();
  }, [hydrated, accountsReady]);

  /* کلید میان‌بر Ctrl+K و F2 */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen(true);
      }
      if (e.key === "F2") {
        e.preventDefault();
        openNewInvoice();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setCommandOpen, openNewInvoice]);

  /* اطمینان از hydrate حتی اگر persist اجرا نشود */
  useEffect(() => {
    const t = setTimeout(() => useStore.getState().setHydrated(), 1500);
    return () => clearTimeout(t);
  }, []);

  const title = useMemo(() => SCREEN_LABEL[screen], [screen]);

  const Screen = useMemo(() => {
    switch (screen) {
      case "dashboard":
        return <DashboardScreen />;
      case "pos":
        return <PosScreen />;
      case "invoices":
        return <InvoicesScreen />;
      case "quotations":
        return <InvoicesScreen initialTab="quotation" />;
      case "purchases":
        return <PurchasesScreen />;
      case "suppliers":
        return <SuppliersScreen />;
      case "customers":
        return <CustomersScreen />;
      case "club":
        return <ClubScreen />;
      case "products":
        return <ProductsScreen />;
      case "warehouse":
        return <WarehouseScreen />;
      case "returns":
        return <ReturnsScreen />;
      case "accounting":
        return <AccountingScreen />;
      case "checks":
        return <ChecksScreen />;
      case "reports":
        return <ReportsScreen />;
      case "users":
        return <UsersScreen />;
      case "about":
        return <AboutScreen />;
      case "settings":
        return <SettingsScreen />;
      default:
        return <DashboardScreen />;
    }
  }, [screen]);

  if (!hydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <span className="animate-float-slow flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-b from-deep to-brand text-white shadow-xl shadow-primary/25">
            <Package className="h-8 w-8" />
          </span>
          <p className="text-sm font-extrabold">فروش‌یار</p>
          <p className="text-xs text-muted-foreground">در حال بارگذاری...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* سایدبار دسکتاپ */}
      <aside
        aria-label="سایدبار"
        className={cn(
          "hidden shrink-0 flex-col border-l bg-sidebar md:flex",
          collapsed ? "w-[68px]" : "w-60"
        )}
      >
        <SidebarBrand compact={collapsed} />
        <NavList compact={collapsed} />
        <div className={cn("border-t px-3 py-3", collapsed && "px-2")}>
          <div className="flex items-center justify-between gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleSidebar}
              aria-label={collapsed ? "بازکردن سایدبار" : "جمع‌کردن سایدبار"}
              className="h-8 w-8 text-muted-foreground"
            >
              {collapsed ? <PanelRightOpen className="h-4 w-4" /> : <PanelRightClose className="h-4 w-4" />}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setDark(!dark)}
              aria-label="حالت روشن/تاریک"
              className="h-8 w-8 text-muted-foreground"
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
          </div>
          {!collapsed && (
            <p className="mt-2 px-1 text-[10px] text-muted-foreground">
              نسخه {toFa(APP_VERSION)}
            </p>
          )}
        </div>
      </aside>

      {/* دراور موبایل */}
      <Sheet open={mobileOpen} onOpenChange={setMobileSidebar}>
        <SheetContent side="right" className="w-64 p-0" dir="rtl">
          <SheetHeader className="border-b p-0">
            <SheetTitle className="sr-only">ناوبری</SheetTitle>
            <SidebarBrand />
          </SheetHeader>
          <NavList />
        </SheetContent>
      </Sheet>

      {/* ستون اصلی */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* نوار بالا */}
        <header className="flex h-14 shrink-0 items-center gap-2 border-b bg-card px-3 md:px-5">
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9 md:hidden"
            onClick={() => setMobileSidebar(true)}
            aria-label="بازکردن ناوبری"
          >
            <PanelRightOpen className="h-5 w-5" />
          </Button>
          <h1 className="truncate text-sm font-extrabold md:text-base">{title}</h1>
          <span className="mr-auto hidden items-center gap-2 text-xs text-muted-foreground lg:flex">
            {faDateLong(Date.now())}
          </span>
          <div className="mr-auto flex items-center gap-1.5 lg:mr-3">
            <Button size="sm" className="h-9 gap-1.5 text-xs" onClick={openNewInvoice}>
              <Plus className="h-4 w-4" />
              فاکتور جدید
            </Button>
            {/* منوی حساب‌های کاری — در همه صفحات */}
            <AccountMenu />
          </div>
        </header>

        {/* محتوای صفحه */}
        <main className="flex-1 overflow-y-auto scroll-thin">
          <BackupReminderBanner />
          <div className="mx-auto w-full max-w-7xl p-4 md:p-6">{Screen}</div>
        </main>

        {/* نوار وضعیت — همیشه پایین */}
        <footer className="flex h-9 shrink-0 items-center justify-between gap-3 border-t bg-card px-4 text-[11px] text-muted-foreground">
          <p className="truncate">فروش‌یار — مدیریت فروش، فاکتور و انبارداری</p>
          <p className="hidden shrink-0 sm:block">{faDateLong(Date.now())}</p>
        </footer>
      </div>

      <CommandPalette />
      <OnboardingDialog key={activeAccountId} />
      <Toaster position="bottom-left" dir="rtl" richColors closeButton />
    </div>
  );
}
