"use client";

/* فروش‌یار پرو — ماژول انبارداری حرفه‌ای
   تب‌ها: موجودی انبار / گردش‌ها / انتقال بین انبارها / انبارگردانی / انبارها
   کاملاً کلاینت-محلی — بدون سرور */

import { useMemo, useState } from "react";
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowUpFromLine,
  Banknote,
  Boxes,
  ClipboardCheck,
  History,
  MoreHorizontal,
  PackageX,
  Pencil,
  Plus,
  Repeat,
  SlidersHorizontal,
  Star,
  Trash2,
  TriangleAlert,
  Wallet,
  Warehouse as WarehouseIcon,
} from "lucide-react";
import { toast } from "sonner";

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
  ConfirmDialog,
  EmptyState,
  JalaliDatePicker,
  MoneyInput,
  PageHeader,
  QtyInput,
  SearchInput,
  SectionCard,
  StatCard,
} from "@/components/pro/ui";
import { fmtMoney, stockInfoOf, stockOf, STOCK_STATUS_LABEL, type StockStatus } from "@/lib/pro/helpers";
import { faDate, faNum } from "@/lib/persian";
import { useStore } from "@/lib/pro/store";
import {
  MOVEMENT_LABEL,
  MOVEMENT_TONE,
  type CountSession,
  type MovementType,
  type Product,
  type TransferDoc,
  type Warehouse,
} from "@/lib/pro/types";
import { cn } from "@/lib/utils";

/* ---------------- انواع محلی ---------------- */

type MoveMode = "in" | "out";
type TypeFilter = "all" | "dir_in" | "dir_out" | MovementType;

interface TransferRow {
  key: string;
  productId: string;
  qty: number;
}

/* گردش‌هایی که کاربر اجازه حذف دارد (مطابق استور) */
const DELETABLE_TYPES: MovementType[] = ["manual_in", "manual_out", "initial", "adjust"];

/* نشان وضعیت موجودی */
const STATUS_BADGE_CLS: Record<StockStatus, string> = {
  ok: "bg-success-soft text-success",
  low: "bg-warning-soft text-warning",
  out: "bg-danger-soft text-danger-text",
  high: "bg-muted text-muted-foreground",
  no: "bg-muted text-muted-foreground",
};

/* رنگ مقدار موجودی در جدول */
function stockQtyCls(stock: number, status: StockStatus): string {
  if (stock < 0) return "font-extrabold text-danger-text";
  if (status === "out") return "font-extrabold text-danger-text";
  if (status === "low") return "font-bold text-warning";
  if (status === "high") return "font-bold text-muted-foreground";
  return "font-bold text-success";
}

/* رنگ جهت گردش */
function movementCls(tone: "in" | "out" | "neutral"): string {
  if (tone === "in") return "text-success";
  if (tone === "out") return "text-danger-text";
  return "text-muted-foreground";
}

/* عدد علامت‌دار فارسی */
function signedText(n: number): string {
  if (n > 0) return `+${faNum(n)}`;
  if (n < 0) return `−${faNum(Math.abs(n))}`;
  return faNum(0);
}

/* ---------------- صفحه اصلی انبارداری ---------------- */

export function WarehouseScreen() {
  const warehouses = useStore((s) => s.warehouses);
  const [whFilter, setWhFilter] = useState<string>("all");
  const [tab, setTab] = useState("stock");

  const filterWhId = whFilter === "all" ? null : whFilter;
  const defaultWhId = (warehouses.find((w) => w.isDefault) ?? warehouses[0])?.id ?? "";

  return (
    <div className="space-y-5">
      <PageHeader
        title="انبارداری حرفه‌ای"
        subtitle="مدیریت موجودی، گردش کالا، انتقال بین انبارها و انبارگردانی — کاملاً محلی و آفلاین"
        icon={Boxes}
      />

      {/* نوار فیلتر انبار — مشترک بین موجودی و گردش‌ها */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-tint">
            <WarehouseIcon className="h-4.5 w-4.5 text-brand" />
          </span>
          <span className="text-xs font-bold text-muted-foreground">فیلتر انبار:</span>
          <Select value={whFilter} onValueChange={setWhFilter}>
            <SelectTrigger aria-label="فیلتر انبار" className="h-10 w-44 sm:w-56">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">همه انبارها</SelectItem>
              {warehouses.map((w) => (
                <SelectItem key={w.id} value={w.id}>
                  {w.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <p className="text-[11px] text-muted-foreground">
          این فیلتر روی تب‌های «موجودی انبار» و «گردش‌ها» اعمال می‌شود
        </p>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <div className="overflow-x-auto pb-1">
          <TabsList className="sm:w-full">
            <TabsTrigger value="stock" className="gap-1.5 text-xs sm:text-[13px]">
              <Boxes className="h-4 w-4" />
              موجودی انبار
            </TabsTrigger>
            <TabsTrigger value="movements" className="gap-1.5 text-xs sm:text-[13px]">
              <History className="h-4 w-4" />
              گردش‌ها
            </TabsTrigger>
            <TabsTrigger value="transfers" className="gap-1.5 text-xs sm:text-[13px]">
              <Repeat className="h-4 w-4" />
              انتقال بین انبارها
            </TabsTrigger>
            <TabsTrigger value="count" className="gap-1.5 text-xs sm:text-[13px]">
              <ClipboardCheck className="h-4 w-4" />
              انبارگردانی
            </TabsTrigger>
            <TabsTrigger value="warehouses" className="gap-1.5 text-xs sm:text-[13px]">
              <WarehouseIcon className="h-4 w-4" />
              انبارها
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="stock" className="mt-4">
          <StockTab whId={filterWhId} defaultWhId={defaultWhId} />
        </TabsContent>
        <TabsContent value="movements" className="mt-4">
          <MovementsTab whId={filterWhId} />
        </TabsContent>
        <TabsContent value="transfers" className="mt-4">
          <TransfersTab defaultFromId={defaultWhId} />
        </TabsContent>
        <TabsContent value="count" className="mt-4">
          <CountTab />
        </TabsContent>
        <TabsContent value="warehouses" className="mt-4">
          <WarehousesTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}

/* ---------------- تب ۱: موجودی انبار ---------------- */

function StockTab({ whId, defaultWhId }: { whId: string | null; defaultWhId: string }) {
  const products = useStore((s) => s.products);
  const movements = useStore((s) => s.stockMovements);
  const currency = useStore((s) => s.profile.currency);

  const [moveTarget, setMoveTarget] = useState<{ product: Product; mode: MoveMode } | null>(null);
  const [adjustTarget, setAdjustTarget] = useState<Product | null>(null);
  const [cardTarget, setCardTarget] = useState<Product | null>(null);

  const goods = useMemo(() => products.filter((p) => p.type === "goods"), [products]);

  const rows = useMemo(
    () =>
      goods.map((p) => {
        const stock = stockOf(p.id, whId, movements);
        return { product: p, stock, info: stockInfoOf(p, stock) };
      }),
    [goods, whId, movements]
  );

  const stats = useMemo(() => {
    let buyValue = 0;
    let saleValue = 0;
    const warnings: string[] = [];
    for (const r of rows) {
      if (r.stock > 0) {
        buyValue += r.stock * r.product.purchasePrice;
        saleValue += r.stock * r.product.salePrice;
      }
      if (r.info.status === "low" || r.info.status === "out") warnings.push(r.product.name);
    }
    return { buyValue, saleValue, warnings };
  }, [rows]);

  const moveWhId = whId ?? defaultWhId;
  const bannerNames = stats.warnings.slice(0, 4);
  const bannerExtra = stats.warnings.length - bannerNames.length;
  const previewNames = stats.warnings.slice(0, 3);
  const previewExtra = stats.warnings.length - previewNames.length;

  return (
    <div className="space-y-4">
      {/* آمار */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="ارزش کل موجودی به قیمت خرید"
          value={fmtMoney(stats.buyValue, currency)}
          icon={Wallet}
          tone="brand"
        />
        <StatCard
          label="ارزش کل موجودی به قیمت فروش"
          value={fmtMoney(stats.saleValue, currency)}
          icon={Banknote}
          tone="success"
        />
        <StatCard
          label="هشدار کمبود موجودی"
          value={`${faNum(stats.warnings.length)} کالا`}
          hint="کالاهای کمبوددار یا تمام‌شده"
          icon={TriangleAlert}
          tone={stats.warnings.length > 0 ? "warning" : "neutral"}
        />
        <StatCard
          label="کالاهای رو به اتمام"
          value={previewNames.length > 0 ? previewNames.join("، ") : "—"}
          hint={
            previewNames.length === 0
              ? "کالایی در آستانه اتمام نیست"
              : previewExtra > 0
                ? `و ${faNum(previewExtra)} مورد دیگر`
                : "نیازمند رسید انبار"
          }
          icon={PackageX}
          tone={stats.warnings.length > 0 ? "danger" : "neutral"}
        />
      </div>

      {/* بنر هشدار کمبود */}
      {stats.warnings.length > 0 && (
        <div className="flex items-start gap-3 rounded-2xl border border-warning/40 bg-warning-soft p-4">
          <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-extrabold text-warning">
              هشدار کمبود موجودی — {faNum(stats.warnings.length)} کالا نیازمند اقدام
            </p>
            <p className="mt-1 truncate text-xs text-warning">
              {bannerNames.join("، ")}
              {bannerExtra > 0 ? ` — و ${faNum(bannerExtra)} مورد دیگر` : ""}
            </p>
          </div>
        </div>
      )}

      {/* جدول موجودی کالاها */}
      {goods.length === 0 ? (
        <EmptyState
          icon={Boxes}
          title="کالایی برای نمایش وجود ندارد"
          desc="برای مدیریت موجودی، ابتدا از ماژول «کالاها و خدمات» کالایی با نوع «کالا» اضافه کنید."
        />
      ) : (
        <div className="max-h-[520px] overflow-y-auto rounded-2xl border bg-card">
          <Table className="min-w-[760px]">
            <TableHeader>
              <TableRow className="bg-muted/60 hover:bg-muted/60">
                <TableHead>کالا</TableHead>
                <TableHead className="text-center">واحد</TableHead>
                <TableHead className="text-center">موجودی</TableHead>
                <TableHead className="text-center">حداقل</TableHead>
                <TableHead className="text-center">حداکثر</TableHead>
                <TableHead className="text-center">وضعیت</TableHead>
                <TableHead className="text-left">ارزش خرید</TableHead>
                <TableHead className="text-left">ارزش فروش</TableHead>
                <TableHead className="text-center">عملیات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.product.id} className="transition-colors">
                  <TableCell>
                    <p className="text-[13px] font-bold">{r.product.name}</p>
                    {r.product.code && (
                      <p className="text-[11px] text-muted-foreground" dir="ltr">
                        {r.product.code}
                      </p>
                    )}
                  </TableCell>
                  <TableCell className="text-center text-muted-foreground">{r.product.unit}</TableCell>
                  <TableCell className={cn("text-center tabular-nums", stockQtyCls(r.stock, r.info.status))}>
                    {faNum(r.stock)}
                  </TableCell>
                  <TableCell className="text-center tabular-nums text-muted-foreground">
                    {r.product.minStock > 0 ? faNum(r.product.minStock) : "—"}
                  </TableCell>
                  <TableCell className="text-center tabular-nums text-muted-foreground">
                    {r.product.maxStock > 0 ? faNum(r.product.maxStock) : "—"}
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge
                      variant="secondary"
                      className={cn("border-transparent font-bold", STATUS_BADGE_CLS[r.info.status])}
                    >
                      {STOCK_STATUS_LABEL[r.info.status]}
                    </Badge>
                  </TableCell>
                  <TableCell className="tabular-nums text-muted-foreground">
                    {fmtMoney(r.stock > 0 ? r.stock * r.product.purchasePrice : 0, currency)}
                  </TableCell>
                  <TableCell className="tabular-nums text-muted-foreground">
                    {fmtMoney(r.stock > 0 ? r.stock * r.product.salePrice : 0, currency)}
                  </TableCell>
                  <TableCell className="text-center">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-8 w-8"
                          aria-label={`عملیات کالای ${r.product.name}`}
                        >
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start" className="text-xs">
                        <DropdownMenuItem onClick={() => setMoveTarget({ product: r.product, mode: "in" })}>
                          <ArrowDownToLine className="h-4 w-4 text-success" />
                          ورود کالا (رسید)
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => setMoveTarget({ product: r.product, mode: "out" })}>
                          <ArrowUpFromLine className="h-4 w-4 text-danger-text" />
                          خروج کالا (حواله)
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => setAdjustTarget(r.product)}>
                          <SlidersHorizontal className="h-4 w-4" />
                          اصلاح موجودی
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={() => setCardTarget(r.product)}>
                          <History className="h-4 w-4" />
                          کارت کالا
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* دیالوگ‌ها */}
      {moveTarget && moveWhId && (
        <StockMoveDialog
          product={moveTarget.product}
          mode={moveTarget.mode}
          whId={moveWhId}
          onClose={() => setMoveTarget(null)}
        />
      )}
      {adjustTarget && moveWhId && (
        <StockAdjustDialog product={adjustTarget} whId={moveWhId} onClose={() => setAdjustTarget(null)} />
      )}
      {cardTarget && <StockCardDialog product={cardTarget} whId={whId} onClose={() => setCardTarget(null)} />}
    </div>
  );
}

/* ---------------- دیالوگ رسید / حواله انبار ---------------- */

function StockMoveDialog({
  product,
  mode,
  whId,
  onClose,
}: {
  product: Product;
  mode: MoveMode;
  whId: string;
  onClose: () => void;
}) {
  const whName = useStore((s) => s.warehouses.find((w) => w.id === whId)?.name ?? "—");
  const currency = useStore((s) => s.profile.currency);
  const addStockMovement = useStore((s) => s.addStockMovement);

  const [qty, setQty] = useState(0);
  const [unitCost, setUnitCost] = useState(product.purchasePrice);
  const [note, setNote] = useState(mode === "in" ? "رسید انبار" : "حواله انبار");

  const isIn = mode === "in";

  const submit = () => {
    if (qty <= 0) {
      toast.error("مقدار را وارد کنید");
      return;
    }
    const res = addStockMovement({
      productId: product.id,
      warehouseId: whId,
      type: isIn ? "manual_in" : "manual_out",
      qty,
      unitCost: isIn ? unitCost : undefined,
      note: note.trim() || undefined,
    });
    if (res.ok) {
      toast.success(isIn ? "رسید انبار ثبت شد" : "حواله انبار ثبت شد");
      onClose();
    } else {
      toast.error(res.error ?? "ثبت گردش انبار ناموفق بود");
    }
  };

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent dir="rtl" className="max-h-[85vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            {isIn ? (
              <ArrowDownToLine className="h-5 w-5 text-success" />
            ) : (
              <ArrowUpFromLine className="h-5 w-5 text-danger-text" />
            )}
            {isIn ? "رسید انبار — ورود کالا" : "حواله انبار — خروج کالا"}
          </DialogTitle>
          <DialogDescription>ثبت گردش دستی موجودی برای کالای انتخاب‌شده</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="rounded-xl border bg-muted p-3">
            <p className="text-[13px] font-extrabold">{product.name}</p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              واحد: {product.unit} — انبار: {whName}
            </p>
          </div>

          <div className="space-y-1.5">
            <Label>مقدار ({product.unit})</Label>
            <QtyInput value={qty} onChange={setQty} />
          </div>

          {isIn && (
            <div className="space-y-1.5">
              <Label htmlFor="mv-cost">بهای خرید واحد</Label>
              <MoneyInput id="mv-cost" value={unitCost} onChange={setUnitCost} />
              <p className="text-[11px] text-muted-foreground">
                پیش‌فرض: {fmtMoney(product.purchasePrice, currency)}
              </p>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="mv-note">توضیح</Label>
            <Textarea id="mv-note" value={note} onChange={(e) => setNote(e.target.value)} rows={2} />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            انصراف
          </Button>
          <Button onClick={submit} className="gap-1.5">
            {isIn ? <ArrowDownToLine className="h-4 w-4" /> : <ArrowUpFromLine className="h-4 w-4" />}
            ثبت گردش
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ---------------- دیالوگ اصلاح موجودی ---------------- */

function StockAdjustDialog({
  product,
  whId,
  onClose,
}: {
  product: Product;
  whId: string;
  onClose: () => void;
}) {
  const movements = useStore((s) => s.stockMovements);
  const whName = useStore((s) => s.warehouses.find((w) => w.id === whId)?.name ?? "—");
  const addStockMovement = useStore((s) => s.addStockMovement);

  const [qty, setQty] = useState(0);
  const [touched, setTouched] = useState(false);
  const [note, setNote] = useState("");

  const bookQty = stockOf(product.id, whId, movements);
  const diff = touched ? qty - bookQty : null;

  const submit = () => {
    if (!touched) {
      toast.error("موجودی واقعی شمارش‌شده را وارد کنید");
      return;
    }
    const res = addStockMovement({
      productId: product.id,
      warehouseId: whId,
      type: "adjust",
      qty,
      note: note.trim() || undefined,
    });
    if (res.ok) {
      toast.success("موجودی اصلاح شد");
      onClose();
    } else {
      toast.error(res.error ?? "اصلاح موجودی ناموفق بود");
    }
  };

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent dir="rtl" className="max-h-[85vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <SlidersHorizontal className="h-5 w-5 text-brand" />
            اصلاح موجودی
          </DialogTitle>
          <DialogDescription>
            موجودی واقعی «{product.name}» را وارد کنید — سند اصلاح خودکار ثبت می‌شود
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col justify-center rounded-xl border bg-muted p-3 text-center">
              <p className="text-[11px] text-muted-foreground">موجودی دفتری ({whName})</p>
              <p className="mt-1 text-xl font-extrabold tabular-nums">{faNum(bookQty)}</p>
              <p className="text-[10px] text-muted-foreground">{product.unit}</p>
            </div>
            <div className="space-y-1.5">
              <Label>موجودی واقعی (شمارش‌شده)</Label>
              <QtyInput
                value={qty}
                onChange={(n) => {
                  setQty(n);
                  setTouched(true);
                }}
              />
              <p
                className={cn(
                  "text-[11px] tabular-nums",
                  diff === null ? "text-muted-foreground" : diff > 0 ? "text-success" : diff < 0 ? "text-danger-text" : "text-muted-foreground"
                )}
              >
                {diff === null
                  ? "مغایرت پس از وارد کردن مقدار نمایش داده می‌شود"
                  : diff > 0
                    ? `مغایرت: +${faNum(diff)} ${product.unit} زیادتر`
                    : diff < 0
                      ? `مغایرت: −${faNum(Math.abs(diff))} ${product.unit} کمتر`
                      : "بدون مغایرت — موجودی برابر است"}
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="adj-note">توضیح (اختیاری)</Label>
            <Textarea
              id="adj-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              placeholder="مثلاً اصلاح پس از شمارش فیزیکی"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            انصراف
          </Button>
          <Button onClick={submit} className="gap-1.5">
            <SlidersHorizontal className="h-4 w-4" />
            ثبت اصلاح
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ---------------- دیالوگ کارت کالا ---------------- */

function StockCardDialog({
  product,
  whId,
  onClose,
}: {
  product: Product;
  whId: string | null;
  onClose: () => void;
}) {
  const movements = useStore((s) => s.stockMovements);
  const warehouses = useStore((s) => s.warehouses);
  const currency = useStore((s) => s.profile.currency);
  const deleteStockMovement = useStore((s) => s.deleteStockMovement);

  const rows = useMemo(
    () =>
      movements
        .filter((m) => m.productId === product.id && (!whId || m.warehouseId === whId))
        .sort((a, b) => b.createdAt - a.createdAt),
    [movements, product.id, whId]
  );

  const remove = (id: string) => {
    const res = deleteStockMovement(id);
    if (res.ok) toast.success("گردش حذف شد و موجودی به‌روزرسانی شد");
    else toast.error(res.error ?? "حذف گردش ناموفق بود");
  };

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent dir="rtl" className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <History className="h-5 w-5 text-brand" />
            کارت کالا — {product.name}
          </DialogTitle>
          <DialogDescription>مشخصات، موجودی تفکیکی و گردش کامل این کالا</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* مشخصات */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border bg-muted p-2.5 text-center">
              <p className="text-[10px] text-muted-foreground">قیمت خرید</p>
              <p className="mt-0.5 truncate text-[13px] font-extrabold tabular-nums">
                {fmtMoney(product.purchasePrice, currency)}
              </p>
            </div>
            <div className="rounded-xl border bg-muted p-2.5 text-center">
              <p className="text-[10px] text-muted-foreground">قیمت فروش</p>
              <p className="mt-0.5 truncate text-[13px] font-extrabold tabular-nums">
                {fmtMoney(product.salePrice, currency)}
              </p>
            </div>
            <div className="rounded-xl border bg-muted p-2.5 text-center">
              <p className="text-[10px] text-muted-foreground">واحد</p>
              <p className="mt-0.5 truncate text-[13px] font-extrabold">{product.unit}</p>
            </div>
            <div className="rounded-xl border bg-muted p-2.5 text-center">
              <p className="text-[10px] text-muted-foreground">کد کالا</p>
              <p className="mt-0.5 truncate text-[13px] font-extrabold" dir="ltr">
                {product.code || "—"}
              </p>
            </div>
          </div>
          <p className="text-[11px] text-muted-foreground">
            حداقل موجودی: {faNum(product.minStock)} — حداکثر موجودی: {faNum(product.maxStock)}
          </p>

          {/* موجودی تفکیکی انبارها */}
          {whId === null ? (
            <div className="flex flex-wrap gap-2">
              {warehouses.map((w) => (
                <Badge key={w.id} variant="secondary" className="border-transparent bg-tint text-brand">
                  {w.name}: {faNum(stockOf(product.id, w.id, movements))}
                </Badge>
              ))}
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Badge variant="secondary" className="border-transparent bg-tint text-brand">
                موجودی در انبار انتخابی: {faNum(stockOf(product.id, whId, movements))} {product.unit}
              </Badge>
            </div>
          )}

          {/* گردش‌ها */}
          <div className="space-y-2">
            <p className="text-xs font-extrabold text-muted-foreground">
              گردش‌ها ({faNum(rows.length)} مورد)
            </p>
            {rows.length === 0 ? (
              <EmptyState
                icon={History}
                title="گردشی برای این کالا ثبت نشده"
                desc="با ثبت رسید، حواله یا فاکتور، گردش‌های این کالا اینجا نمایش داده می‌شود."
              />
            ) : (
              <div className="max-h-80 overflow-y-auto rounded-xl border">
                <Table className="min-w-[680px]">
                  <TableHeader>
                    <TableRow className="bg-muted/60 hover:bg-muted/60">
                      <TableHead>تاریخ</TableHead>
                      <TableHead>انبار</TableHead>
                      <TableHead>نوع</TableHead>
                      <TableHead className="text-center">مقدار</TableHead>
                      <TableHead>مرجع</TableHead>
                      <TableHead>توضیح</TableHead>
                      <TableHead className="text-center">حذف</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((m) => (
                      <TableRow key={m.id} className="transition-colors">
                        <TableCell className="whitespace-nowrap tabular-nums text-muted-foreground">
                          {faDate(m.createdAt)}
                        </TableCell>
                        <TableCell className="text-[13px]">{m.warehouseName}</TableCell>
                        <TableCell>
                          <span className={cn("text-xs font-bold", movementCls(MOVEMENT_TONE[m.type]))}>
                            {MOVEMENT_LABEL[m.type]}
                          </span>
                          <span
                            className={cn(
                              "ms-1.5 text-xs font-extrabold tabular-nums",
                              movementCls(MOVEMENT_TONE[m.type])
                            )}
                          >
                            {signedText(m.signed)}
                          </span>
                        </TableCell>
                        <TableCell className="text-center tabular-nums">{faNum(m.qty)}</TableCell>
                        <TableCell className="max-w-32 truncate text-xs text-muted-foreground">
                          {m.refLabel || "—"}
                        </TableCell>
                        <TableCell className="max-w-44 truncate text-xs text-muted-foreground">
                          {m.note || "—"}
                        </TableCell>
                        <TableCell className="text-center">
                          {DELETABLE_TYPES.includes(m.type) ? (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-danger-text hover:bg-danger-soft hover:text-danger-text"
                              aria-label={`حذف گردش ${MOVEMENT_LABEL[m.type]} کالای ${m.productName}`}
                              onClick={() => remove(m.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          ) : (
                            <span className="text-[11px] text-muted-foreground">خودکار</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ---------------- تب ۲: گردش‌ها ---------------- */

function MovementsTab({ whId }: { whId: string | null }) {
  const movements = useStore((s) => s.stockMovements);
  const deleteStockMovement = useStore((s) => s.deleteStockMovement);

  const [q, setQ] = useState("");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [fromDate, setFromDate] = useState<number | null>(null);
  const [toDate, setToDate] = useState<number | null>(null);

  const rows = useMemo(() => {
    const needle = q.trim();
    const from = fromDate;
    const to = toDate !== null ? toDate + 86_399_999 : null;
    return movements
      .filter((m) => {
        if (whId && m.warehouseId !== whId) return false;
        if (needle && !m.productName.includes(needle)) return false;
        if (typeFilter === "dir_in" && MOVEMENT_TONE[m.type] !== "in") return false;
        if (typeFilter === "dir_out" && MOVEMENT_TONE[m.type] !== "out") return false;
        if (typeFilter !== "all" && typeFilter !== "dir_in" && typeFilter !== "dir_out" && m.type !== typeFilter)
          return false;
        if (from !== null && m.createdAt < from) return false;
        if (to !== null && m.createdAt > to) return false;
        return true;
      })
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [movements, whId, q, typeFilter, fromDate, toDate]);

  const shown = useMemo(() => rows.slice(0, 300), [rows]);

  const remove = (id: string) => {
    const res = deleteStockMovement(id);
    if (res.ok) toast.success("گردش حذف شد و موجودی به‌روزرسانی شد");
    else toast.error(res.error ?? "حذف گردش ناموفق بود");
  };

  return (
    <div className="space-y-4">
      {/* فیلترها */}
      <SectionCard
        title="فیلتر گردش‌ها"
        icon={History}
        actions={
          <Badge variant="secondary" className="border-transparent bg-tint text-brand">
            {faNum(rows.length)} گردش
          </Badge>
        }
      >
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <SearchInput value={q} onChange={setQ} placeholder="جستجوی نام کالا..." />
          <Select value={typeFilter} onValueChange={(v) => setTypeFilter(v as TypeFilter)}>
            <SelectTrigger aria-label="فیلتر نوع گردش" className="h-10">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="max-h-72">
              <SelectItem value="all">همه گردش‌ها</SelectItem>
              <SelectItem value="dir_in">ورودی‌ها</SelectItem>
              <SelectItem value="dir_out">خروجی‌ها</SelectItem>
              {(Object.keys(MOVEMENT_LABEL) as MovementType[]).map((t) => (
                <SelectItem key={t} value={t}>
                  {MOVEMENT_LABEL[t]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <JalaliDatePicker value={fromDate} onChange={setFromDate} clearable placeholder="از تاریخ" />
          <JalaliDatePicker value={toDate} onChange={setToDate} clearable placeholder="تا تاریخ" />
        </div>
      </SectionCard>

      {/* جدول گردش‌ها */}
      {rows.length === 0 ? (
        <EmptyState
          icon={History}
          title="گردشی یافت نشد"
          desc="فیلترها را تغییر دهید یا با ثبت رسید و حواله، گردش جدیدی ایجاد کنید."
        />
      ) : (
        <div className="max-h-[560px] overflow-y-auto rounded-2xl border bg-card">
          <Table className="min-w-[860px]">
            <TableHeader>
              <TableRow className="bg-muted/60 hover:bg-muted/60">
                <TableHead>تاریخ</TableHead>
                <TableHead>کالا</TableHead>
                <TableHead>انبار</TableHead>
                <TableHead>نوع</TableHead>
                <TableHead className="text-center">ورود</TableHead>
                <TableHead className="text-center">خروج</TableHead>
                <TableHead>مرجع</TableHead>
                <TableHead>توضیح</TableHead>
                <TableHead className="text-center">حذف</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((m) => (
                <TableRow key={m.id} className="transition-colors">
                  <TableCell className="whitespace-nowrap tabular-nums text-muted-foreground">
                    {faDate(m.createdAt)}
                  </TableCell>
                  <TableCell className="text-[13px] font-bold">{m.productName}</TableCell>
                  <TableCell className="text-[13px] text-muted-foreground">{m.warehouseName}</TableCell>
                  <TableCell>
                    <span className={cn("text-xs font-bold", movementCls(MOVEMENT_TONE[m.type]))}>
                      {MOVEMENT_LABEL[m.type]}
                    </span>
                  </TableCell>
                  <TableCell className="text-center tabular-nums">
                    {m.signed > 0 ? (
                      <span className="font-bold text-success">{faNum(m.signed)}</span>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell className="text-center tabular-nums">
                    {m.signed < 0 ? (
                      <span className="font-bold text-danger-text">{faNum(Math.abs(m.signed))}</span>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell className="max-w-36 truncate text-xs text-muted-foreground">
                    {m.refLabel || "—"}
                  </TableCell>
                  <TableCell className="max-w-44 truncate text-xs text-muted-foreground">
                    {m.note || "—"}
                  </TableCell>
                  <TableCell className="text-center">
                    {DELETABLE_TYPES.includes(m.type) ? (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-danger-text hover:bg-danger-soft hover:text-danger-text"
                        aria-label={`حذف گردش ${MOVEMENT_LABEL[m.type]} کالای ${m.productName}`}
                        onClick={() => remove(m.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    ) : (
                      <span className="text-[11px] text-muted-foreground">خودکار</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {rows.length > 300 && (
            <p className="border-t px-4 py-3 text-center text-xs text-muted-foreground">
              نمایش ۳۰۰ گردش نخست از {faNum(rows.length)} مورد — برای محدودتر شدن نتایج از فیلترها استفاده کنید
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------------- تب ۳: انتقال بین انبارها ---------------- */

function TransfersTab({ defaultFromId }: { defaultFromId: string }) {
  const transfers = useStore((s) => s.transfers);
  const deleteTransfer = useStore((s) => s.deleteTransfer);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [delTarget, setDelTarget] = useState<TransferDoc | null>(null);

  const rows = useMemo(() => [...transfers].sort((a, b) => b.createdAt - a.createdAt), [transfers]);

  return (
    <div className="space-y-4">
      <SectionCard
        title="حواله‌های انتقال بین انبارها"
        icon={Repeat}
        actions={
          <Button size="sm" className="h-9 gap-1.5 text-xs" onClick={() => setDialogOpen(true)}>
            <Plus className="h-4 w-4" />
            حواله انتقال جدید
          </Button>
        }
      >
        {rows.length === 0 ? (
          <EmptyState
            icon={Repeat}
            title="حواله انتقالی ثبت نشده"
            desc="با حواله انتقال، کالا بین انبارها جابه‌جا می‌شود و گردش خودکار در هر دو انبار ثبت می‌گردد."
            action={
              <Button className="gap-1.5" onClick={() => setDialogOpen(true)}>
                <Plus className="h-4 w-4" />
                ثبت اولین حواله انتقال
              </Button>
            }
          />
        ) : (
          <div className="max-h-[520px] overflow-y-auto">
            <Table className="min-w-[760px]">
              <TableHeader>
                <TableRow className="bg-muted/60 hover:bg-muted/60">
                  <TableHead className="text-center">شماره</TableHead>
                  <TableHead>تاریخ</TableHead>
                  <TableHead>مسیر انتقال</TableHead>
                  <TableHead>اقلام</TableHead>
                  <TableHead>توضیح</TableHead>
                  <TableHead className="text-center">عملیات</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((t) => (
                  <TableRow key={t.id} className="transition-colors">
                    <TableCell className="text-center font-extrabold tabular-nums">
                      {faNum(Number(t.number) || 0)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap tabular-nums text-muted-foreground">
                      {faDate(t.createdAt)}
                    </TableCell>
                    <TableCell>
                      <span className="inline-flex items-center gap-1.5 text-[13px] font-bold">
                        <span className="rounded-lg bg-danger-soft px-2 py-0.5 text-[11px] text-danger-text">
                          {t.fromWarehouseName}
                        </span>
                        <ArrowLeft className="h-3.5 w-3.5 text-muted-foreground" />
                        <span className="rounded-lg bg-success-soft px-2 py-0.5 text-[11px] text-success">
                          {t.toWarehouseName}
                        </span>
                      </span>
                    </TableCell>
                    <TableCell className="max-w-56">
                      <p
                        className="truncate text-xs"
                        title={t.items.map((i) => `${i.productName} ×${faNum(i.qty)}`).join("، ")}
                      >
                        {t.items.map((i) => `${i.productName} ×${faNum(i.qty)}`).join("، ")}
                      </p>
                      <p className="mt-0.5 text-[10px] text-muted-foreground">{faNum(t.items.length)} قلم</p>
                    </TableCell>
                    <TableCell className="max-w-40">
                      {t.note ? (
                        <p className="truncate text-xs text-muted-foreground">{t.note}</p>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-center">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-danger-text hover:bg-danger-soft hover:text-danger-text"
                        aria-label={`حذف حواله انتقال شماره ${faNum(Number(t.number) || 0)}`}
                        onClick={() => setDelTarget(t)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </SectionCard>

      {dialogOpen && <TransferDialog initialFromId={defaultFromId} onClose={() => setDialogOpen(false)} />}

      <ConfirmDialog
        open={delTarget !== null}
        onOpenChange={(o) => { if (!o) setDelTarget(null); }}
        title="حذف حواله انتقال"
        message={
          delTarget
            ? `حواله انتقال شماره ${faNum(Number(delTarget.number) || 0)} حذف شود؟ گردش‌های انتقال حذف و موجودی بازگردانی می‌شود.`
            : ""
        }
        onConfirm={() => {
          if (!delTarget) return;
          deleteTransfer(delTarget.id);
          toast.success("حواله انتقال حذف شد — گردش‌ها حذف و موجودی بازگردانی شد");
          setDelTarget(null);
        }}
      />
    </div>
  );
}

/* ---------------- دیالوگ حواله انتقال جدید ---------------- */

function TransferDialog({ initialFromId, onClose }: { initialFromId: string; onClose: () => void }) {
  const warehouses = useStore((s) => s.warehouses);
  const products = useStore((s) => s.products);
  const movements = useStore((s) => s.stockMovements);
  const addTransfer = useStore((s) => s.addTransfer);

  const goods = useMemo(() => products.filter((p) => p.type === "goods"), [products]);

  const [fromId, setFromId] = useState(initialFromId);
  const [toId, setToId] = useState("");
  const [note, setNote] = useState("");
  const [rows, setRows] = useState<TransferRow[]>([{ key: crypto.randomUUID(), productId: "", qty: 0 }]);

  const setRow = (key: string, patch: Partial<TransferRow>) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const addRow = () => setRows((rs) => [...rs, { key: crypto.randomUUID(), productId: "", qty: 0 }]);
  const removeRow = (key: string) =>
    setRows((rs) => (rs.length > 1 ? rs.filter((r) => r.key !== key) : rs));

  const stockInFrom = (productId: string) => (fromId ? stockOf(productId, fromId, movements) : 0);

  const submit = () => {
    if (!fromId || !toId) {
      toast.error("انبار مبدأ و مقصد را انتخاب کنید");
      return;
    }
    if (fromId === toId) {
      toast.error("انبار مبدأ و مقصد باید متفاوت باشند");
      return;
    }
    const items = rows
      .filter((r) => r.productId && r.qty > 0)
      .map((r) => {
        const p = goods.find((x) => x.id === r.productId);
        return { productId: r.productId, qty: r.qty, unit: p?.unit ?? "عدد" };
      });
    if (items.length === 0) {
      toast.error("حداقل یک قلم با کالا و مقدار معتبر اضافه کنید");
      return;
    }
    const res = addTransfer({
      fromWarehouseId: fromId,
      toWarehouseId: toId,
      items,
      note: note.trim(),
    });
    if (res.ok && res.doc) {
      const fromName = warehouses.find((w) => w.id === fromId)?.name ?? "";
      const toName = warehouses.find((w) => w.id === toId)?.name ?? "";
      toast.success(`حواله انتقال ${res.doc.number} ثبت شد — کالا از «${fromName}» به «${toName}» منتقل شد`);
      onClose();
    } else {
      toast.error(res.error ?? "ثبت حواله انتقال ناموفق بود");
    }
  };

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent dir="rtl" className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Repeat className="h-5 w-5 text-brand" />
            حواله انتقال جدید
          </DialogTitle>
          <DialogDescription>
            جابه‌جایی کالا بین دو انبار — گردش خروج و ورود به‌صورت خودکار ثبت می‌شود
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="tr-from">از انبار (مبدأ)</Label>
              <Select
                value={fromId}
                onValueChange={(v) => {
                  setFromId(v);
                  if (v === toId) setToId("");
                }}
              >
                <SelectTrigger id="tr-from" className="h-10">
                  <SelectValue placeholder="انتخاب انبار مبدأ" />
                </SelectTrigger>
                <SelectContent>
                  {warehouses.map((w) => (
                    <SelectItem key={w.id} value={w.id}>
                      {w.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tr-to">به انبار (مقصد)</Label>
              <Select value={toId} onValueChange={setToId}>
                <SelectTrigger id="tr-to" className="h-10">
                  <SelectValue placeholder="انتخاب انبار مقصد" />
                </SelectTrigger>
                <SelectContent>
                  {warehouses
                    .filter((w) => w.id !== fromId)
                    .map((w) => (
                      <SelectItem key={w.id} value={w.id}>
                        {w.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {fromId === toId && fromId !== "" && (
            <p className="rounded-xl bg-warning-soft px-3 py-2 text-xs font-bold text-warning">
              انبار مبدأ و مقصد باید متفاوت باشند
            </p>
          )}

          {/* اقلام */}
          <div className="space-y-2">
            <p className="text-xs font-extrabold text-muted-foreground">اقلام حواله</p>
            {goods.length === 0 ? (
              <EmptyState
                icon={Boxes}
                title="کالایی برای انتقال وجود ندارد"
                desc="ابتدا از ماژول «کالاها و خدمات» کالا اضافه کنید."
              />
            ) : (
              <>
                {rows.map((row, idx) => {
                  const product = goods.find((p) => p.id === row.productId) ?? null;
                  const available = row.productId ? stockInFrom(row.productId) : 0;
                  const over = product !== null && row.qty > available;
                  return (
                    <div key={row.key} className="rounded-xl border p-3">
                      <div className="mb-2 flex items-center justify-between">
                        <p className="text-xs font-extrabold text-muted-foreground">قلم {faNum(idx + 1)}</p>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-danger-text hover:bg-danger-soft hover:text-danger-text"
                          aria-label={`حذف قلم ${faNum(idx + 1)}`}
                          onClick={() => removeRow(row.key)}
                          disabled={rows.length <= 1}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                      <div className="grid items-end gap-2 sm:grid-cols-[1fr_auto_auto]">
                        <Select
                          value={row.productId}
                          onValueChange={(v) => setRow(row.key, { productId: v })}
                          disabled={!fromId}
                        >
                          <SelectTrigger aria-label={`کالای قلم ${faNum(idx + 1)}`} className="h-10">
                            <SelectValue
                              placeholder={fromId ? "انتخاب کالا" : "ابتدا انبار مبدأ را انتخاب کنید"}
                            />
                          </SelectTrigger>
                          <SelectContent className="max-h-64">
                            {goods.map((p) => (
                              <SelectItem key={p.id} value={p.id}>
                                {p.name} — موجودی مبدأ: {faNum(stockInFrom(p.id))}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <div className="w-28">
                          <QtyInput value={row.qty} onChange={(n) => setRow(row.key, { qty: n })} />
                        </div>
                        <div className="flex h-10 min-w-16 items-center justify-center rounded-md border bg-muted px-3 text-xs text-muted-foreground">
                          {product ? product.unit : "—"}
                        </div>
                      </div>
                      {row.productId && (
                        <p
                          className={cn(
                            "mt-1.5 text-[11px] tabular-nums",
                            over ? "text-danger-text" : "text-muted-foreground"
                          )}
                        >
                          موجودی مبدأ: {faNum(available)} {product?.unit}
                          {over ? " — مقدار بیشتر از موجودی مبدأ است" : ""}
                        </p>
                      )}
                    </div>
                  );
                })}
                <Button variant="outline" className="w-full gap-1.5 border-dashed" onClick={addRow}>
                  <Plus className="h-4 w-4" />
                  افزودن کالا
                </Button>
              </>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="tr-note">توضیح</Label>
            <Textarea
              id="tr-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              placeholder="مثلاً انتقال برای نمایشگاه فروش"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            انصراف
          </Button>
          <Button onClick={submit} className="gap-1.5">
            <Repeat className="h-4 w-4" />
            ثبت حواله انتقال
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ---------------- تب ۴: انبارگردانی ---------------- */

function CountTab() {
  const warehouses = useStore((s) => s.warehouses);
  const products = useStore((s) => s.products);
  const countSessions = useStore((s) => s.countSessions);
  const createCountSession = useStore((s) => s.createCountSession);

  const [whId, setWhId] = useState("");

  const goods = useMemo(() => products.filter((p) => p.type === "goods"), [products]);
  const effectiveWh = whId || warehouses[0]?.id || "";

  const openForWh = useMemo(() => {
    let found: CountSession | null = null;
    for (const s of countSessions) {
      if (s.status === "open" && s.warehouseId === effectiveWh) {
        if (found === null || s.createdAt > found.createdAt) found = s;
      }
    }
    return found;
  }, [countSessions, effectiveWh]);

  const history = useMemo(
    () =>
      [...countSessions].sort(
        (a, b) => (b.appliedAt ?? b.createdAt) - (a.appliedAt ?? a.createdAt)
      ),
    [countSessions]
  );

  const startSession = () => {
    if (!effectiveWh) return;
    const s = createCountSession(effectiveWh);
    if (s) toast.success("جلسه شمردن آغاز شد — تعداد واقعی کالاها را وارد کنید");
    else toast.error("ایجاد جلسه شمردن ناموفق بود");
  };

  return (
    <div className="space-y-4">
      <SectionCard
        title="جلسه شمردن انبار"
        icon={ClipboardCheck}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Select value={effectiveWh} onValueChange={setWhId}>
              <SelectTrigger aria-label="انتخاب انبار برای انبارگردانی" className="h-9 w-44 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {warehouses.map((w) => (
                  <SelectItem key={w.id} value={w.id}>
                    {w.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              size="sm"
              className="h-9 gap-1.5 text-xs"
              onClick={startSession}
              disabled={!effectiveWh || goods.length === 0}
            >
              <Plus className="h-4 w-4" />
              شروع جلسه شمردن
            </Button>
          </div>
        }
      >
        {goods.length === 0 ? (
          <EmptyState
            icon={ClipboardCheck}
            title="کالایی برای انبارگردانی وجود ندارد"
            desc="انبارگردانی روی کالاهایی با نوع «کالا» انجام می‌شود — ابتدا کالا اضافه کنید."
          />
        ) : openForWh ? (
          <OpenSessionCard key={openForWh.id} session={openForWh} />
        ) : (
          <EmptyState
            icon={ClipboardCheck}
            title="جلسه شمردن فعالی برای این انبار وجود ندارد"
            desc="با شروع جلسه شمردن، فهرست کامل کالاهای این انبار با موجودی دفتری برای ورود تعداد واقعی آماده می‌شود."
            action={
              <Button className="gap-1.5" onClick={startSession} disabled={!effectiveWh}>
                <Plus className="h-4 w-4" />
                شروع جلسه شمردن
              </Button>
            }
          />
        )}
      </SectionCard>

      {/* تاریخچه جلسه‌های شمردن */}
      <SectionCard title="تاریخچه جلسه‌های شمردن" icon={History}>
        {history.length === 0 ? (
          <EmptyState
            icon={History}
            title="تاریخچه‌ای وجود ندارد"
            desc="جلسه‌های شمردن پس از ایجاد یا اعمال، اینجا نمایش داده می‌شوند."
          />
        ) : (
          <div className="space-y-2">
            {history.map((s) => (
              <div
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card px-3 py-2.5 transition-colors hover:border-primary/40"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-tint">
                    <ClipboardCheck className="h-4 w-4 text-brand" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[13px] font-bold">{s.warehouseName}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {s.appliedAt ? `اعمال در ${faDate(s.appliedAt)}` : `ایجاد در ${faDate(s.createdAt)}`} —{" "}
                      {faNum(s.lines.length)} قلم
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    variant="secondary"
                    className={cn(
                      "border-transparent font-bold",
                      s.status === "applied" ? "bg-success-soft text-success" : "bg-warning-soft text-warning"
                    )}
                  >
                    {s.status === "applied" ? "اعمال‌شده" : "در جریان"}
                  </Badge>
                  {s.status === "open" && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 text-xs"
                      onClick={() => setWhId(s.warehouseId)}
                    >
                      مشاهده
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  );
}

/* ---------------- کارت جلسه شمردن باز ---------------- */

function OpenSessionCard({ session }: { session: CountSession }) {
  const updateCountLine = useStore((s) => s.updateCountLine);
  const applyCountSession = useStore((s) => s.applyCountSession);
  const deleteCountSession = useStore((s) => s.deleteCountSession);

  const [note, setNote] = useState("");
  const [applyOpen, setApplyOpen] = useState(false);
  const [delOpen, setDelOpen] = useState(false);

  const countedCount = session.lines.filter((l) => l.countedQty !== null).length;
  const diffCount = session.lines.filter(
    (l) => l.countedQty !== null && Math.round(l.countedQty) - l.systemQty !== 0
  ).length;

  const apply = () => {
    const res = applyCountSession(session.id);
    if (res.ok) toast.success(`انبارگردانی اعمال شد — ${faNum(diffCount)} سند اصلاح ثبت شد`);
    else toast.error(res.error ?? "اعمال انبارگردانی ناموفق بود");
  };

  const remove = () => {
    deleteCountSession(session.id);
    toast.success("جلسه شمردن حذف شد");
  };

  return (
    <div className="space-y-4">
      {/* نوار خلاصه جلسه */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-tint px-3 py-2.5">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-extrabold text-brand">انبار: {session.warehouseName}</span>
          <span className="text-muted-foreground">— ایجاد {faDate(session.createdAt)}</span>
        </div>
        <div className="flex items-center gap-3 text-[11px]">
          <span className="text-muted-foreground">
            شمرده‌شده: <b className="tabular-nums text-foreground">{faNum(countedCount)}</b> از{" "}
            {faNum(session.lines.length)}
          </span>
          <span className="text-muted-foreground">
            مغایرت:{" "}
            <b className={cn("tabular-nums", diffCount > 0 ? "text-danger-text" : "text-foreground")}>
              {faNum(diffCount)}
            </b>
          </span>
        </div>
      </div>

      {/* جدول خطوط شمردن */}
      <div className="max-h-96 overflow-y-auto rounded-xl border">
        <Table className="min-w-[640px]">
          <TableHeader>
            <TableRow className="bg-muted/60 hover:bg-muted/60">
              <TableHead>کالا</TableHead>
              <TableHead className="text-center">موجودی دفتری</TableHead>
              <TableHead className="text-center">تعداد واقعی شمارش‌شده</TableHead>
              <TableHead className="text-center">مغایرت</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {session.lines.map((line) => {
              const counted = line.countedQty;
              const diff = counted === null ? null : Math.round(counted) - line.systemQty;
              return (
                <TableRow key={line.productId} className="transition-colors">
                  <TableCell className="text-[13px] font-bold">{line.productName}</TableCell>
                  <TableCell className="text-center tabular-nums text-muted-foreground">
                    {faNum(line.systemQty)}
                  </TableCell>
                  <TableCell className="text-center">
                    <QtyInput
                      className="mx-auto h-9 w-24"
                      value={counted ?? 0}
                      onChange={(n) => updateCountLine(session.id, line.productId, n > 0 ? n : null)}
                    />
                  </TableCell>
                  <TableCell className="text-center tabular-nums">
                    {diff === null ? (
                      <span className="text-muted-foreground">—</span>
                    ) : (
                      <span
                        className={cn(
                          "font-extrabold",
                          diff > 0 ? "text-success" : diff < 0 ? "text-danger-text" : "text-muted-foreground"
                        )}
                      >
                        {signedText(diff)}
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {/* پاورقی جلسه */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="توضیح جلسه شمردن (اختیاری)"
          aria-label="توضیح جلسه شمردن"
          className="h-10 max-w-xs"
        />
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            className="gap-1.5 text-danger-text hover:bg-danger-soft hover:text-danger-text"
            onClick={() => setDelOpen(true)}
          >
            <Trash2 className="h-4 w-4" />
            حذف جلسه
          </Button>
          <Button className="gap-1.5" onClick={() => setApplyOpen(true)}>
            <ClipboardCheck className="h-4 w-4" />
            اعمال تعدیل‌ها
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={applyOpen}
        onOpenChange={setApplyOpen}
        danger={false}
        confirmLabel="اعمال"
        title="اعمال انبارگردانی"
        message={`برای هر مغایرت یک سند اصلاح موجودی ثبت می‌شود. تعداد مغایرت‌های فعلی: ${faNum(diffCount)}`}
        onConfirm={apply}
      />
      <ConfirmDialog
        open={delOpen}
        onOpenChange={setDelOpen}
        title="حذف جلسه شمردن"
        message="جلسه شمردن و همه مقادیر شمارش‌شده حذف شود؟ این عملیات قابل بازگشت نیست."
        onConfirm={remove}
      />
    </div>
  );
}

/* ---------------- تب ۵: انبارها ---------------- */

function WarehousesTab() {
  const warehouses = useStore((s) => s.warehouses);
  const products = useStore((s) => s.products);
  const movements = useStore((s) => s.stockMovements);
  const currency = useStore((s) => s.profile.currency);
  const addWarehouse = useStore((s) => s.addWarehouse);
  const setDefaultWarehouse = useStore((s) => s.setDefaultWarehouse);
  const deleteWarehouse = useStore((s) => s.deleteWarehouse);

  const goods = useMemo(() => products.filter((p) => p.type === "goods"), [products]);
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [editTarget, setEditTarget] = useState<Warehouse | null>(null);
  const [delTarget, setDelTarget] = useState<Warehouse | null>(null);

  const stats = useMemo(() => {
    const map = new Map<string, { items: number; value: number }>();
    for (const w of warehouses) {
      let items = 0;
      let value = 0;
      for (const p of goods) {
        const st = stockOf(p.id, w.id, movements);
        if (st > 0) {
          items += 1;
          value += st * p.purchasePrice;
        }
      }
      map.set(w.id, { items, value });
    }
    return map;
  }, [warehouses, goods, movements]);

  const submitAdd = () => {
    const n = name.trim();
    if (!n) {
      toast.error("نام انبار را وارد کنید");
      return;
    }
    addWarehouse(n, note.trim());
    toast.success(`انبار «${n}» ثبت شد`);
    setName("");
    setNote("");
  };

  const confirmDelete = () => {
    if (!delTarget) return;
    const res = deleteWarehouse(delTarget.id);
    if (res.ok) toast.success(`انبار «${delTarget.name}» حذف شد`);
    else toast.error(res.error ?? "حذف انبار ناموفق بود");
    setDelTarget(null);
  };

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {warehouses.map((w) => {
        const st = stats.get(w.id) ?? { items: 0, value: 0 };
        return (
          <div
            key={w.id}
            className="flex flex-col rounded-2xl border bg-card p-4 transition-colors hover:border-primary/40"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-tint">
                  <WarehouseIcon className="h-5 w-5 text-brand" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-extrabold">{w.name}</p>
                  <p className="truncate text-[11px] text-muted-foreground">{w.note || "بدون توضیح"}</p>
                </div>
              </div>
              {w.isDefault && (
                <Badge variant="secondary" className="shrink-0 border-transparent bg-success-soft text-success">
                  پیش‌فرض
                </Badge>
              )}
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-muted p-2.5 text-center">
                <p className="text-[10px] text-muted-foreground">کالاهای موجود</p>
                <p className="mt-0.5 text-sm font-extrabold tabular-nums">{faNum(st.items)}</p>
              </div>
              <div className="rounded-xl bg-muted p-2.5 text-center">
                <p className="text-[10px] text-muted-foreground">ارزش به خرید</p>
                <p className="mt-0.5 truncate text-sm font-extrabold tabular-nums">
                  {fmtMoney(st.value, currency)}
                </p>
              </div>
            </div>

            <div className="mt-3 flex items-center gap-2 border-t pt-3">
              <Button variant="outline" size="sm" className="h-8 flex-1 gap-1 text-xs" onClick={() => setEditTarget(w)}>
                <Pencil className="h-3.5 w-3.5" />
                ویرایش
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-8 flex-1 gap-1 text-xs"
                disabled={w.isDefault}
                onClick={() => {
                  setDefaultWarehouse(w.id);
                  toast.success(`«${w.name}» به‌عنوان انبار پیش‌فرض تنظیم شد`);
                }}
              >
                <Star className="h-3.5 w-3.5" />
                پیش‌فرض
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 shrink-0 text-danger-text hover:bg-danger-soft hover:text-danger-text"
                aria-label={`حذف انبار ${w.name}`}
                onClick={() => setDelTarget(w)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
        );
      })}

      {/* فرم افزودن انبار */}
      <div className="flex flex-col rounded-2xl border border-dashed bg-card p-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted">
            <Plus className="h-5 w-5 text-muted-foreground" />
          </span>
          <p className="text-sm font-extrabold">افزودن انبار جدید</p>
        </div>
        <div className="mt-3 flex flex-1 flex-col justify-between gap-2">
          <div className="space-y-2">
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="نام انبار (مثلاً انبار شعبه دو)"
              aria-label="نام انبار جدید"
            />
            <Input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="توضیح (اختیاری)"
              aria-label="توضیح انبار جدید"
            />
          </div>
          <Button className="mt-2 w-full gap-1.5" onClick={submitAdd} disabled={!name.trim()}>
            <Plus className="h-4 w-4" />
            افزودن انبار
          </Button>
        </div>
      </div>

      {editTarget && <EditWarehouseDialog wh={editTarget} onClose={() => setEditTarget(null)} />}
      <ConfirmDialog
        open={delTarget !== null}
        onOpenChange={(o) => { if (!o) setDelTarget(null); }}
        title="حذف انبار"
        message={
          delTarget
            ? `انبار «${delTarget.name}» حذف شود؟ انبار پیش‌فرض، آخرین انبار یا انباری با گردش ثبت‌شده قابل حذف نیست.`
            : ""
        }
        onConfirm={confirmDelete}
      />
    </div>
  );
}

/* ---------------- دیالوگ ویرایش انبار ---------------- */

function EditWarehouseDialog({ wh, onClose }: { wh: Warehouse; onClose: () => void }) {
  const updateWarehouse = useStore((s) => s.updateWarehouse);
  const [name, setName] = useState(wh.name);
  const [note, setNote] = useState(wh.note);

  const submit = () => {
    const n = name.trim();
    if (!n) {
      toast.error("نام انبار را وارد کنید");
      return;
    }
    updateWarehouse(wh.id, { name: n, note: note.trim() });
    toast.success("اطلاعات انبار به‌روزرسانی شد");
    onClose();
  };

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent dir="rtl" className="max-h-[85vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Pencil className="h-5 w-5 text-brand" />
            ویرایش انبار
          </DialogTitle>
          <DialogDescription>نام و توضیح انبار را ویرایش کنید</DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="wh-name">نام انبار</Label>
            <Input id="wh-name" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="wh-note">توضیح</Label>
            <Textarea id="wh-note" value={note} onChange={(e) => setNote(e.target.value)} rows={2} />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            انصراف
          </Button>
          <Button onClick={submit}>ذخیره تغییرات</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
