"use client";

/* فروش‌یار — صفحه مشتریان
   فهرست مشتریان، مانده حساب، کارت حساب و دفتر عملیات */

import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  AlertCircle,
  BookOpen,
  Coins,
  Copy,
  FileUp,
  MapPin,
  MessageSquare,
  MoreVertical,
  Pencil,
  Plus,
  ShieldAlert,
  Trash2,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { ImportDialog } from "@/components/pro/import-dialog";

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
import { Separator } from "@/components/ui/separator";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import {
  ConfirmDialog,
  EmptyState,
  MoneyInput,
  PageHeader,
  SearchInput,
  Chip,
  SectionCard,
  StatCard,
} from "@/components/pro/ui";
import { customerLedger, customerStats, fmtMoney, type CustomerStat } from "@/lib/pro/helpers";
import { useStore } from "@/lib/pro/store";
import type { Customer, LoyaltyLevel } from "@/lib/pro/types";
import { faDate, faNum } from "@/lib/persian";
import { digitsOnly, formatSheba } from "@/lib/format";
import { cn } from "@/lib/utils";

/* ---------------- پالت نشان وفاداری ---------------- */

const LEVEL_TONE: Record<LoyaltyLevel["tone"], string> = {
  gold: "bg-warning-soft text-warning font-bold",
  silver: "bg-muted text-foreground font-bold",
  bronze: "bg-warning-soft/50 text-warning-strong font-bold",
  neutral: "bg-muted text-muted-foreground font-bold",
};

const LEDGER_DOT: Record<"invoice" | "payment" | "credit_return", string> = {
  invoice: "bg-primary",
  payment: "bg-success",
  credit_return: "bg-warning",
};

/* ---------------- فیلد ساده فرم ---------------- */

function Field({
  label,
  hint,
  className,
  children,
}: {
  label: string;
  hint?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label className="text-xs font-bold">{label}</Label>
      {children}
      {hint && <p className="text-[11px] leading-relaxed text-muted-foreground">{hint}</p>}
    </div>
  );
}

/* ---------------- صفحه اصلی ---------------- */

type CustomerFilter = "all" | "debt" | "limit";

export function CustomersScreen() {
  const profile = useStore((s) => s.profile);
  const currency = useStore((s) => s.profile.currency);
  const customers = useStore((s) => s.customers);
  const invoices = useStore((s) => s.invoices);
  const returns = useStore((s) => s.returns);
  const deleteCustomer = useStore((s) => s.deleteCustomer);

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<CustomerFilter>("all");
  const [formOpen, setFormOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [cardCustomer, setCardCustomer] = useState<Customer | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Customer | null>(null);

  const stats = useMemo(
    () => customerStats(customers, invoices, returns, profile),
    [customers, invoices, returns, profile]
  );
  const rows = useMemo(() => [...stats.values()], [stats]);

  const totals = useMemo(() => {
    let debtors = 0;
    let claims = 0;
    let limitViolations = 0;
    for (const st of rows) {
      if (st.outstanding > 0) {
        debtors += 1;
        claims += st.outstanding;
      }
      if (st.creditLimitExceeded) limitViolations += 1;
    }
    return { debtors, claims, limitViolations };
  }, [rows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((st) => {
      if (filter === "debt" && st.outstanding <= 0) return false;
      if (filter === "limit" && !st.creditLimitExceeded) return false;
      if (q && !st.customer.name.toLowerCase().includes(q) && !st.customer.phone.includes(q)) return false;
      return true;
    });
  }, [rows, search, filter]);

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="مشتریان"
        icon={Users}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" onClick={() => setImportOpen(true)}>
              <FileUp className="h-4 w-4" />
              ورود از فایل
            </Button>
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              مشتری جدید
            </Button>
          </div>
        }
      />

      {/* آمار */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard label="تعداد مشتریان" value={faNum(customers.length)} icon={Users} tone="brand" />
        <StatCard
          label="مشتریان بدهکار"
          value={faNum(totals.debtors)}
          hint="مانده حساب بیشتر از صفر"
          icon={AlertCircle}
          tone={totals.debtors > 0 ? "warning" : "neutral"}
        />
        <StatCard label="جمع مطالبات" value={fmtMoney(totals.claims, currency)} icon={Coins} tone="brand" />
        <StatCard
          label="سقف اعتبار نقض‌شده"
          value={faNum(totals.limitViolations)}
          hint="مانده بیش از سقف تعیین‌شده"
          icon={ShieldAlert}
          tone={totals.limitViolations > 0 ? "danger" : "neutral"}
        />
      </div>

      {/* جدول */}
      <SectionCard>
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="جستجو بر اساس نام یا تلفن..."
            className="w-full sm:w-72"
          />
          <div className="flex flex-wrap items-center gap-1.5">
            <Chip active={filter === "all"} onClick={() => setFilter("all")} count={rows.length}>
              همه
            </Chip>
            <Chip active={filter === "debt"} onClick={() => setFilter("debt")} count={totals.debtors}>
              بدهکار
            </Chip>
            <Chip active={filter === "limit"} onClick={() => setFilter("limit")} count={totals.limitViolations}>
              سقف نقض‌شده
            </Chip>
          </div>
        </div>

        <div className="mt-4">
          {customers.length === 0 ? (
            <EmptyState
              icon={Users}
              title="هنوز مشتری‌ای ثبت نشده"
              desc="مشتریان خود را اضافه کنید تا مانده حساب و وفاداری آن‌ها اینجا دیده شود."
              action={
                <Button onClick={openCreate}>
                  <Plus className="h-4 w-4" />
                  مشتری جدید
                </Button>
              }
            />
          ) : filtered.length === 0 ? (
            <EmptyState title="موردی یافت نشد" desc="عبارت جستجو یا فیلترها را تغییر دهید." />
          ) : (
            <div className="overflow-x-auto">
              <Table className="min-w-[860px]">
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>نام مشتری</TableHead>
                    <TableHead>تلفن</TableHead>
                    <TableHead>آدرس</TableHead>
                    <TableHead>سقف اعتبار</TableHead>
                    <TableHead>مانده حساب</TableHead>
                    <TableHead>تعداد فاکتور</TableHead>
                    <TableHead>وفاداری</TableHead>
                    <TableHead className="w-12">عملیات</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((st) => {
                    const c = st.customer;
                    const letter = c.name.trim().charAt(0) || "؟";
                    return (
                      <TableRow key={c.id} className="transition-colors hover:bg-muted/40">
                        <TableCell>
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-tint text-sm font-extrabold text-brand">
                              {letter}
                            </span>
                            <span className="text-sm font-bold">{c.name}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          {c.phone ? (
                            <span dir="ltr" className="block text-left text-sm tabular-nums text-muted-foreground">
                              {c.phone}
                            </span>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {c.address ? (
                            <span className="flex max-w-48 items-center gap-1 text-xs text-muted-foreground">
                              <MapPin className="h-3.5 w-3.5 shrink-0" />
                              <span className="truncate">{c.address}</span>
                            </span>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell className="tabular-nums text-sm">
                          {c.creditLimit > 0 ? (
                            fmtMoney(c.creditLimit, currency)
                          ) : (
                            <span className="text-xs text-muted-foreground">بدون سقف</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {st.outstanding > 0 ? (
                            <span className="text-sm font-extrabold tabular-nums text-danger-text">
                              {fmtMoney(st.outstanding, currency)}
                            </span>
                          ) : (
                            <span className="text-xs font-bold text-success">تسویه شده</span>
                          )}
                        </TableCell>
                        <TableCell className="tabular-nums text-sm">{faNum(st.invoiceCount)}</TableCell>
                        <TableCell>
                          <Badge variant="secondary" className={cn("border-transparent", LEVEL_TONE[st.level.tone])}>
                            {st.level.label}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" aria-label={`عملیات ${c.name}`}>
                                <MoreVertical className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="start" className="w-44">
                              <DropdownMenuItem onClick={() => setCardCustomer(c)}>
                                <BookOpen className="h-4 w-4" />
                                کارت حساب
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => {
                                  setEditing(c);
                                  setFormOpen(true);
                                }}
                              >
                                <Pencil className="h-4 w-4" />
                                ویرایش
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                className="text-danger-text focus:text-danger-text"
                                onClick={() => setDeleteTarget(c)}
                              >
                                <Trash2 className="h-4 w-4" />
                                حذف
                              </DropdownMenuItem>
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
        </div>
      </SectionCard>

      {/* فرم مشتری */}
      <CustomerFormDialog open={formOpen} onOpenChange={setFormOpen} customer={editing} />

      {/* کارت حساب */}
      <CustomerCardDialog
        customer={cardCustomer}
        open={cardCustomer !== null}
        onOpenChange={(o) => {
          if (!o) setCardCustomer(null);
        }}
      />

      {/* تأیید حذف مشتری */}
      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(o) => {
          if (!o) setDeleteTarget(null);
        }}
        title="حذف مشتری"
        message={
          deleteTarget
            ? `مشتری «${deleteTarget.name}» حذف می‌شود. فاکتورهای قبلی این مشتری حفظ می‌شوند.`
            : ""
        }
        onConfirm={() => {
          if (deleteTarget) {
            deleteCustomer(deleteTarget.id);
            toast.success("مشتری حذف شد");
          }
        }}
      />

      {/* ورود مشتریان از فایل اکسل/CSV */}
      <ImportDialog open={importOpen} onOpenChange={setImportOpen} kind="customers" />
    </div>
  );
}

/* ---------------- فرم ثبت / ویرایش مشتری ---------------- */

function CustomerFormDialog({
  open,
  onOpenChange,
  customer,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  customer: Customer | null;
}) {
  const addCustomer = useStore((s) => s.addCustomer);
  const updateCustomer = useStore((s) => s.updateCustomer);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [sheba, setSheba] = useState("");
  const [nationalId, setNationalId] = useState("");
  const [creditLimit, setCreditLimit] = useState(0);
  const [note, setNote] = useState("");

  const isEdit = customer !== null;

  useEffect(() => {
    if (!open) return;
    if (customer) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- ریست فرم هنگام باز شدن دیالوگ/واکنش به فلگ فروشگاه
      setName(customer.name);
      setPhone(customer.phone);
      setAddress(customer.address);
      setPostalCode(customer.postalCode);
      setSheba(customer.sheba ? formatSheba(customer.sheba) : "");
      setNationalId(customer.nationalId);
      setCreditLimit(customer.creditLimit);
      setNote(customer.note);
    } else {
      setName("");
      setPhone("");
      setAddress("");
      setPostalCode("");
      setSheba("");
      setNationalId("");
      setCreditLimit(0);
      setNote("");
    }
  }, [open, customer]);

  const save = () => {
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      toast.error("نام مشتری باید حداقل ۲ نویسه باشد");
      return;
    }
    const fields = {
      name: trimmed,
      phone: phone.trim(),
      address: address.trim(),
      postalCode: digitsOnly(postalCode).slice(0, 10),
      sheba: digitsOnly(sheba).slice(0, 24),
      nationalId: digitsOnly(nationalId).slice(0, 10),
      creditLimit,
      redeemedPoints: 0,
      note,
    };
    if (customer) {
      updateCustomer(customer.id, fields);
      toast.success("مشتری ویرایش شد");
    } else {
      addCustomer(fields);
      toast.success("مشتری ثبت شد");
    }
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{isEdit ? "ویرایش مشتری" : "مشتری جدید"}</DialogTitle>
          <DialogDescription>
            {isEdit ? "اطلاعات مشتری را به‌روزرسانی کنید." : "اطلاعات تماس و اعتباری مشتری را وارد کنید."}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="نام مشتری *" className="sm:col-span-2">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="مثلاً هایپر میدان آزادی" />
          </Field>

          <Field label="شماره تلفن">
            <Input
              dir="ltr"
              inputMode="tel"
              className="text-left tabular-nums"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="09121234567"
            />
          </Field>

          <Field label="کدپستی">
            <Input
              dir="ltr"
              inputMode="numeric"
              className="text-left tabular-nums"
              value={postalCode}
              onChange={(e) => setPostalCode(digitsOnly(e.target.value).slice(0, 10))}
              placeholder="اختیاری"
            />
          </Field>

          <Field label="آدرس دقیق" className="sm:col-span-2">
            <Textarea
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="نشانی کامل مشتری..."
              rows={3}
            />
          </Field>

          <Field label="شماره شبا" hint="۲۴ رقم پس از IR وارد می‌شود" className="sm:col-span-2">
            <Input
              dir="ltr"
              inputMode="numeric"
              className="text-left tabular-nums"
              value={sheba}
              maxLength={40}
              onChange={(e) => setSheba(digitsOnly(e.target.value).slice(0, 24))}
              onBlur={() => setSheba(digitsOnly(sheba) ? formatSheba(digitsOnly(sheba)) : "")}
              placeholder="IR __ __ __ __ __ __"
            />
          </Field>

          <Field label="کد ملی">
            <Input
              dir="ltr"
              inputMode="numeric"
              className="text-left tabular-nums"
              value={nationalId}
              onChange={(e) => setNationalId(digitsOnly(e.target.value).slice(0, 10))}
              placeholder="اختیاری"
            />
          </Field>

          <Field label="سقف اعتبار" hint="۰ = بدون سقف اعتباری">
            <MoneyInput value={creditLimit} onChange={setCreditLimit} />
          </Field>

          <Field label="توضیحات" className="sm:col-span-2">
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="یادداشت اختیاری..." rows={2} />
          </Field>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            انصراف
          </Button>
          <Button onClick={save}>{isEdit ? "ذخیره تغییرات" : "ثبت مشتری"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ---------------- کارت حساب مشتری ---------------- */

function CustomerCardDialog({
  customer,
  open,
  onOpenChange,
}: {
  customer: Customer | null;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const profile = useStore((s) => s.profile);
  const currency = useStore((s) => s.profile.currency);
  const customers = useStore((s) => s.customers);
  const invoices = useStore((s) => s.invoices);
  const returns = useStore((s) => s.returns);

  const [messageOpen, setMessageOpen] = useState(false);

  /* بستن پیام تسویه هنگام بسته‌شدن کارت حساب */
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- ریست فرم هنگام باز شدن دیالوگ/واکنش به فلگ فروشگاه
    if (!open) setMessageOpen(false);
  }, [open]);

  const stat: CustomerStat | null = useMemo(() => {
    if (!customer || !open) return null;
    return customerStats(customers, invoices, returns, profile).get(customer.id) ?? null;
  }, [customer, open, customers, invoices, returns, profile]);

  const ledger = useMemo(
    () => (customer && open ? customerLedger(customer.id, invoices, returns) : { entries: [], balance: 0 }),
    [customer, open, invoices, returns]
  );

  if (!customer) return null;

  const businessName = profile.businessName.trim() || profile.name.trim() || "ما";
  const balance = ledger.balance;
  const settleMessage =
    stat && stat.outstanding > 0
      ? `سلام؛ ${customer.name} عزیز؛\nمانده حساب شما نزد ${businessName} ${fmtMoney(stat.outstanding, currency)} است؛ لطفاً تسویه فرمایید — با تشکر`
      : "";

  const copyMessage = async () => {
    try {
      await navigator.clipboard.writeText(settleMessage);
      toast.success("کپی شد");
    } catch {
      toast.error("کپی ناموفق بود");
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>کارت حساب مشتری</DialogTitle>
            <DialogDescription>دفتر عملیات و خلاصه وضعیت مشتری</DialogDescription>
          </DialogHeader>

          {stat && (
            <div className="space-y-4">
              {/* سربرگ */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-muted/40 p-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-tint text-base font-extrabold text-brand">
                    {customer.name.trim().charAt(0) || "؟"}
                  </span>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-extrabold">{customer.name}</p>
                      <Badge variant="secondary" className={cn("border-transparent", LEVEL_TONE[stat.level.tone])}>
                        {stat.level.label}
                      </Badge>
                    </div>
                    {customer.phone && (
                      <p dir="ltr" className="mt-0.5 text-left text-xs tabular-nums text-muted-foreground">
                        {customer.phone}
                      </p>
                    )}
                  </div>
                </div>
                <div className="text-left">
                  <p className="text-[11px] text-muted-foreground">مانده حساب</p>
                  <p
                    className={cn(
                      "mt-0.5 text-xl font-extrabold tabular-nums",
                      balance > 0 ? "text-danger-text" : balance < 0 ? "text-success" : "text-foreground"
                    )}
                  >
                    {fmtMoney(balance, currency)}
                  </p>
                </div>
              </div>

              {/* هشدار سقف اعتبار */}
              {stat.creditLimitExceeded && (
                <div className="flex items-center gap-2 rounded-xl bg-danger-soft px-3 py-2.5 text-xs font-bold text-danger-text">
                  <ShieldAlert className="h-4 w-4 shrink-0" />
                  مانده حساب از سقف اعتبار تعیین‌شده ({fmtMoney(customer.creditLimit, currency)}) بیشتر شده است.
                </div>
              )}

              {/* خلاصه آمار */}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  { label: "جمع خرید", value: fmtMoney(stat.totalPurchases, currency) },
                  { label: "پرداخت‌شده", value: fmtMoney(stat.paid, currency) },
                  { label: "تعداد فاکتور", value: faNum(stat.invoiceCount) },
                  { label: "امتیاز موجود", value: faNum(stat.availablePoints) },
                ].map((box) => (
                  <div key={box.label} className="rounded-xl border p-3">
                    <p className="text-[11px] text-muted-foreground">{box.label}</p>
                    <p className="mt-1 truncate text-sm font-extrabold tabular-nums">{box.value}</p>
                  </div>
                ))}
              </div>

              <Separator />

              {/* دفتر عملیات */}
              <div>
                <p className="mb-2 text-xs font-extrabold">دفتر عملیات</p>
                {ledger.entries.length === 0 ? (
                  <p className="rounded-xl border border-dashed p-6 text-center text-xs text-muted-foreground">
                    هنوز عملیاتی برای این مشتری ثبت نشده است.
                  </p>
                ) : (
                  <div className="max-h-72 overflow-y-auto rounded-xl border">
                    <Table className="min-w-[560px]">
                      <TableHeader>
                        <TableRow className="hover:bg-transparent">
                          <TableHead>تاریخ</TableHead>
                          <TableHead>شرح</TableHead>
                          <TableHead>بدهی</TableHead>
                          <TableHead>پرداخت</TableHead>
                          <TableHead>مانده</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {ledger.entries.map((e, i) => (
                          <TableRow key={i} className="transition-colors hover:bg-muted/40">
                            <TableCell className="whitespace-nowrap text-xs tabular-nums text-muted-foreground">
                              {e.date ? faDate(e.date) : ""}
                            </TableCell>
                            <TableCell>
                              <span className="flex items-center gap-1.5 text-xs font-bold">
                                <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", LEDGER_DOT[e.kind])} />
                                {e.label}
                              </span>
                            </TableCell>
                            <TableCell>
                              {e.amount > 0 ? (
                                <span className="text-xs font-extrabold tabular-nums text-danger-text">
                                  {faNum(e.amount)}
                                </span>
                              ) : (
                                <span className="text-xs text-muted-foreground">—</span>
                              )}
                            </TableCell>
                            <TableCell>
                              {e.paid > 0 ? (
                                <span className="text-xs font-extrabold tabular-nums text-success">{faNum(e.paid)}</span>
                              ) : (
                                <span className="text-xs text-muted-foreground">—</span>
                              )}
                            </TableCell>
                            <TableCell>
                              <span
                                className={cn(
                                  "text-xs font-bold tabular-nums",
                                  e.balance > 0 ? "text-danger-text" : e.balance < 0 ? "text-success" : "text-muted-foreground"
                                )}
                              >
                                {faNum(e.balance)}
                              </span>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
                <div className="mt-2 flex items-center justify-between rounded-xl border bg-muted/40 px-3 py-2.5">
                  <span className="text-xs font-bold text-muted-foreground">مانده نهایی حساب</span>
                  <span
                    className={cn(
                      "text-sm font-extrabold tabular-nums",
                      balance > 0 ? "text-danger-text" : balance < 0 ? "text-success" : "text-foreground"
                    )}
                  >
                    {fmtMoney(balance, currency)}
                  </span>
                </div>
              </div>
            </div>
          )}

          <DialogFooter>
            {stat && stat.outstanding > 0 && (
              <Button onClick={() => setMessageOpen(true)}>
                <MessageSquare className="h-4 w-4" />
                پیام تسویه
              </Button>
            )}
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              بستن
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* پیام تسویه */}
      <Dialog open={messageOpen} onOpenChange={setMessageOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>پیام تسویه</DialogTitle>
            <DialogDescription>متن آماده ارسال برای مشتری</DialogDescription>
          </DialogHeader>
          <Textarea readOnly rows={5} value={settleMessage} className="leading-relaxed" />
          <DialogFooter>
            <Button variant="outline" onClick={() => setMessageOpen(false)}>
              بستن
            </Button>
            <Button onClick={() => void copyMessage()}>
              <Copy className="h-4 w-4" />
              کپی متن
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
