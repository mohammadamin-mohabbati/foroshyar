"use client";

/* انبارداری حرفه‌ای — موجودی کالاها، ورود/خروج و کارت کالا
   موجودی هر کالا از جمع گردش‌های انبار محاسبه می‌شود (سند حساب‌داری):
   موجودی اولیه + ورودها − خروج‌ها − فروش‌ها + مرجوعی‌ها */

import { useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Boxes,
  ClipboardList,
  History,
  Package,
  PackageX,
  TriangleAlert,
  Trash2,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import { faDate, faMoney, faNum, toFa } from "@/lib/persian";
import {
  STOCK_TYPE_LABEL,
  movementsOfProduct,
  productStock,
  stockStatuses,
  useStore,
  type Product,
  type StockMovement,
} from "@/lib/store";
import { EmptyState, FilterChip, QtyInput, ScreenHeader } from "./ui-bits";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export function WarehouseScreen({ onBack }: { onBack: () => void }) {
  const products = useStore((s) => s.products);
  const movements = useStore((s) => s.stockMovements);
  const currency = useStore((s) => s.profile.currency);

  const [filter, setFilter] = useState<"all" | "low">("all");
  const [cardProduct, setCardProduct] = useState<Product | null>(null);
  const [ioProduct, setIoProduct] = useState<{ p: Product; dir: "in" | "out" } | null>(null);
  const [deleting, setDeleting] = useState<StockMovement | null>(null);

  const goods = useMemo(() => products.filter((p) => p.type === "goods"), [products]);
  const statuses = useMemo(() => stockStatuses(products, movements), [products, movements]);

  const lowList = useMemo(
    () => goods.filter((p) => statuses.get(p.id)?.low),
    [goods, statuses]
  );

  const stockValue = useMemo(
    () =>
      goods.reduce(
        (sum, p) => sum + (statuses.get(p.id)?.stock ?? 0) * p.price,
        0
      ),
    [goods, statuses]
  );

  const list = useMemo(() => {
    if (filter === "low") return lowList;
    return goods;
  }, [filter, goods, lowList]);

  return (
    <div className="min-h-screen pb-24">
      <ScreenHeader title="انبارداری" onBack={onBack} />

      <div className="mx-auto w-full max-w-md space-y-4 px-4 pt-4">
        {/* کارت‌های آمار */}
        <section aria-label="آمار انبار" className="grid grid-cols-3 gap-2.5">
          <div className="rounded-2xl border bg-card p-3">
            <Boxes className="h-4.5 w-4.5 text-brand" />
            <p className="mt-2 text-lg font-extrabold tabular-nums">{toFa(goods.length)}</p>
            <p className="text-[10.5px] text-muted-foreground">کالای شمارش‌شونده</p>
          </div>
          <div
            className={cn(
              "rounded-2xl border bg-card p-3",
              lowList.length > 0 && "border-destructive/40 bg-destructive/5"
            )}
          >
            <TriangleAlert
              className={cn(
                "h-4.5 w-4.5",
                lowList.length > 0 ? "text-destructive" : "text-muted-foreground/40"
              )}
            />
            <p
              className={cn(
                "mt-2 text-lg font-extrabold tabular-nums",
                lowList.length > 0 && "text-destructive"
              )}
            >
              {toFa(lowList.length)}
            </p>
            <p className="text-[10.5px] text-muted-foreground">هشدار کمبود</p>
          </div>
          <div className="rounded-2xl border bg-card p-3">
            <Wallet className="h-4.5 w-4.5 text-brand" />
            <p className="mt-2 truncate text-sm font-extrabold tabular-nums text-brand">
              {faMoney(stockValue, currency)}
            </p>
            <p className="text-[10.5px] text-muted-foreground">ارزش موجودی</p>
          </div>
        </section>

        {/* هشدار کمبود */}
        {lowList.length > 0 && filter === "all" && (
          <section className="rounded-2xl border border-destructive/40 bg-destructive/5 p-3.5">
            <p className="flex items-center gap-1.5 text-xs font-extrabold text-destructive">
              <TriangleAlert className="h-4 w-4" />
              {toFa(lowList.length)} کالا به حداقل موجودی رسیده
            </p>
            <p className="mt-1 truncate text-[11px] leading-5 text-muted-foreground">
              {lowList.slice(0, 3).map((p) => p.name).join("، ")}
              {lowList.length > 3 ? " و ..." : ""}
            </p>
            <button
              type="button"
              onClick={() => setFilter("low")}
              className="mt-2 rounded-full bg-destructive px-3 py-1 text-[10.5px] font-bold text-white active:scale-95"
            >
              مشاهده کالاهای رو به اتمام
            </button>
          </section>
        )}

        {/* فیلتر */}
        <div className="flex gap-2 overflow-x-auto no-scrollbar">
          <FilterChip active={filter === "all"} onClick={() => setFilter("all")}>
            همه کالاها
          </FilterChip>
          <FilterChip active={filter === "low"} onClick={() => setFilter("low")}>
            کم‌موجود {lowList.length > 0 && `(${toFa(lowList.length)})`}
          </FilterChip>
        </div>

        {/* لیست کالاها */}
        <div className="space-y-2.5">
          {goods.length === 0 ? (
            <EmptyState
              icon={Package}
              title="هنوز کالای شمارش‌شونده‌ای ثبت نشده"
              subtitle="در تب «کالاها» کالاهای خود را با نوع «کالا» ثبت کنید تا موجودی‌شان در انبار مدیریت شود؛ خدمات به انبار ربط ندارند"
            />
          ) : list.length === 0 ? (
            <EmptyState
              icon={Boxes}
              title="خبری نیست!"
              subtitle="هیچ کالایی به حداقل موجودی نرسیده — همه‌چیز سر جایش است"
            />
          ) : (
            list.map((p) => {
              const st = statuses.get(p.id);
              const stock = st?.stock ?? 0;
              const low = !!st?.low;
              return (
                <div key={p.id} className="rounded-2xl border bg-card p-3.5">
                  <div className="flex items-center gap-3">
                    <span
                      className={cn(
                        "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl",
                        low ? "bg-destructive/10" : "bg-tint"
                      )}
                    >
                      <Package className={cn("h-5 w-5", low ? "text-destructive" : "text-brand")} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold">{p.name}</p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        واحد: {toFa(p.unit || "عدد")}
                        {p.minStock > 0 && ` · حداقل: ${faNum(p.minStock)}`}
                      </p>
                    </div>
                    <div className="shrink-0 text-left">
                      <p
                        className={cn(
                          "text-lg font-extrabold tabular-nums leading-6",
                          low ? "text-destructive" : "text-brand"
                        )}
                      >
                        {faNum(stock)}
                      </p>
                      {low ? (
                        <span className="flex items-center gap-0.5 text-[10px] font-bold text-destructive">
                          <TriangleAlert className="h-3 w-3" />
                          کمبود موجودی
                        </span>
                      ) : (
                        <span className="text-[10px] text-muted-foreground">
                          {faMoney(stock * p.price, currency)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setIoProduct({ p, dir: "in" })}
                      className="flex h-9 items-center justify-center gap-1.5 rounded-xl border border-success/40 bg-success/5 text-xs font-bold text-success transition-colors hover:bg-success/10 active:scale-95"
                    >
                      <ArrowDownLeft className="h-3.5 w-3.5" />
                      ورود کالا
                    </button>
                    <button
                      type="button"
                      onClick={() => setIoProduct({ p, dir: "out" })}
                      className="flex h-9 items-center justify-center gap-1.5 rounded-xl border border-destructive/40 bg-destructive/5 text-xs font-bold text-destructive transition-colors hover:bg-destructive/10 active:scale-95"
                    >
                      <ArrowUpRight className="h-3.5 w-3.5" />
                      خروج کالا
                    </button>
                    <button
                      type="button"
                      onClick={() => setCardProduct(p)}
                      className="flex h-9 items-center justify-center gap-1.5 rounded-xl border bg-background text-xs font-bold text-brand transition-colors hover:bg-tint active:scale-95"
                    >
                      <History className="h-3.5 w-3.5" />
                      کارت کالا
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* کارت کالا — تاریخچه گردش */}
      <Dialog open={!!cardProduct} onOpenChange={(o) => !o && setCardProduct(null)}>
        <DialogContent aria-describedby={undefined} className="mx-auto max-w-md rounded-3xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ClipboardList className="h-4 w-4 text-brand" />
              کارت کالا — {cardProduct?.name}
            </DialogTitle>
          </DialogHeader>
          {cardProduct && (
            <MovementHistory productId={cardProduct.id} onDelete={setDeleting} />
          )}
        </DialogContent>
      </Dialog>

      {/* دیالوگ ورود/خروج کالا */}
      {ioProduct && (
        <StockIoDialog
          product={ioProduct.p}
          dir={ioProduct.dir}
          onClose={() => setIoProduct(null)}
        />
      )}

      {/* تأیید حذف گردش دستی */}
      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent aria-describedby={undefined} className="mx-auto max-w-sm rounded-3xl">
          <AlertDialogHeader>
            <AlertDialogTitle>حذف گردش انبار</AlertDialogTitle>
            <AlertDialogDescription>
              این گردش دستی حذف شود؟ موجودی کالا بر اساس سندهای باقی‌مانده دوباره محاسبه می‌شود.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>انصراف</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={() => {
                if (deleting) {
                  useStore.getState().deleteStockMovement(deleting.id);
                  toast.success("گردش حذف شد");
                }
                setDeleting(null);
              }}
            >
              حذف
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/* ---------------- تاریخچه گردش یک کالا ---------------- */

function MovementHistory({
  productId,
  onDelete,
}: {
  productId: string;
  onDelete: (m: StockMovement) => void;
}) {
  const movements = useStore((s) => s.stockMovements);
  const products = useStore((s) => s.products);
  const list = useMemo(
    () => movementsOfProduct(productId, movements).reverse(),
    [movements, productId]
  );
  const product = products.find((p) => p.id === productId);
  const stock = productStock(productId, movements);

  return (
    <div className="space-y-3 pt-1">
      <div className="flex items-center justify-between rounded-xl bg-tint p-3 text-xs">
        <span className="font-extrabold text-deep">موجودی فعلی</span>
        <span className="text-sm font-extrabold tabular-nums text-brand">
          {faNum(stock)} {toFa(product?.unit || "عدد")}
        </span>
      </div>

      {list.length === 0 ? (
        <p className="rounded-xl border border-dashed py-8 text-center text-xs text-muted-foreground">
          هنوز گردشی برای این کالا ثبت نشده
        </p>
      ) : (
        <div className="max-h-80 space-y-1.5 overflow-y-auto fy-scrollbar pl-1">
          {list.map((m) => {
            const isIn = m.signed >= 0;
            const manual = m.type === "in" || m.type === "out" || m.type === "adjust";
            return (
              <div
                key={m.id}
                className="flex items-center gap-2.5 rounded-xl border bg-background p-2.5"
              >
                <span
                  className={cn(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                    isIn ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"
                  )}
                >
                  {isIn ? (
                    <ArrowDownLeft className="h-4 w-4" />
                  ) : (
                    <ArrowUpRight className="h-4 w-4" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold">{STOCK_TYPE_LABEL[m.type]}</p>
                  <p className="mt-0.5 text-[10px] text-muted-foreground">
                    {faDate(m.createdAt)}
                    {m.refLabel ? ` · ${m.refLabel}` : ""}
                    {m.note ? ` · ${m.note}` : ""}
                  </p>
                </div>
                <span
                  dir="ltr"
                  className={cn(
                    "shrink-0 text-xs font-extrabold tabular-nums",
                    isIn ? "text-success" : "text-destructive"
                  )}
                >
                  {isIn ? "+" : "−"}
                  {faNum(m.qty)}
                </span>
                {manual && (
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="حذف گردش"
                    className="h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive"
                    onClick={() => onDelete(m)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      )}

      <p className="text-center text-[10px] text-muted-foreground">
        گردش‌های «فروش» و «مرجوعی» خودکار با فاکتورها ثبت می‌شوند و حذف‌شدنی نیستند
      </p>
    </div>
  );
}

/* ---------------- دیالوگ ورود/خروج کالا ---------------- */

function StockIoDialog({
  product,
  dir,
  onClose,
}: {
  product: Product;
  dir: "in" | "out";
  onClose: () => void;
}) {
  const movements = useStore((s) => s.stockMovements);
  const stock = productStock(product.id, movements);
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState("");

  const isIn = dir === "in";

  function submit() {
    if (qty <= 0) {
      toast.error("مقدار را وارد کنید");
      return;
    }
    if (!isIn && qty > stock) {
      toast.error("موجودی کافی نیست");
      return;
    }
    const ok = useStore.getState().addStockMovement({
      productId: product.id,
      type: dir,
      qty,
      note: note.trim() || (isIn ? "رسید انبار" : "حواله انبار"),
    });
    if (ok) {
      toast.success(
        isIn
          ? `${faNum(qty)} ${product.unit || "عدد"} به انبار اضافه شد`
          : `${faNum(qty)} ${product.unit || "عدد"} از انبار خارج شد`
      );
      onClose();
    } else {
      toast.error("ثبت گردش ممکن نشد");
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent aria-describedby={undefined} className="mx-auto max-w-md rounded-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {isIn ? (
              <>
                <ArrowDownLeft className="h-4 w-4 text-success" />
                رسید انبار — ورود کالا
              </>
            ) : (
              <>
                <PackageX className="h-4 w-4 text-destructive" />
                حواله انبار — خروج کالا
              </>
            )}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 pt-2">
          <div className="flex items-center justify-between rounded-xl bg-muted/40 p-3">
            <span className="text-xs font-bold">{product.name}</span>
            <span className="text-xs tabular-nums text-muted-foreground">
              موجودی فعلی: {faNum(stock)}
            </span>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="io-qty">
              {isIn ? "مقدار ورود" : "مقدار خروج"} ({toFa(product.unit || "عدد")})
            </Label>
            <QtyInput
              value={qty}
              onChange={setQty}
              ariaLabel="مقدار"
              className="h-11 w-full rounded-xl text-base"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="io-note">توضیح (اختیاری)</Label>
            <Textarea
              id="io-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="مثلاً: خرید از تأمین‌کننده / ضایعات"
              rows={2}
              className="resize-none rounded-xl bg-muted/40"
            />
          </div>
          <Button
            onClick={submit}
            className={cn(
              "h-11 w-full rounded-xl font-bold",
              isIn
                ? "bg-success text-white hover:bg-success/90"
                : "bg-destructive text-white hover:bg-destructive/90"
            )}
          >
            {isIn ? "ثبت ورود" : "ثبت خروج"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
