"use client";

/* فروش‌یار پرو — ماژول تأمین‌کنندگان
   دفتر تأمین‌کنندگان همراه با آمار خرید، بدهی و جزئیات حساب */

import { useMemo, useState } from "react";
import {
  Coins,
  Eye,
  Pencil,
  Plus,
  Trash2,
  Truck,
  Users,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/pro/store";
import { docTotals, fmtMoney, paidTotal } from "@/lib/pro/helpers";
import type { Purchase, Supplier } from "@/lib/pro/types";
import { faDate, faNum } from "@/lib/persian";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Chip, ConfirmDialog, EmptyState, PageHeader, SearchInput, StatCard } from "@/components/pro/ui";

/* ---------------- محاسبه جمع اسناد خرید ----------------
   بهای واحد خرید (unitCost) در ساختار DocLike جای unitPrice می‌نشیند
   تا جمع خرید و مانده بدهی هر تأمین‌کننده دقیق محاسبه شود */

type PurchaseTotalsInput = Pick<
  Purchase,
  "items" | "discountType" | "discountValue" | "taxEnabled" | "taxRate" | "shipping"
>;

function purchaseDocTotals(p: PurchaseTotalsInput) {
  return docTotals({
    items: p.items.map((it) => ({ qty: it.qty, unitPrice: it.unitCost, total: it.total })),
    discountType: p.discountType,
    discountValue: p.discountValue,
    taxEnabled: p.taxEnabled,
    taxRate: p.taxRate,
    shipping: p.shipping,
  });
}

function purchaseRemainingOf(p: PurchaseTotalsInput & { payments: { amount: number }[] }) {
  return Math.max(0, purchaseDocTotals(p).total - paidTotal(p));
}

interface SupplierRow {
  supplier: Supplier;
  purchaseCount: number;
  totalPurchases: number;
  paid: number;
  payable: number;
  lastPurchase: number | null;
}

function buildSupplierRows(suppliers: Supplier[], purchases: Purchase[]): Map<string, SupplierRow> {
  const map = new Map<string, SupplierRow>();
  for (const sp of suppliers) {
    map.set(sp.id, {
      supplier: sp,
      purchaseCount: 0,
      totalPurchases: 0,
      paid: 0,
      payable: 0,
      lastPurchase: null,
    });
  }
  for (const p of purchases) {
    if (!p.supplierId) continue;
    const row = map.get(p.supplierId);
    if (!row) continue;
    row.purchaseCount += 1;
    row.totalPurchases += purchaseDocTotals(p).total;
    row.paid += paidTotal(p);
    row.payable += purchaseRemainingOf(p);
    if (row.lastPurchase === null || p.issueDate > row.lastPurchase) row.lastPurchase = p.issueDate;
  }
  return map;
}

export function SuppliersScreen() {
  const suppliers = useStore((s) => s.suppliers);
  const purchases = useStore((s) => s.purchases);
  const currency = useStore((s) => s.profile.currency);
  const addSupplier = useStore((s) => s.addSupplier);
  const updateSupplier = useStore((s) => s.updateSupplier);
  const deleteSupplier = useStore((s) => s.deleteSupplier);

  const [query, setQuery] = useState("");
  const [chip, setChip] = useState<"all" | "debt">("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [sheba, setSheba] = useState("");
  const [note, setNote] = useState("");
  const [detailTargetId, setDetailTargetId] = useState<string | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const stats = useMemo(() => buildSupplierRows(suppliers, purchases), [suppliers, purchases]);

  const detailTarget = useMemo(
    () => suppliers.find((s) => s.id === detailTargetId) ?? null,
    [suppliers, detailTargetId]
  );
  const deleteTarget = useMemo(
    () => suppliers.find((s) => s.id === deleteTargetId) ?? null,
    [suppliers, deleteTargetId]
  );

  const detailPurchases = useMemo(() => {
    if (!detailTarget) return [];
    return purchases
      .filter((p) => p.supplierId === detailTarget.id)
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [purchases, detailTarget]);

  const debtorsCount = useMemo(() => {
    let count = 0;
    let totalDebt = 0;
    for (const st of stats.values()) {
      if (st.payable > 0) {
        count += 1;
        totalDebt += st.payable;
      }
    }
    return { count, totalDebt };
  }, [stats]);

  const filtered = useMemo(() => {
    const q = query.trim();
    return [...suppliers]
      .filter((s) => {
        if (chip === "debt") {
          const st = stats.get(s.id);
          if (!st || st.payable <= 0) return false;
        }
        if (!q) return true;
        return s.name.includes(q) || s.phone.includes(q);
      })
      .sort((a, b) => a.name.localeCompare(b.name, "fa"));
  }, [suppliers, query, chip, stats]);

  const openAdd = () => {
    setEditing(null);
    setName("");
    setPhone("");
    setAddress("");
    setSheba("");
    setNote("");
    setFormOpen(true);
  };

  const openEdit = (s: Supplier) => {
    setEditing(s);
    setName(s.name);
    setPhone(s.phone);
    setAddress(s.address);
    setSheba(s.sheba.replace(/^IR/i, ""));
    setNote(s.note);
    setFormOpen(true);
  };

  const save = () => {
    if (name.trim().length < 2) {
      toast.error("نام تأمین‌کننده باید حداقل ۲ نویسه باشد");
      return;
    }
    const payload = {
      name: name.trim(),
      phone: phone.trim(),
      address: address.trim(),
      sheba: sheba ? `IR${sheba}` : "",
      note: note.trim(),
    };
    if (editing) {
      updateSupplier(editing.id, payload);
      toast.success(`اطلاعات «${payload.name}» به‌روزرسانی شد`);
    } else {
      addSupplier(payload);
      toast.success(`تأمین‌کننده «${payload.name}» ثبت شد`);
    }
    setFormOpen(false);
  };

  return (
    <div>
      <PageHeader
        title="تأمین‌کنندگان"
        icon={Truck}
        actions={
          <Button onClick={openAdd} className="gap-1.5">
            <Plus className="h-4 w-4" />
            تأمین‌کننده جدید
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="تعداد تأمین‌کننده"
          value={faNum(suppliers.length)}
          hint="دفتر تأمین‌کنندگان فروشگاه"
          icon={Users}
          tone="brand"
        />
        <StatCard
          label="بدهکاران"
          value={faNum(debtorsCount.count)}
          hint="تأمین‌کنندگان با مانده بدهی"
          icon={Wallet}
          tone={debtorsCount.count > 0 ? "warning" : "neutral"}
        />
        <StatCard
          label="مانده بدهی جمع"
          value={fmtMoney(debtorsCount.totalDebt, currency)}
          icon={Coins}
          tone={debtorsCount.totalDebt > 0 ? "danger" : "neutral"}
        />
        <StatCard
          label="جمع کل خرید"
          value={fmtMoney(
            [...stats.values()].reduce((sum, st) => sum + st.totalPurchases, 0),
            currency
          )}
          icon={Truck}
          tone="brand"
        />
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="جستجو با نام یا شماره تماس..."
          className="w-full sm:w-72"
        />
        <div className="flex flex-wrap items-center gap-2">
          <Chip active={chip === "all"} onClick={() => setChip("all")} count={suppliers.length}>
            همه
          </Chip>
          <Chip active={chip === "debt"} onClick={() => setChip("debt")} count={debtorsCount.count}>
            بدهکار
          </Chip>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="mt-5">
          {suppliers.length === 0 ? (
            <EmptyState
              icon={Truck}
              title="تأمین‌کننده‌ای ثبت نشده است"
              desc="با ثبت تأمین‌کننده، فاکتورهای خرید سریع‌تر و گزارش بدهی دقیق‌تر می‌شود."
              action={
                <Button onClick={openAdd} className="gap-1.5">
                  <Plus className="h-4 w-4" />
                  افزودن تأمین‌کننده
                </Button>
              }
            />
          ) : (
            <EmptyState title="موردی یافت نشد" desc="عبارت جستجو یا فیلتر را تغییر دهید." />
          )}
        </div>
      ) : (
        <div className="mt-5 overflow-x-auto rounded-2xl border bg-card">
          <Table className="min-w-[900px]">
            <TableHeader>
              <TableRow className="bg-muted/50 hover:bg-muted/50">
                <TableHead>نام</TableHead>
                <TableHead>تلفن</TableHead>
                <TableHead>شبا</TableHead>
                <TableHead className="text-center">تعداد خرید</TableHead>
                <TableHead className="text-left">جمع خرید</TableHead>
                <TableHead className="text-left">پرداخت‌شده</TableHead>
                <TableHead className="text-left">مانده بدهی</TableHead>
                <TableHead>آخرین خرید</TableHead>
                <TableHead className="text-left">عملیات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((s) => {
                const st = stats.get(s.id);
                const payable = st?.payable ?? 0;
                return (
                  <TableRow key={s.id}>
                    <TableCell className="max-w-[180px]">
                      <span className="block truncate font-bold" title={s.name}>
                        {s.name}
                      </span>
                    </TableCell>
                    <TableCell dir="ltr" className="text-left tabular-nums text-muted-foreground">
                      {s.phone || "—"}
                    </TableCell>
                    <TableCell dir="ltr" className="max-w-[180px] text-left">
                      <span className="block truncate text-xs tabular-nums text-muted-foreground">
                        {s.sheba || "—"}
                      </span>
                    </TableCell>
                    <TableCell className="text-center font-bold tabular-nums">
                      {faNum(st?.purchaseCount ?? 0)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-left tabular-nums">
                      {fmtMoney(st?.totalPurchases ?? 0, currency)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-left tabular-nums text-success">
                      {fmtMoney(st?.paid ?? 0, currency)}
                    </TableCell>
                    <TableCell
                      className={cn(
                        "whitespace-nowrap text-left font-bold tabular-nums",
                        payable > 0 ? "text-danger-text" : "text-muted-foreground"
                      )}
                    >
                      {fmtMoney(payable, currency)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap tabular-nums text-muted-foreground">
                      {st?.lastPurchase ? faDate(st.lastPurchase) : "—"}
                    </TableCell>
                    <TableCell className="text-left">
                      <div className="flex items-center justify-start gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`جزئیات ${s.name}`}
                          className="h-8 w-8"
                          onClick={() => setDetailTargetId(s.id)}
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`ویرایش ${s.name}`}
                          className="h-8 w-8"
                          onClick={() => openEdit(s)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`حذف ${s.name}`}
                          className="h-8 w-8 text-danger-text hover:text-danger-text"
                          onClick={() => setDeleteTargetId(s.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {/* دیالوگ جزئیات تأمین‌کننده */}
      {detailTarget && (
        <Dialog open onOpenChange={(o) => !o && setDetailTargetId(null)}>
          <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
            <DialogHeader>
              <DialogTitle>جزئیات تأمین‌کننده — {detailTarget.name}</DialogTitle>
              <DialogDescription>
                {detailTarget.phone
                  ? `شماره تماس: ${detailTarget.phone}`
                  : "شماره تماس ثبت نشده است"}
              </DialogDescription>
            </DialogHeader>
            <div className="overflow-hidden rounded-xl border">
              <div className="max-h-72 overflow-y-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/50 hover:bg-muted/50">
                      <TableHead>شماره</TableHead>
                      <TableHead>تاریخ</TableHead>
                      <TableHead className="text-left">مبلغ نهایی</TableHead>
                      <TableHead className="text-left">مانده</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {detailPurchases.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={4} className="py-6 text-center text-xs text-muted-foreground">
                          برای این تأمین‌کننده هنوز فاکتور خریدی ثبت نشده است.
                        </TableCell>
                      </TableRow>
                    ) : (
                      detailPurchases.map((p) => {
                        const rem = purchaseRemainingOf(p);
                        return (
                          <TableRow key={p.id}>
                            <TableCell className="font-bold tabular-nums">
                              {faNum(parseInt(p.number, 10) || 0)}
                            </TableCell>
                            <TableCell className="whitespace-nowrap tabular-nums">
                              {faDate(p.issueDate)}
                            </TableCell>
                            <TableCell className="whitespace-nowrap text-left tabular-nums">
                              {fmtMoney(purchaseDocTotals(p).total, currency)}
                            </TableCell>
                            <TableCell
                              className={cn(
                                "whitespace-nowrap text-left font-bold tabular-nums",
                                rem > 0 ? "text-danger-text" : "text-success"
                              )}
                            >
                              {fmtMoney(rem, currency)}
                            </TableCell>
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              </div>
              <div className="grid grid-cols-2 gap-2 border-t bg-muted/40 p-3 text-xs sm:grid-cols-4">
                <div>
                  <p className="text-muted-foreground">تعداد خرید</p>
                  <p className="mt-0.5 font-extrabold tabular-nums">{faNum(detailPurchases.length)}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">جمع خرید</p>
                  <p className="mt-0.5 font-extrabold tabular-nums">
                    {fmtMoney(
                      detailPurchases.reduce((sum, p) => sum + purchaseDocTotals(p).total, 0),
                      currency
                    )}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">پرداخت‌شده</p>
                  <p className="mt-0.5 font-extrabold tabular-nums text-success">
                    {fmtMoney(
                      detailPurchases.reduce((sum, p) => sum + paidTotal(p), 0),
                      currency
                    )}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">مانده بدهی</p>
                  <p
                    className={cn(
                      "mt-0.5 font-extrabold tabular-nums",
                      detailPurchases.some((p) => purchaseRemainingOf(p) > 0) ? "text-danger-text" : "text-success"
                    )}
                  >
                    {fmtMoney(
                      detailPurchases.reduce((sum, p) => sum + purchaseRemainingOf(p), 0),
                      currency
                    )}
                  </p>
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDetailTargetId(null)}>
                بستن
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* دیالوگ فرم تأمین‌کننده */}
      <Dialog open={formOpen} onOpenChange={(o) => !o && setFormOpen(false)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? `ویرایش تأمین‌کننده — ${editing.name}` : "تأمین‌کننده جدید"}</DialogTitle>
            <DialogDescription>
              این اطلاعات به‌صورت خودکار در فاکتورهای خرید درج می‌شود.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="supplier-name">نام تأمین‌کننده *</Label>
              <Input
                id="supplier-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثلاً پخش پارس"
              />
              {name.trim().length > 0 && name.trim().length < 2 && (
                <p className="text-[11px] text-danger-text">نام باید حداقل ۲ نویسه باشد</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="supplier-phone">شماره تماس</Label>
              <Input
                id="supplier-phone"
                dir="ltr"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="09123456789"
                className="text-left tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="supplier-sheba">شماره شبا</Label>
              <div dir="ltr" className="flex h-10 items-center gap-1.5 rounded-md border border-input bg-background px-3">
                <span className="text-xs font-extrabold text-muted-foreground">IR</span>
                <Input
                  id="supplier-sheba"
                  value={sheba}
                  onChange={(e) => setSheba(e.target.value.replace(/\D/g, "").slice(0, 24))}
                  placeholder="062980000000123456789"
                  className="h-8 flex-1 border-0 bg-transparent p-0 text-left tabular-nums shadow-none focus-visible:ring-0"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="supplier-address">آدرس</Label>
              <Textarea
                id="supplier-address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                rows={2}
                placeholder="آدرس دفتر یا انبار تأمین‌کننده..."
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="supplier-note">توضیحات</Label>
              <Textarea
                id="supplier-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={2}
                placeholder="یادداشت داخلی درباره تأمین‌کننده..."
              />
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              انصراف
            </Button>
            <Button onClick={save}>{editing ? "ذخیره تغییرات" : "ثبت تأمین‌کننده"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(o) => {
          if (!o) setDeleteTargetId(null);
        }}
        title={`حذف تأمین‌کننده ${deleteTarget?.name ?? ""}`}
        message={`با حذف «${deleteTarget?.name ?? ""}»، فاکتورهای خرید قبلی حفظ می‌شوند. این عمل قابل بازگشت نیست.`}
        onConfirm={() => {
          if (!deleteTarget) return;
          deleteSupplier(deleteTarget.id);
          toast.success(`تأمین‌کننده «${deleteTarget.name}» حذف شد`);
          setDeleteTargetId(null);
        }}
      />
    </div>
  );
}
