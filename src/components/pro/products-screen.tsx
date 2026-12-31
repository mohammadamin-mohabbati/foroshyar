"use client";

/* فروش‌یار — صفحه کالاها و خدمات
   فهرست کالا/خدمت، دسته‌بندی‌ها، موجودی، تاریخچه قیمت */

import { useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Barcode,
  Coins,
  FileUp,
  FolderTree,
  History,
  ImagePlus,
  MoreVertical,
  Package,
  Pencil,
  Plus,
  Trash2,
  TrendingDown,
  TrendingUp,
  Warehouse,
  Wrench,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { BarcodeLabelsDialog } from "@/components/pro/barcode-labels-dialog";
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import {
  Chip,
  ConfirmDialog,
  EmptyState,
  MoneyInput,
  PageHeader,
  QtyInput,
  SearchInput,
  SectionCard,
  StatCard,
  TypeBadge,
} from "@/components/pro/ui";
import { STOCK_STATUS_LABEL, fmtMoney, stockInfoOf, stockOf, type StockStatus } from "@/lib/pro/helpers";
import { useStore } from "@/lib/pro/store";
import { UNITS, type Product, type ProductType, type StockMovement } from "@/lib/pro/types";
import { faDate, faNum } from "@/lib/persian";
import { fileToDataUrl } from "@/lib/image";
import { cn } from "@/lib/utils";

/* ---------------- پالت رنگ وضعیت انبار ---------------- */

const STOCK_TONE: Record<StockStatus, string> = {
  ok: "bg-success-soft text-success",
  low: "bg-warning-soft text-warning",
  out: "bg-danger-soft text-danger-text",
  high: "bg-muted text-muted-foreground",
  no: "bg-muted text-muted-foreground",
};

const STOCK_NUM_TONE: Record<StockStatus, string> = {
  ok: "text-foreground",
  low: "font-extrabold text-warning",
  out: "font-extrabold text-danger-text",
  high: "text-muted-foreground",
  no: "text-muted-foreground",
};

/* مرجع پایدار برای حالت بدون گردش انبار */
const EMPTY_MOVEMENTS: StockMovement[] = [];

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

type ProductFilter = "all" | "goods" | "service" | "low";

export function ProductsScreen() {
  const currency = useStore((s) => s.profile.currency);
  const products = useStore((s) => s.products);
  const categories = useStore((s) => s.categories);
  const stockMovements =
    useStore((s) => (s as { stockMovements?: StockMovement[] }).stockMovements) ?? EMPTY_MOVEMENTS;
  const deleteProduct = useStore((s) => s.deleteProduct);

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<ProductFilter>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [catOpen, setCatOpen] = useState(false);
  const [historyProduct, setHistoryProduct] = useState<Product | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  /* برچسب بارکد و ورود از فایل */
  const [labelsOpen, setLabelsOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  /* آمار کلی */
  const stats = useMemo(() => {
    let goods = 0;
    let services = 0;
    let value = 0;
    let warn = 0;
    for (const p of products) {
      if (p.type === "goods") {
        goods += 1;
        const stock = Math.max(0, stockOf(p.id, null, stockMovements));
        value += stock * p.purchasePrice;
        const st = stockInfoOf(p, stockOf(p.id, null, stockMovements)).status;
        if (st === "low" || st === "out") warn += 1;
      } else {
        services += 1;
      }
    }
    return { goods, services, value, warn };
  }, [products, stockMovements]);

  /* گزینه‌های دسته با ترتیب والد → فرزند */
  const catOptions = useMemo(() => {
    const byId = new Map(categories.map((c) => [c.id, c]));
    const roots = categories
      .filter((c) => !c.parentId || !byId.has(c.parentId))
      .sort((a, b) => a.createdAt - b.createdAt);
    const out: { id: string; name: string; child: boolean }[] = [];
    for (const r of roots) {
      out.push({ id: r.id, name: r.name, child: false });
      for (const ch of categories.filter((c) => c.parentId === r.id).sort((a, b) => a.createdAt - b.createdAt)) {
        out.push({ id: ch.id, name: ch.name, child: true });
      }
    }
    return out;
  }, [categories]);

  const catNameOf = useMemo(() => new Map(categories.map((c) => [c.id, c.name])), [categories]);

  /* فهرست فیلترشده */
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (filter === "goods" && p.type !== "goods") return false;
      if (filter === "service" && p.type !== "service") return false;
      if (categoryFilter !== "all" && p.categoryId !== categoryFilter) return false;
      if (filter === "low") {
        if (p.type !== "goods") return false;
        const st = stockInfoOf(p, stockOf(p.id, null, stockMovements)).status;
        if (st !== "low" && st !== "out") return false;
      }
      if (q && !p.name.toLowerCase().includes(q) && !p.code.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [products, search, filter, categoryFilter, stockMovements]);

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="کالاها و خدمات"
        icon={Package}
        actions={
          <>
            <Button variant="outline" onClick={() => setImportOpen(true)}>
              <FileUp className="h-4 w-4" />
              ورود از فایل
            </Button>
            <Button variant="outline" onClick={() => setLabelsOpen(true)}>
              <Barcode className="h-4 w-4" />
              برچسب بارکد
            </Button>
            <Button variant="outline" onClick={() => setCatOpen(true)}>
              <FolderTree className="h-4 w-4" />
              دسته‌بندی‌ها
            </Button>
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              کالای جدید
            </Button>
          </>
        }
      />

      {/* آمار */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard label="تعداد کالاها" value={faNum(stats.goods)} icon={Package} tone="brand" />
        <StatCard label="تعداد خدمات" value={faNum(stats.services)} icon={Wrench} tone="neutral" />
        <StatCard label="ارزش انبار" value={fmtMoney(stats.value, currency)} icon={Coins} tone="success" />
        <StatCard
          label="هشدار کمبود"
          value={faNum(stats.warn)}
          hint="کالاهای کم‌موجود یا تمام‌شده"
          icon={AlertTriangle}
          tone={stats.warn > 0 ? "warning" : "neutral"}
        />
      </div>

      {/* جدول */}
      <SectionCard>
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="جستجو بر اساس نام یا کد..."
            className="w-full sm:w-72"
          />
          <div className="flex flex-wrap items-center gap-1.5">
            <Chip active={filter === "all"} onClick={() => setFilter("all")} count={products.length}>
              همه
            </Chip>
            <Chip active={filter === "goods"} onClick={() => setFilter("goods")} count={stats.goods}>
              کالا
            </Chip>
            <Chip active={filter === "service"} onClick={() => setFilter("service")} count={stats.services}>
              خدمات
            </Chip>
            <Chip active={filter === "low"} onClick={() => setFilter("low")} count={stats.warn}>
              کم‌موجود
            </Chip>
          </div>
          <div className="ms-auto">
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="h-10 w-44 text-xs" aria-label="فیلتر دسته‌بندی">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="max-h-64">
                <SelectItem value="all">همه دسته‌ها</SelectItem>
                {catOptions.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.child ? `— ${c.name}` : c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="mt-4">
          {products.length === 0 ? (
            <EmptyState
              icon={Package}
              title="هنوز کالایی ثبت نشده"
              desc="اولین کالا یا خدمت خود را اضافه کنید تا فهرست اینجا نمایش داده شود."
              action={
                <Button onClick={openCreate}>
                  <Plus className="h-4 w-4" />
                  کالای جدید
                </Button>
              }
            />
          ) : filtered.length === 0 ? (
            <EmptyState title="موردی یافت نشد" desc="عبارت جستجو یا فیلترها را تغییر دهید." />
          ) : (
            <div className="overflow-x-auto">
              <Table className="min-w-[900px]">
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-14">تصویر</TableHead>
                    <TableHead>نام کالا</TableHead>
                    <TableHead>دسته</TableHead>
                    <TableHead>نوع</TableHead>
                    <TableHead>واحد</TableHead>
                    <TableHead>قیمت خرید</TableHead>
                    <TableHead>قیمت فروش</TableHead>
                    <TableHead>موجودی</TableHead>
                    <TableHead>وضعیت</TableHead>
                    <TableHead className="w-12">عملیات</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((p) => {
                    const info = p.type === "goods" ? stockInfoOf(p, stockOf(p.id, null, stockMovements)) : null;
                    return (
                      <TableRow key={p.id} className="transition-colors hover:bg-muted/40">
                        <TableCell>
                          {p.image ? (
                            <img src={p.image} alt={p.name} className="h-10 w-10 rounded-lg object-cover" />
                          ) : (
                            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted">
                              <Package className="h-4 w-4 text-muted-foreground" />
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          <p className="text-sm font-bold">{p.name}</p>
                          {p.code && (
                            <p dir="ltr" className="mt-0.5 text-left text-[11px] tabular-nums text-muted-foreground">
                              {p.code}
                            </p>
                          )}
                        </TableCell>
                        <TableCell>
                          {p.categoryId && catNameOf.get(p.categoryId) ? (
                            <Badge variant="secondary" className="border-transparent bg-muted font-bold text-foreground">
                              {catNameOf.get(p.categoryId)}
                            </Badge>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <TypeBadge type={p.type} />
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">{p.unit}</TableCell>
                        <TableCell className="tabular-nums text-sm">{fmtMoney(p.purchasePrice, currency)}</TableCell>
                        <TableCell className="tabular-nums text-sm font-bold">{fmtMoney(p.salePrice, currency)}</TableCell>
                        <TableCell>
                          {info ? (
                            <div>
                              <span className={cn("text-sm tabular-nums", STOCK_NUM_TONE[info.status])}>
                                {faNum(info.stock)}
                              </span>
                              {p.minStock > 0 && (
                                <p className="mt-0.5 text-[10px] text-muted-foreground">حداقل: {faNum(p.minStock)}</p>
                              )}
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {info ? (
                            <Badge variant="secondary" className={cn("border-transparent font-bold", STOCK_TONE[info.status])}>
                              {STOCK_STATUS_LABEL[info.status]}
                            </Badge>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" aria-label={`عملیات ${p.name}`}>
                                <MoreVertical className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="start" className="w-44">
                              <DropdownMenuItem
                                onClick={() => {
                                  setEditing(p);
                                  setFormOpen(true);
                                }}
                              >
                                <Pencil className="h-4 w-4" />
                                ویرایش
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => setHistoryProduct(p)}>
                                <History className="h-4 w-4" />
                                تاریخچه قیمت
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                className="text-danger-text focus:text-danger-text"
                                onClick={() => setDeleteTarget(p)}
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

      {/* فرم کالا */}
      <ProductFormDialog open={formOpen} onOpenChange={setFormOpen} product={editing} />

      {/* مدیریت دسته‌بندی‌ها */}
      <CategoryManagerDialog open={catOpen} onOpenChange={setCatOpen} />

      {/* تاریخچه قیمت */}
      <PriceHistoryDialog
        product={historyProduct}
        open={historyProduct !== null}
        onOpenChange={(o) => {
          if (!o) setHistoryProduct(null);
        }}
      />

      {/* تأیید حذف کالا */}
      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(o) => {
          if (!o) setDeleteTarget(null);
        }}
        title="حذف کالا"
        message={deleteTarget ? `کالای «${deleteTarget.name}» از فهرست حذف می‌شود؛ فاکتورها و گردش‌های قبلی حفظ می‌شوند.` : ""}
        onConfirm={() => {
          if (deleteTarget) {
            deleteProduct(deleteTarget.id);
            toast.success("کالا حذف شد");
          }
        }}
      />

      {/* چاپ برگه برچسب بارکد — کالاهای فیلترشده */}
      <BarcodeLabelsDialog
        open={labelsOpen}
        onOpenChange={setLabelsOpen}
        productIds={filtered.map((p) => p.id)}
      />

      {/* ورود کالاها از فایل اکسل/CSV */}
      <ImportDialog open={importOpen} onOpenChange={setImportOpen} kind="products" />
    </div>
  );
}

/* ---------------- فرم ثبت / ویرایش کالا ---------------- */

function ProductFormDialog({
  open,
  onOpenChange,
  product,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  product: Product | null;
}) {
  const currency = useStore((s) => s.profile.currency);
  const categories = useStore((s) => s.categories);
  const warehouses = useStore((s) => s.warehouses);
  const addProduct = useStore((s) => s.addProduct);
  const updateProduct = useStore((s) => s.updateProduct);

  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [categoryId, setCategoryId] = useState("none");
  const [type, setType] = useState<ProductType>("goods");
  const [unit, setUnit] = useState(UNITS[0]);
  const [purchasePrice, setPurchasePrice] = useState(0);
  const [salePrice, setSalePrice] = useState(0);
  const [minStock, setMinStock] = useState(0);
  const [maxStock, setMaxStock] = useState(0);
  const [image, setImage] = useState("");
  const [note, setNote] = useState("");
  const [active, setActive] = useState(true);
  const [initialQty, setInitialQty] = useState(0);
  const [initialWh, setInitialWh] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const isEdit = product !== null;

  useEffect(() => {
    if (!open) return;
    if (product) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- ریست فرم هنگام باز شدن دیالوگ/واکنش به فلگ فروشگاه
      setName(product.name);
      setCode(product.code);
      setCategoryId(product.categoryId ?? "none");
      setType(product.type);
      setUnit(product.unit);
      setPurchasePrice(product.purchasePrice);
      setSalePrice(product.salePrice);
      setMinStock(product.minStock);
      setMaxStock(product.maxStock);
      setImage(product.image);
      setNote(product.note);
      setActive(product.active);
    } else {
      setName("");
      setCode("");
      setCategoryId("none");
      setType("goods");
      setUnit(UNITS[0]);
      setPurchasePrice(0);
      setSalePrice(0);
      setMinStock(0);
      setMaxStock(0);
      setImage("");
      setNote("");
      setActive(true);
      setInitialQty(0);
      const def = warehouses.find((w) => w.isDefault) ?? warehouses[0];
      setInitialWh(def?.id ?? "");
    }
  }, [open, product, warehouses]);

  /* گزینه‌های دسته — والد و بعد فرزندان با تورفتگی */
  const catOptions = useMemo(() => {
    const byId = new Map(categories.map((c) => [c.id, c]));
    const roots = categories
      .filter((c) => !c.parentId || !byId.has(c.parentId))
      .sort((a, b) => a.createdAt - b.createdAt);
    const out: { id: string; name: string; child: boolean }[] = [];
    for (const r of roots) {
      out.push({ id: r.id, name: r.name, child: false });
      for (const ch of categories.filter((c) => c.parentId === r.id).sort((a, b) => a.createdAt - b.createdAt)) {
        out.push({ id: ch.id, name: ch.name, child: true });
      }
    }
    return out;
  }, [categories]);

  const onPickImage = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    fileToDataUrl(f, 480)
      .then((url) => setImage(url))
      .catch(() => toast.error("بارگذاری تصویر ناموفق بود"));
  };

  const save = () => {
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      toast.error("نام کالا باید حداقل ۲ نویسه باشد");
      return;
    }
    const fields = {
      name: trimmed,
      code: code.trim(),
      categoryId: categoryId === "none" ? null : categoryId,
      type,
      unit,
      purchasePrice,
      salePrice,
      minStock,
      maxStock,
      image,
      note,
      active,
    };
    if (product) {
      updateProduct(product.id, fields);
      toast.success("کالا ویرایش شد");
    } else {
      if (type === "goods" && initialQty > 0) {
        if (!initialWh) {
          toast.error("انبار موجودی اولیه را انتخاب کنید");
          return;
        }
        addProduct(fields, { warehouseId: initialWh, qty: initialQty });
      } else {
        addProduct(fields);
      }
      toast.success("کالا ثبت شد");
    }
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{isEdit ? "ویرایش کالا" : "کالای جدید"}</DialogTitle>
          <DialogDescription>
            {isEdit ? "اطلاعات کالا را ویرایش کنید؛ تغییر قیمت در تاریخچه ثبت می‌شود." : "مشخصات کالا یا خدمت را وارد کنید."}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 md:grid-cols-2">
          <Field label="نام کالا *" className="md:col-span-2">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="مثلاً نوشیدنی انرژی‌زا" />
          </Field>

          <Field label="بارکد / کد">
            <Input
              dir="ltr"
              className="text-left tabular-nums"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="اختیاری"
            />
          </Field>

          <Field label="دسته‌بندی">
            <Select value={categoryId} onValueChange={setCategoryId}>
              <SelectTrigger className="h-10">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="max-h-64">
                <SelectItem value="none">بدون دسته</SelectItem>
                {catOptions.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.child ? `— ${c.name}` : c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <Field label="نوع" hint="فقط کالاها موجودی انبار دارند">
            <Select
              value={type}
              onValueChange={(v) => {
                if (v === "goods" || v === "service") setType(v);
              }}
            >
              <SelectTrigger className="h-10">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="goods">کالا</SelectItem>
                <SelectItem value="service">خدمات</SelectItem>
              </SelectContent>
            </Select>
          </Field>

          <Field label="واحد">
            <Select value={unit} onValueChange={setUnit}>
              <SelectTrigger className="h-10">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="max-h-64">
                {UNITS.map((u) => (
                  <SelectItem key={u} value={u}>
                    {u}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <Field label="قیمت خرید">
            <MoneyInput value={purchasePrice} onChange={setPurchasePrice} />
          </Field>

          <Field label="قیمت فروش">
            <MoneyInput value={salePrice} onChange={setSalePrice} />
          </Field>

          <Field label="حداقل موجودی" hint="۰ = بدون هشدار کمبود">
            <QtyInput value={minStock} onChange={setMinStock} />
          </Field>

          <Field label="حداکثر موجودی" hint="۰ = بدون سقف">
            <QtyInput value={maxStock} onChange={setMaxStock} />
          </Field>

          <Field label="تصویر کالا" className="md:col-span-2">
            <div className="flex items-center gap-3">
              {image ? (
                <>
                  <img src={image} alt="تصویر کالا" className="h-16 w-16 shrink-0 rounded-xl border object-cover" />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-1.5 text-danger-text"
                    onClick={() => setImage("")}
                  >
                    <X className="h-4 w-4" />
                    حذف تصویر
                  </Button>
                </>
              ) : (
                <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-dashed bg-muted">
                  <Package className="h-5 w-5 text-muted-foreground" />
                </span>
              )}
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onPickImage} />
              <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
                <ImagePlus className="h-4 w-4" />
                انتخاب تصویر
              </Button>
            </div>
          </Field>

          <Field label="توضیحات" className="md:col-span-2">
            <Textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="یادداشت اختیاری درباره کالا..."
              rows={3}
            />
          </Field>

          <div className="flex items-center justify-between rounded-xl border p-3 md:col-span-2">
            <div>
              <p className="text-xs font-bold">کالا فعال است</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">کالای غیرفعال را می‌توانید بعداً فعال کنید</p>
            </div>
            <Switch checked={active} onCheckedChange={setActive} aria-label="وضعیت فعال بودن کالا" />
          </div>

          {/* موجودی اولیه — فقط هنگام ثبت کالای جدید */}
          {!isEdit && type === "goods" && (
            <div className="rounded-xl border bg-muted/40 p-4 md:col-span-2">
              <p className="flex items-center gap-2 text-xs font-extrabold">
                <Warehouse className="h-4 w-4 text-brand" />
                موجودی اولیه
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <Field label="انبار">
                  <Select value={initialWh} onValueChange={setInitialWh}>
                    <SelectTrigger className="h-10">
                      <SelectValue placeholder="انتخاب انبار" />
                    </SelectTrigger>
                    <SelectContent>
                      {warehouses.map((w) => (
                        <SelectItem key={w.id} value={w.id}>
                          {w.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="مقدار" hint="۰ = بدون موجودی اولیه">
                  <QtyInput value={initialQty} onChange={setInitialQty} />
                </Field>
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            انصراف
          </Button>
          <Button onClick={save}>{isEdit ? "ذخیره تغییرات" : "ثبت کالا"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ---------------- مدیریت دسته‌بندی‌ها ---------------- */

function CategoryManagerDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const categories = useStore((s) => s.categories);
  const products = useStore((s) => s.products);
  const addCategory = useStore((s) => s.addCategory);
  const updateCategory = useStore((s) => s.updateCategory);
  const deleteCategory = useStore((s) => s.deleteCategory);

  const [newName, setNewName] = useState("");
  const [newParent, setNewParent] = useState("none");
  const [renameId, setRenameId] = useState<string | null>(null);
  const [renameName, setRenameName] = useState("");
  const [deleteId, setDeleteId] = useState<string | null>(null);

  /* والد‌ها و فرزندان با ترتیب و تورفتگی */
  const ordered = useMemo(() => {
    const byId = new Map(categories.map((c) => [c.id, c]));
    const roots = categories
      .filter((c) => !c.parentId || !byId.has(c.parentId))
      .sort((a, b) => a.createdAt - b.createdAt);
    const out: { cat: (typeof categories)[number]; depth: number }[] = [];
    for (const r of roots) {
      out.push({ cat: r, depth: 0 });
      for (const ch of categories.filter((c) => c.parentId === r.id).sort((a, b) => a.createdAt - b.createdAt)) {
        out.push({ cat: ch, depth: 1 });
      }
    }
    return out;
  }, [categories]);

  const deleteTarget = deleteId !== null ? categories.find((c) => c.id === deleteId) ?? null : null;

  const addNew = () => {
    const n = newName.trim();
    if (n.length < 2) {
      toast.error("نام دسته باید حداقل ۲ نویسه باشد");
      return;
    }
    addCategory(n, newParent === "none" ? null : newParent);
    setNewName("");
    setNewParent("none");
    toast.success("دسته‌بندی اضافه شد");
  };

  const saveRename = () => {
    if (renameId === null) return;
    const n = renameName.trim();
    if (n.length < 2) {
      toast.error("نام دسته باید حداقل ۲ نویسه باشد");
      return;
    }
    updateCategory(renameId, n);
    toast.success("نام دسته ویرایش شد");
    setRenameId(null);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>دسته‌بندی‌ها</DialogTitle>
            <DialogDescription>مدیریت دسته‌بندی کالاها — زیرمجموعه‌ها زیر دسته والد نمایش داده می‌شوند.</DialogDescription>
          </DialogHeader>

          {/* فرم افزودن */}
          <div className="flex flex-wrap items-end gap-2 rounded-xl border bg-muted/40 p-3">
            <div className="min-w-40 flex-1 space-y-1.5">
              <Label className="text-xs font-bold">نام دسته</Label>
              <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="مثلاً نوشیدنی" />
            </div>
            <div className="w-44 space-y-1.5">
              <Label className="text-xs font-bold">دسته والد</Label>
              <Select value={newParent} onValueChange={setNewParent}>
                <SelectTrigger className="h-10">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">بدون والد</SelectItem>
                  {ordered
                    .filter((o) => o.depth === 0)
                    .map((o) => (
                      <SelectItem key={o.cat.id} value={o.cat.id}>
                        {o.cat.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <Button className="h-10" onClick={addNew}>
              <Plus className="h-4 w-4" />
              افزودن
            </Button>
          </div>

          {/* فهرست */}
          <div className="max-h-80 space-y-2 overflow-y-auto pl-1">
            {ordered.length === 0 ? (
              <p className="rounded-xl border border-dashed p-6 text-center text-xs text-muted-foreground">
                هنوز دسته‌ای ثبت نشده است.
              </p>
            ) : (
              ordered.map(({ cat, depth }) => {
                const count = products.filter((p) => p.categoryId === cat.id).length;
                return (
                  <div
                    key={cat.id}
                    className={cn(
                      "flex items-center justify-between gap-2 rounded-xl border bg-card p-3",
                      depth === 1 && "ms-6 border-dashed"
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <FolderTree className="h-4 w-4 shrink-0 text-brand" />
                      <span className="truncate text-sm font-bold">{cat.name}</span>
                      <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold text-muted-foreground">
                        {faNum(count)} کالا
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`ویرایش ${cat.name}`}
                        onClick={() => {
                          setRenameId(cat.id);
                          setRenameName(cat.name);
                        }}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`حذف ${cat.name}`}
                        className="text-danger-text hover:text-danger-text"
                        onClick={() => setDeleteId(cat.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* تغییر نام */}
      <Dialog
        open={renameId !== null}
        onOpenChange={(o) => {
          if (!o) setRenameId(null);
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>ویرایش نام دسته</DialogTitle>
            <DialogDescription>نام جدید دسته را وارد کنید.</DialogDescription>
          </DialogHeader>
          <Input
            value={renameName}
            onChange={(e) => setRenameName(e.target.value)}
            placeholder="نام دسته"
            onKeyDown={(e) => {
              if (e.key === "Enter") saveRename();
            }}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRenameId(null)}>
              انصراف
            </Button>
            <Button onClick={saveRename}>ذخیره</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* تأیید حذف دسته */}
      <ConfirmDialog
        open={deleteId !== null}
        onOpenChange={(o) => {
          if (!o) setDeleteId(null);
        }}
        title="حذف دسته‌بندی"
        message={
          deleteTarget
            ? `دسته «${deleteTarget.name}» حذف می‌شود؛ زیرمجموعه‌های آن به دسته والد منتقل و کالاهای این دسته بدون دسته می‌شوند.`
            : ""
        }
        onConfirm={() => {
          if (deleteId) {
            deleteCategory(deleteId);
            toast.success("دسته‌بندی حذف شد");
          }
        }}
      />
    </>
  );
}

/* ---------------- تاریخچه قیمت ---------------- */

function PriceHistoryDialog({
  product,
  open,
  onOpenChange,
}: {
  product: Product | null;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const currency = useStore((s) => s.profile.currency);
  const priceChanges = useStore((s) => s.priceChanges);

  const rows = useMemo(() => {
    if (!product || !open) return [];
    return priceChanges.filter((pc) => pc.productId === product.id).sort((a, b) => b.createdAt - a.createdAt);
  }, [product, open, priceChanges]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>تاریخچه قیمت</DialogTitle>
          <DialogDescription>{product?.name ?? ""}</DialogDescription>
        </DialogHeader>

        {rows.length === 0 ? (
          <EmptyState
            icon={History}
            title="تغییری ثبت نشده"
            desc="با ویرایش قیمت خرید یا فروش کالا، تغییرات اینجا نمایش داده می‌شود."
          />
        ) : (
          <div className="max-h-96 space-y-2 overflow-y-auto pl-1">
            {rows.map((pc) => {
              const pct = pc.oldPrice > 0 ? Math.round(((pc.newPrice - pc.oldPrice) / pc.oldPrice) * 100) : 0;
              const up = pct > 0;
              const down = pct < 0;
              return (
                <div key={pc.id} className="flex items-center justify-between gap-3 rounded-xl border p-3">
                  <div className="min-w-0">
                    <span className="block text-[11px] text-muted-foreground">{faDate(pc.createdAt)}</span>
                    <span className="mt-1 flex items-center gap-1.5 text-sm font-bold tabular-nums">
                      <span className="text-muted-foreground">{fmtMoney(pc.oldPrice, currency)}</span>
                      <ArrowLeft className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                      <span className={cn(up && "text-warning", down && "text-success")}>
                        {fmtMoney(pc.newPrice, currency)}
                      </span>
                    </span>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <Badge
                      variant="secondary"
                      className={cn(
                        "border-transparent text-[10px] font-bold",
                        pc.kind === "sale" ? "bg-tint text-brand" : "bg-muted text-foreground"
                      )}
                    >
                      {pc.kind === "sale" ? "فروش" : "خرید"}
                    </Badge>
                    {pct !== 0 && (
                      <Badge
                        variant="secondary"
                        className={cn(
                          "border-transparent text-[10px] font-bold tabular-nums",
                          up ? "bg-warning-soft text-warning" : "bg-success-soft text-success"
                        )}
                      >
                        {up ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                        {up ? "+" : "−"}
                        {faNum(Math.abs(pct))}٪
                      </Badge>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
