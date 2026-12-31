"use client";

/* فروش‌یار — صفحه چک‌ها و اقساط
   مدیریت چک‌های دریافتی/پرداختی (وصول، برگشت، لغو) و برنامه اقساط فروش */

import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Ban,
  CalendarClock,
  CheckCircle2,
  HandCoins,
  Info,
  Landmark,
  LayoutList,
  MoreVertical,
  Plus,
  ReceiptText,
  Search,
  Trash2,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/pro/store";
import {
  CHECK_STATUS_LABEL,
  type CheckDoc,
  type CheckKind,
  type CheckStatus,
  type InstallmentPlan,
  type Invoice,
} from "@/lib/pro/types";
import { fmtMoney, liveSales, remainingOf } from "@/lib/pro/helpers";
import { faDate, faDateLong, faNum, toEnDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  Chip,
  ConfirmDialog,
  EmptyState,
  JalaliDatePicker,
  MoneyInput,
  PageHeader,
  QtyInput,
  SearchInput,
  StatCard,
} from "@/components/pro/ui";

/* ---------------- ابزارهای محلی ---------------- */

function showNumber(n: string): string {
  if (!n) return "—";
  return /^\d+$/.test(n) ? faNum(parseInt(n, 10)) : n;
}

const KIND_LABEL: Record<CheckKind, string> = {
  received: "دریافتی",
  paid: "پرداختی",
};

const KIND_TONE: Record<CheckKind, string> = {
  received: "bg-success-soft text-success",
  paid: "bg-warning-soft text-warning",
};

/* وضعیت چک: در جریان = آبی، وصول/پرداخت = سبز، برگشتی = قرمز، لغو = خاکستری */
const STATUS_TONE: Record<CheckStatus, string> = {
  open: "bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300",
  cleared: "bg-success-soft text-success",
  bounced: "bg-danger-soft text-danger-text",
  canceled: "bg-muted text-muted-foreground",
};

const PLAN_STATUS_LABEL: Record<InstallmentPlan["status"], string> = {
  open: "در جریان",
  settled: "تسویه شده",
};

const PLAN_STATUS_TONE: Record<InstallmentPlan["status"], string> = {
  open: "bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300",
  settled: "bg-success-soft text-success",
};

function KindBadge({ kind }: { kind: CheckKind }) {
  return (
    <Badge variant="secondary" className={cn("border-transparent font-bold", KIND_TONE[kind])}>
      {KIND_LABEL[kind]}
    </Badge>
  );
}

function CheckStatusBadge({ status }: { status: CheckStatus }) {
  return (
    <Badge variant="secondary" className={cn("border-transparent font-bold", STATUS_TONE[status])}>
      {CHECK_STATUS_LABEL[status]}
    </Badge>
  );
}

function PlanStatusBadge({ status }: { status: InstallmentPlan["status"] }) {
  return (
    <Badge variant="secondary" className={cn("border-transparent font-bold", PLAN_STATUS_TONE[status])}>
      {PLAN_STATUS_LABEL[status]}
    </Badge>
  );
}

type CheckFilter = "all" | "received" | "paid" | "open" | "cleared" | "bounced";

const CHECK_FILTERS: { id: CheckFilter; label: string }[] = [
  { id: "all", label: "همه" },
  { id: "received", label: "دریافتی" },
  { id: "paid", label: "پرداختی" },
  { id: "open", label: "در جریان" },
  { id: "cleared", label: "وصول‌شده" },
  { id: "bounced", label: "برگشتی" },
];

/* ---------------- دیالوگ ثبت چک جدید ---------------- */

function NewCheckDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const customers = useStore((s) => s.customers);
  const suppliers = useStore((s) => s.suppliers);
  const accounts = useStore((s) => s.accounts);
  const addCheck = useStore((s) => s.addCheck);

  const [kind, setKind] = useState<CheckKind>("received");
  const [amount, setAmount] = useState(0);
  const [checkNumber, setCheckNumber] = useState("");
  const [bankName, setBankName] = useState("");
  const [partyId, setPartyId] = useState<string>("manual");
  const [partyName, setPartyName] = useState("");
  const [accountId, setAccountId] = useState<string>("none");
  const [issueDate, setIssueDate] = useState<number | null>(new Date().setHours(0, 0, 0, 0));
  const [dueDate, setDueDate] = useState<number | null>(null);
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!open) return;
    setKind("received");
    setAmount(0);
    setCheckNumber("");
    setBankName("");
    setPartyId(customers[0]?.id ?? "manual");
    setPartyName("");
    setAccountId("none");
    setIssueDate(new Date().setHours(0, 0, 0, 0));
    setDueDate(null);
    setNote("");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- ریست فرم هنگام باز شدن دیالوگ
  }, [open, customers]);

  const parties = kind === "received" ? customers : suppliers;
  const selectedParty = parties.find((p) => p.id === partyId);
  const resolvedName = (selectedParty?.name ?? partyName).trim();

  const submit = () => {
    if (!(amount > 0)) {
      toast.error("مبلغ چک را وارد کنید");
      return;
    }
    if (!resolvedName) {
      toast.error(
        kind === "received"
          ? "صادرکننده چک (مشتری) را انتخاب یا نام او را وارد کنید"
          : "گیرنده چک (تأمین‌کننده) را انتخاب یا نام او را وارد کنید"
      );
      return;
    }
    if (dueDate === null) {
      toast.error("تاریخ سررسید چک الزامی است");
      return;
    }
    addCheck({
      kind,
      amount: Math.round(amount),
      checkNumber: checkNumber.trim(),
      bankName: bankName.trim(),
      issueDate: issueDate ?? new Date().setHours(0, 0, 0, 0),
      dueDate,
      partyName: resolvedName,
      partyId: selectedParty ? selectedParty.id : null,
      accountId: accountId === "none" ? null : accountId,
      invoiceId: null,
      purchaseId: null,
      note: note.trim(),
    });
    toast.success(kind === "received" ? "چک دریافتی ثبت شد" : "چک پرداختی ثبت شد");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="grid gap-0 p-0 sm:max-w-xl">
        <div className="fy-scrollbar max-h-[85vh] overflow-y-auto p-6">
          <DialogHeader className="mb-4 text-right">
            <DialogTitle>ثبت چک جدید</DialogTitle>
            <DialogDescription>
              چک دریافتی از مشتری یا چک پرداختی به تأمین‌کننده را ثبت کنید؛ وضعیت اولیه «در جریان» است.
            </DialogDescription>
          </DialogHeader>

          {accounts.length === 0 && (
            <Alert className="mb-4 border-warning/40 bg-warning-soft text-warning">
              <Info className="h-4 w-4" />
              <AlertDescription className="text-xs font-bold">
                برای وصول چک ابتدا در صفحه حسابداری حساب بسازید
              </AlertDescription>
            </Alert>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label className="text-xs">نوع چک</Label>
              <Select
                value={kind}
                onValueChange={(v) => {
                  const next = v as CheckKind;
                  setKind(next);
                  setPartyId(next === "received" ? customers[0]?.id ?? "manual" : suppliers[0]?.id ?? "manual");
                  setPartyName("");
                }}
              >
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="received">چک دریافتی</SelectItem>
                  <SelectItem value="paid">چک پرداختی</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">مبلغ چک</Label>
              <MoneyInput value={amount} onChange={setAmount} className="h-9 text-xs" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">شماره چک</Label>
              <Input
                value={checkNumber}
                onChange={(e) => setCheckNumber(e.target.value)}
                placeholder="مثلاً ۱۲۳۴۵۶"
                className="h-9 text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">بانک</Label>
              <Input
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder="مثلاً ملت"
                className="h-9 text-xs"
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label className="text-xs">
                {kind === "received" ? "صادرکننده چک (مشتری)" : "گیرنده چک (تأمین‌کننده)"}
              </Label>
              <Select
                value={partyId}
                onValueChange={(v) => {
                  setPartyId(v);
                  if (v === "manual") setPartyName("");
                }}
              >
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {parties.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                  <SelectItem value="manual">سایر — ورود دستی نام</SelectItem>
                </SelectContent>
              </Select>
              {partyId === "manual" && (
                <Input
                  value={partyName}
                  onChange={(e) => setPartyName(e.target.value)}
                  placeholder="نام طرف حساب را وارد کنید"
                  className="h-9 text-xs"
                />
              )}
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">تاریخ صدور</Label>
              <JalaliDatePicker value={issueDate} onChange={setIssueDate} className="h-9 text-xs" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">تاریخ سررسید (الزامی)</Label>
              <JalaliDatePicker value={dueDate} onChange={setDueDate} className="h-9 text-xs" />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label className="text-xs">حساب وصول / پرداخت (اختیاری)</Label>
              <Select value={accountId} onValueChange={setAccountId}>
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">بدون حساب</SelectItem>
                  {accounts.map((a) => (
                    <SelectItem key={a.id} value={a.id}>
                      {a.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label className="text-xs">توضیح</Label>
              <Textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={2}
                placeholder="مثلاً چک بابت پیش‌پرداخت قرارداد"
                className="text-xs"
              />
            </div>
          </div>

          <DialogFooter className="mt-4 gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              انصراف
            </Button>
            <Button className="gap-1.5" onClick={submit}>
              <Plus className="h-4 w-4" />
              ثبت چک
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ---------------- دیالوگ برنامه اقساط جدید ---------------- */

function NewPlanDialog({
  open,
  onOpenChange,
  eligible,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  eligible: Invoice[];
}) {
  const currency = useStore((s) => s.profile.currency);
  const createInstallmentPlan = useStore((s) => s.createInstallmentPlan);

  const [invoiceId, setInvoiceId] = useState<string>(eligible[0]?.id ?? "");
  const [count, setCount] = useState(2);
  const [firstDueDate, setFirstDueDate] = useState<number | null>(null);
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!open) return;
    setInvoiceId(eligible[0]?.id ?? "");
    setCount(2);
    setFirstDueDate(null);
    setNote("");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- ریست فرم هنگام باز شدن دیالوگ
  }, [open, eligible]);

  const selected = eligible.find((i) => i.id === invoiceId);
  const selectedRemaining = selected ? Math.round(remainingOf(selected)) : 0;

  const submit = () => {
    if (!invoiceId) {
      toast.error("فاکتور فروش را انتخاب کنید");
      return;
    }
    if (count < 2) {
      toast.error("تعداد اقساط باید حداقل ۲ باشد");
      return;
    }
    if (firstDueDate === null) {
      toast.error("تاریخ سررسید قسط اول الزامی است");
      return;
    }
    const res = createInstallmentPlan({ invoiceId, count, firstDueDate, note: note.trim() });
    if (res.ok) {
      toast.success("برنامه اقساط ثبت شد");
      onOpenChange(false);
    } else {
      toast.error(res.error ?? "ثبت برنامه اقساط انجام نشد");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="grid gap-0 p-0 sm:max-w-xl">
        <div className="fy-scrollbar max-h-[85vh] overflow-y-auto p-6">
          <DialogHeader className="mb-4 text-right">
            <DialogTitle>برنامه اقساط جدید</DialogTitle>
            <DialogDescription>
              مانده یک فاکتور فروش را به اقساط ماهانه تقسیم کنید؛ سررسید هر قسط ۳۰ روز پس از قسط قبل است.
            </DialogDescription>
          </DialogHeader>

          {eligible.length === 0 ? (
            <EmptyState
              icon={ReceiptText}
              title="فاکتور واجد شرایطی وجود ندارد"
              desc="برنامه اقساط به فاکتور فروش با مانده بدهی متصل می‌شود و هر فاکتور فقط یک برنامه می‌تواند داشته باشد."
              action={
                <Button variant="outline" onClick={() => onOpenChange(false)}>
                  بستن
                </Button>
              }
            />
          ) : (
            <>
              <div className="grid gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">فاکتور فروش (دارای مانده بدهی)</Label>
                  <Select value={invoiceId} onValueChange={setInvoiceId}>
                    <SelectTrigger className="h-9 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {eligible.map((inv) => (
                        <SelectItem key={inv.id} value={inv.id}>
                          {`فاکتور ${showNumber(inv.number)} — ${inv.customerName?.trim() || "مشتری عمومی"} — مانده ${fmtMoney(remainingOf(inv), currency)}`}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label className="text-xs">تعداد اقساط (حداقل ۲)</Label>
                    <QtyInput value={count} onChange={setCount} min={2} className="text-xs" />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">سررسید قسط اول</Label>
                    <JalaliDatePicker value={firstDueDate} onChange={setFirstDueDate} className="h-9 text-xs" />
                  </div>
                </div>
                {selected && (
                  <p className="rounded-xl border bg-muted/50 px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
                    مانده قابل تقسیط:{" "}
                    <span className="font-extrabold text-foreground">{fmtMoney(selectedRemaining, currency)}</span>
                    {count >= 2 && (
                      <>
                        {" — "}
                        مبلغ هر قسط:{" "}
                        <span className="font-extrabold text-foreground">
                          {fmtMoney(Math.ceil(selectedRemaining / count), currency)}
                        </span>
                      </>
                    )}
                  </p>
                )}
                <div className="space-y-1.5">
                  <Label className="text-xs">توضیح</Label>
                  <Textarea
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    rows={2}
                    placeholder="مثلاً توافق فروش اقساطی با مشتری"
                    className="text-xs"
                  />
                </div>
              </div>

              <DialogFooter className="mt-4 gap-2">
                <Button variant="outline" onClick={() => onOpenChange(false)}>
                  انصراف
                </Button>
                <Button className="gap-1.5" onClick={submit}>
                  <Plus className="h-4 w-4" />
                  ثبت برنامه
                </Button>
              </DialogFooter>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ---------------- دیالوگ دریافت قسط ---------------- */

function PayInstallmentDialog({
  plan,
  onOpenChange,
}: {
  plan: InstallmentPlan | null;
  onOpenChange: (o: boolean) => void;
}) {
  const accounts = useStore((s) => s.accounts);
  const currency = useStore((s) => s.profile.currency);
  const payInstallment = useStore((s) => s.payInstallment);

  const [amount, setAmount] = useState(0);
  const [accountId, setAccountId] = useState<string>("none");

  useEffect(() => {
    if (!plan) return;
    const remaining = Math.max(0, plan.total - plan.paidAmount);
    setAmount(Math.min(plan.perAmount, remaining));
    setAccountId(accounts[0]?.id ?? "none");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- ریست فرم هنگام باز شدن دیالوگ
  }, [plan, accounts]);

  if (!plan) return null;

  const remaining = Math.max(0, plan.total - plan.paidAmount);
  const nextIdx = Math.min(plan.count - 1, Math.floor(plan.paidAmount / Math.max(1, plan.perAmount)));
  const nextDue = plan.dueDates[nextIdx];

  const submit = (amt: number) => {
    const value = Math.min(Math.round(amt), remaining);
    if (!(value > 0)) {
      toast.error("مبلغ دریافت باید بیشتر از صفر باشد");
      return;
    }
    const res = payInstallment(plan.id, value, accountId === "none" ? null : accountId);
    if (res.ok) {
      toast.success("دریافت قسط ثبت شد و در صندوق ثبت گردید");
      onOpenChange(false);
    } else {
      toast.error(res.error ?? "ثبت دریافت قسط انجام نشد");
    }
  };

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="grid gap-0 p-0 sm:max-w-md">
        <div className="fy-scrollbar max-h-[85vh] overflow-y-auto p-6">
          <DialogHeader className="mb-4 text-right">
            <DialogTitle>دریافت قسط — برنامه {showNumber(plan.number)}</DialogTitle>
            <DialogDescription>
              {nextDue !== undefined
                ? `سررسید قسط بعد: ${faDateLong(nextDue)}`
                : "همه اقساط این برنامه دریافت شده است."}
            </DialogDescription>
          </DialogHeader>

          <div className="mb-4 grid grid-cols-3 gap-2 rounded-2xl border bg-muted/50 p-3 text-center">
            <div>
              <p className="text-[11px] text-muted-foreground">مبلغ کل</p>
              <p className="mt-1 text-xs font-extrabold tabular-nums">{fmtMoney(plan.total, currency)}</p>
            </div>
            <div>
              <p className="text-[11px] text-muted-foreground">پرداخت‌شده</p>
              <p className="mt-1 text-xs font-extrabold tabular-nums text-success">
                {fmtMoney(plan.paidAmount, currency)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-muted-foreground">مانده</p>
              <p className={cn("mt-1 text-xs font-extrabold tabular-nums", remaining > 0 ? "text-warning" : "text-success")}>
                {fmtMoney(remaining, currency)}
              </p>
            </div>
          </div>

          <div className="grid gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">مبلغ دریافت</Label>
              <MoneyInput value={amount} onChange={setAmount} className="text-xs" />
              {remaining > 0 && plan.perAmount > 0 && plan.perAmount !== remaining && (
                <p className="text-[10px] text-muted-foreground">
                  مبلغ هر قسط {fmtMoney(plan.perAmount, currency)} — حداکثر تا مانده {fmtMoney(remaining, currency)}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">حساب دریافت</Label>
              <Select value={accountId} onValueChange={setAccountId}>
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">بدون حساب</SelectItem>
                  {accounts.map((a) => (
                    <SelectItem key={a.id} value={a.id}>
                      {a.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter className="mt-4 gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              انصراف
            </Button>
            {remaining > 0 && plan.perAmount !== remaining && (
              <Button
                variant="secondary"
                className="gap-1.5"
                onClick={() => submit(remaining)}
              >
                دریافت کامل مانده
              </Button>
            )}
            <Button className="gap-1.5" onClick={() => submit(amount)}>
              <HandCoins className="h-4 w-4" />
              ثبت دریافت
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ---------------- صفحه اصلی چک‌ها و اقساط ---------------- */

type ConfirmType = "bounced" | "canceled" | "deleteCheck" | "deletePlan";

interface ConfirmTarget {
  type: ConfirmType;
  check?: CheckDoc;
  plan?: InstallmentPlan;
}

export function ChecksScreen() {
  const checks = useStore((s) => s.checks);
  const installments = useStore((s) => s.installments);
  const invoices = useStore((s) => s.invoices);
  const currency = useStore((s) => s.profile.currency);
  const setCheckStatus = useStore((s) => s.setCheckStatus);
  const deleteCheck = useStore((s) => s.deleteCheck);
  const deleteInstallmentPlan = useStore((s) => s.deleteInstallmentPlan);

  const [tab, setTab] = useState<"checks" | "installments">("checks");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<CheckFilter>("all");

  const [newCheckOpen, setNewCheckOpen] = useState(false);
  const [newPlanOpen, setNewPlanOpen] = useState(false);
  const [payPlan, setPayPlan] = useState<InstallmentPlan | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<ConfirmTarget | null>(null);

  const todayStart = new Date().setHours(0, 0, 0, 0);

  /* ---- کارت‌های آماری ---- */
  const stats = useMemo(() => {
    let receivedOpen = 0;
    let receivedCount = 0;
    let paidOpen = 0;
    let paidCount = 0;
    let instRemaining = 0;
    let instOpenCount = 0;
    for (const c of checks) {
      if (c.status !== "open") continue;
      if (c.kind === "received") {
        receivedOpen += c.amount;
        receivedCount += 1;
      } else {
        paidOpen += c.amount;
        paidCount += 1;
      }
    }
    for (const p of installments) {
      if (p.status !== "open") continue;
      instRemaining += Math.max(0, p.total - p.paidAmount);
      instOpenCount += 1;
    }
    return { receivedOpen, receivedCount, paidOpen, paidCount, instRemaining, instOpenCount };
  }, [checks, installments]);

  /* ---- چک‌ها: مرتب‌سازی، فیلتر، جستجو ---- */
  const sortedChecks = useMemo(
    () => [...checks].sort((a, b) => a.dueDate - b.dueDate || b.createdAt - a.createdAt),
    [checks]
  );

  const filterCounts = useMemo(() => {
    const c: Record<CheckFilter, number> = { all: checks.length, received: 0, paid: 0, open: 0, cleared: 0, bounced: 0 };
    for (const chk of checks) {
      c[chk.kind] += 1;
      if (chk.status === "open" || chk.status === "cleared" || chk.status === "bounced") c[chk.status] += 1;
    }
    return c;
  }, [checks]);

  const visibleChecks = useMemo(() => {
    const q = toEnDigits(search).trim();
    let list = sortedChecks;
    if (filter === "received" || filter === "paid") list = list.filter((c) => c.kind === filter);
    else if (filter !== "all") list = list.filter((c) => c.status === filter);
    if (q) {
      list = list.filter(
        (c) =>
          c.partyName.includes(q) ||
          toEnDigits(c.checkNumber).includes(q) ||
          c.bankName.includes(q)
      );
    }
    return list;
  }, [sortedChecks, filter, search]);

  /* ---- اقساط: فاکتورهای واجد شرایط و برنامه‌های مرتب ---- */
  const eligibleInvoices = useMemo(() => {
    const taken = new Set(installments.map((p) => p.invoiceId));
    return liveSales(invoices)
      .filter((inv) => remainingOf(inv) > 0 && !taken.has(inv.id))
      .sort((a, b) => b.issueDate - a.issueDate);
  }, [invoices, installments]);

  const sortedPlans = useMemo(
    () =>
      [...installments].sort((a, b) => {
        if (a.status !== b.status) return a.status === "open" ? -1 : 1;
        return b.createdAt - a.createdAt;
      }),
    [installments]
  );

  /* ---- عملیات چک ---- */
  const clearCheck = (c: CheckDoc) => {
    const res = setCheckStatus(c.id, "cleared");
    if (res.ok) {
      toast.success(c.kind === "received" ? "چک وصول و در صندوق ثبت شد" : "پرداخت چک در صندوق ثبت شد");
    } else {
      toast.error(res.error ?? "عملیات انجام نشد");
    }
  };

  const runConfirm = () => {
    if (!confirmTarget) return;
    if (confirmTarget.type === "deletePlan" && confirmTarget.plan) {
      const res = deleteInstallmentPlan(confirmTarget.plan.id);
      if (res.ok) toast.success("برنامه اقساط حذف شد");
      else toast.error(res.error ?? "حذف برنامه انجام نشد");
    }
    if (confirmTarget.check) {
      if (confirmTarget.type === "bounced" || confirmTarget.type === "canceled") {
        const res = setCheckStatus(confirmTarget.check.id, confirmTarget.type);
        if (res.ok) {
          toast.success(confirmTarget.type === "bounced" ? "برگشت چک ثبت شد" : "چک لغو شد");
        } else {
          toast.error(res.error ?? "عملیات انجام نشد");
        }
      }
      if (confirmTarget.type === "deleteCheck") {
        const res = deleteCheck(confirmTarget.check.id);
        if (res.ok) toast.success("چک حذف شد");
        else toast.error(res.error ?? "حذف چک انجام نشد");
      }
    }
  };

  const confirmText = useMemo(() => {
    if (!confirmTarget) return { title: "", message: "", label: "تأیید" };
    if (confirmTarget.type === "deletePlan" && confirmTarget.plan) {
      return {
        title: `حذف برنامه اقساط ${showNumber(confirmTarget.plan.number)}`,
        message: "برنامه اقساط و همه سررسیدهای آن حذف می‌شود؛ این عملیات قابل بازگشت نیست.",
        label: "حذف",
      };
    }
    const num = confirmTarget.check ? showNumber(confirmTarget.check.number) : "";
    if (confirmTarget.type === "bounced") {
      return {
        title: `ثبت برگشت چک ${num}`,
        message: "چک به‌عنوان برگشتی ثبت می‌شود و در گزارش‌ها و یادآورها برگشتی درج می‌شود.",
        label: "ثبت برگشت",
      };
    }
    if (confirmTarget.type === "canceled") {
      return {
        title: `لغو چک ${num}`,
        message: "چک لغو‌شده از چک‌های در جریان خارج می‌شود؛ این عملیات قابل بازگشت نیست.",
        label: "لغو چک",
      };
    }
    return {
      title: `حذف چک ${num}`,
      message: "چک به‌طور کامل حذف می‌شود؛ تراکنش‌های صندوق مرتبط با آن نیز پاک می‌شود.",
      label: "حذف",
    };
  }, [confirmTarget]);

  return (
    <div>
      <PageHeader
        title="چک‌ها و اقساط"
        subtitle="مدیریت چک‌های دریافتی و پرداختی و برنامه اقساط فروش"
        icon={Landmark}
        actions={
          tab === "checks" ? (
            <Button className="gap-1.5" onClick={() => setNewCheckOpen(true)}>
              <Plus className="h-4 w-4" />
              ثبت چک جدید
            </Button>
          ) : (
            <Button className="gap-1.5" onClick={() => setNewPlanOpen(true)}>
              <Plus className="h-4 w-4" />
              برنامه اقساط جدید
            </Button>
          )
        }
      />

      {/* کارت‌های آماری */}
      <div className="mb-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="چک‌های در جریان دریافتی"
          value={fmtMoney(stats.receivedOpen, currency)}
          hint={`${faNum(stats.receivedCount)} چک در جریان`}
          icon={ArrowDownLeft}
          tone="success"
        />
        <StatCard
          label="چک‌های در جریان پرداختی"
          value={fmtMoney(stats.paidOpen, currency)}
          hint={`${faNum(stats.paidCount)} چک در جریان`}
          icon={ArrowUpRight}
          tone="warning"
        />
        <StatCard
          label="مانده اقساط"
          value={fmtMoney(stats.instRemaining, currency)}
          hint={`${faNum(stats.instOpenCount)} برنامه در جریان`}
          icon={HandCoins}
          tone="brand"
        />
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as "checks" | "installments")}>
        <TabsList className="mb-4 grid h-10 w-full grid-cols-2 sm:w-80">
          <TabsTrigger value="checks" className="text-xs font-bold">چک‌ها</TabsTrigger>
          <TabsTrigger value="installments" className="text-xs font-bold">اقساط</TabsTrigger>
        </TabsList>

        {/* ================= تب چک‌ها ================= */}
        <TabsContent value="checks" className="mt-0 flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="جستجوی شماره چک، بانک یا طرف حساب..."
              className="w-full sm:w-72"
            />
            <div className="flex flex-wrap items-center gap-1.5">
              {CHECK_FILTERS.map((f) => (
                <Chip key={f.id} active={filter === f.id} onClick={() => setFilter(f.id)} count={filterCounts[f.id]}>
                  {f.label}
                </Chip>
              ))}
            </div>
          </div>

          {checks.length === 0 ? (
            <EmptyState
              icon={Landmark}
              title="هنوز چکی ثبت نشده است"
              desc="چک‌های دریافتی از مشتریان و پرداختی به تأمین‌کنندگان را اینجا ثبت و پیگیری کنید."
              action={
                <Button onClick={() => setNewCheckOpen(true)} className="gap-1.5">
                  <Plus className="h-4 w-4" />
                  ثبت چک جدید
                </Button>
              }
            />
          ) : visibleChecks.length === 0 ? (
            <EmptyState
              icon={Search}
              title="نتیجه‌ای یافت نشد"
              desc="عبارت جستجو یا فیلترها را تغییر دهید."
            />
          ) : (
            <div className="overflow-x-auto rounded-2xl border bg-card">
              <Table className="min-w-[1050px]">
                <TableHeader>
                  <TableRow className="bg-muted/50 hover:bg-muted/50">
                    <TableHead className="text-right">شماره</TableHead>
                    <TableHead className="text-right">نوع</TableHead>
                    <TableHead className="text-right">مبلغ</TableHead>
                    <TableHead className="text-right">شماره چک</TableHead>
                    <TableHead className="text-right">بانک</TableHead>
                    <TableHead className="text-right">طرف حساب</TableHead>
                    <TableHead className="text-right">تاریخ سررسید</TableHead>
                    <TableHead className="text-right">وضعیت</TableHead>
                    <TableHead className="text-center">عملیات</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleChecks.map((c) => {
                    const overdue = c.status === "open" && c.dueDate < todayStart;
                    return (
                      <TableRow key={c.id} className="transition-colors hover:bg-muted/40">
                        <TableCell className="font-extrabold text-brand">{showNumber(c.number)}</TableCell>
                        <TableCell>
                          <KindBadge kind={c.kind} />
                        </TableCell>
                        <TableCell className="text-xs font-extrabold tabular-nums">{fmtMoney(c.amount, currency)}</TableCell>
                        <TableCell className="text-xs tabular-nums">{showNumber(c.checkNumber)}</TableCell>
                        <TableCell>
                          <p className="max-w-32 truncate text-xs">{c.bankName || "—"}</p>
                        </TableCell>
                        <TableCell>
                          <p className="max-w-40 truncate text-xs font-bold">{c.partyName || "—"}</p>
                        </TableCell>
                        <TableCell>
                          <p className={cn("text-xs tabular-nums", overdue && "font-bold text-danger-text")}>
                            {faDate(c.dueDate)}
                          </p>
                          {overdue && (
                            <span className="mt-1 inline-block rounded-full bg-danger-soft px-2 py-0.5 text-[10px] font-bold text-danger-text">
                              سررسید گذشته
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          <CheckStatusBadge status={c.status} />
                        </TableCell>
                        <TableCell className="text-center">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                aria-label={`عملیات چک ${showNumber(c.number)}`}
                              >
                                <MoreVertical className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="start" className="w-44 text-xs">
                              {c.status === "open" && (
                                <>
                                  <DropdownMenuItem onClick={() => clearCheck(c)}>
                                    <CheckCircle2 className="h-4 w-4" />
                                    {c.kind === "received" ? "ثبت وصول" : "ثبت پرداخت"}
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() => setConfirmTarget({ type: "bounced", check: c })}
                                  >
                                    <XCircle className="h-4 w-4" />
                                    ثبت برگشت
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() => setConfirmTarget({ type: "canceled", check: c })}
                                  >
                                    <Ban className="h-4 w-4" />
                                    لغو چک
                                  </DropdownMenuItem>
                                </>
                              )}
                              {(c.status === "open" || c.status === "canceled") && (
                                <>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem
                                    variant="destructive"
                                    onClick={() => setConfirmTarget({ type: "deleteCheck", check: c })}
                                  >
                                    <Trash2 className="h-4 w-4" />
                                    حذف
                                  </DropdownMenuItem>
                                </>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>

        {/* ================= تب اقساط ================= */}
        <TabsContent value="installments" className="mt-0 flex flex-col gap-4">
          {installments.length === 0 ? (
            <EmptyState
              icon={LayoutList}
              title="هنوز برنامه اقساطی ثبت نشده است"
              desc="برای فروش‌های نسیه، مانده فاکتور را به اقساط ماهانه تقسیم کنید و دریافت هر قسط را پیگیری کنید."
              action={
                <Button onClick={() => setNewPlanOpen(true)} className="gap-1.5">
                  <Plus className="h-4 w-4" />
                  برنامه اقساط جدید
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 xl:grid-cols-3">
              {sortedPlans.map((p) => {
                const remaining = Math.max(0, p.total - p.paidAmount);
                const pct = p.total > 0 ? Math.min(100, Math.round((p.paidAmount / p.total) * 100)) : 0;
                const nextIdx = Math.min(p.count - 1, Math.floor(p.paidAmount / Math.max(1, p.perAmount)));
                const nextDue = p.status === "open" ? p.dueDates[nextIdx] : undefined;
                const overdue = nextDue !== undefined && nextDue < todayStart;
                return (
                  <div key={p.id} className="flex flex-col gap-3 rounded-2xl border bg-card p-4">
                    {/* سربرگ کارت */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-extrabold text-brand">برنامه {showNumber(p.number)}</p>
                        <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                          فاکتور {showNumber(p.invoiceNumber)} — {p.customerName?.trim() || "مشتری عمومی"}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <PlanStatusBadge status={p.status} />
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`عملیات برنامه ${showNumber(p.number)}`}>
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="start" className="w-44 text-xs">
                            {p.status === "open" && (
                              <DropdownMenuItem onClick={() => setPayPlan(p)}>
                                <HandCoins className="h-4 w-4" />
                                دریافت قسط
                              </DropdownMenuItem>
                            )}
                            {p.paidAmount === 0 && (
                              <>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  variant="destructive"
                                  onClick={() => setConfirmTarget({ type: "deletePlan", plan: p })}
                                >
                                  <Trash2 className="h-4 w-4" />
                                  حذف برنامه
                                </DropdownMenuItem>
                              </>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>

                    {/* مبالغ */}
                    <div className="grid grid-cols-3 gap-2 rounded-xl border bg-muted/40 p-2.5 text-center">
                      <div>
                        <p className="text-[10px] text-muted-foreground">مبلغ کل</p>
                        <p className="mt-0.5 text-[11px] font-extrabold tabular-nums">{fmtMoney(p.total, currency)}</p>
                      </div>
                      <div>
                        <p className="text-[10px] text-muted-foreground">پرداخت‌شده</p>
                        <p className="mt-0.5 text-[11px] font-extrabold tabular-nums text-success">
                          {fmtMoney(p.paidAmount, currency)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-muted-foreground">مانده</p>
                        <p className={cn("mt-0.5 text-[11px] font-extrabold tabular-nums", remaining > 0 ? "text-warning" : "text-success")}>
                          {fmtMoney(remaining, currency)}
                        </p>
                      </div>
                    </div>

                    {/* نوار پیشرفت */}
                    <div>
                      <div className="mb-1 flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
                        <span className="font-bold">{faNum(pct)}٪ پرداخت‌شده</span>
                        <span>
                          {faNum(p.count)} قسط — هر قسط {fmtMoney(p.perAmount, currency)}
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-muted">
                        <div
                          className={cn("h-full rounded-full transition-all", pct >= 100 ? "bg-success" : "bg-primary")}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    {/* سررسید قسط بعد */}
                    <div className="flex items-center justify-between gap-2 border-t pt-2.5">
                      <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                        <CalendarClock className="h-3.5 w-3.5" />
                        سررسید قسط بعد
                      </span>
                      {nextDue !== undefined ? (
                        <span className={cn("text-xs font-bold tabular-nums", overdue && "text-danger-text")}>
                          {faDate(nextDue)}
                          {overdue && " (گذشته)"}
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </div>

                    {p.note && <p className="text-[11px] leading-relaxed text-muted-foreground">{p.note}</p>}
                  </div>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* دیالوگ ثبت چک */}
      <NewCheckDialog open={newCheckOpen} onOpenChange={setNewCheckOpen} />

      {/* دیالوگ برنامه اقساط جدید */}
      <NewPlanDialog open={newPlanOpen} onOpenChange={setNewPlanOpen} eligible={eligibleInvoices} />

      {/* دیالوگ دریافت قسط */}
      <PayInstallmentDialog plan={payPlan} onOpenChange={(o) => { if (!o) setPayPlan(null); }} />

      {/* تأیید عملیات (برگشت / لغو / حذف) */}
      <ConfirmDialog
        open={confirmTarget !== null}
        onOpenChange={(o) => { if (!o) setConfirmTarget(null); }}
        title={confirmText.title}
        message={confirmText.message}
        confirmLabel={confirmText.label}
        onConfirm={runConfirm}
      />
    </div>
  );
}
