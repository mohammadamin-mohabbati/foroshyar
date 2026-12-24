"use client";

/* استور مرکزی فروش‌یار — کاملاً آفلاین با localStorage */

import { create } from "zustand";
import {
  persist,
  createJSONStorage,
  type StateStorage,
} from "zustand/middleware";
import { toEnDigits } from "./persian";

export type ThemeId = "green" | "purple" | "pink" | "orange" | "turquoise" | "gold";
export type Currency = "toman" | "rial";
export type ProductType = "goods" | "service";
export type InvoiceStatus = "paid" | "pending";
export type DiscountType = "percent" | "amount";
export type ExportOrientation = "portrait" | "landscape";

/* وضعیت پرداخت مشتق‌شده — از رابطه paidAmount با جمع فاکتور */
export type PaymentState = "paid" | "partial" | "pending";

/* شناسه‌های صفحه — مرکزی تا همه صفحات یک قرارداد داشته باشند */
export type TabId = "home" | "invoices" | "customers" | "products";
export type Screen =
  | TabId
  | "settings"
  | "about"
  | "balances"
  | "editor"
  | "preview"
  | "warehouse"
  | "returns"
  | "price-stats";

/* کپشن پیش‌فرض اشتراک‌گذاری فاکتور — جاهای خالی با مشخصات فاکتور پر می‌شوند */
export const SHARE_CAPTION_PLACEHOLDERS = "{number} {customer} {total} {date} {shop}";
export const DEFAULT_SHARE_CAPTION = "فاکتور فروش {number} — {shop}\nمبلغ: {total}";

export interface Profile {
  name: string;
  businessName: string;
  businessPhone: string;
  businessAddress: string;
  avatar: string; // dataURL
  logo: string; // dataURL — بالای فاکتور
  stamp: string; // dataURL — مهر پایین فاکتور
  signature: string; // dataURL — امضا پایین فاکتور
  cardNumber: string; // شماره کارت — کادر پرداخت فاکتور
  accountNumber: string; // شماره حساب
  sheba: string; // شماره شبا
  bankName: string; // نام بانک
  accountHolder: string; // صاحب حساب
  nationalId: string; // کد ملی — برای ثبت چک صیادی (۱۰ رقم) و چاپ روی فاکتور
  shareCaption: string; // کپشن متن کنار فایل هنگام اشتراک‌گذاری — خالی = بدون متن
  currency: Currency;
  taxEnabled: boolean;
  taxRate: number;
  invoiceStart: number;
  footerThanks: string; // متن تشکر پای فاکتور — قابل تغییر؛ خالی = خط تشکر نمایش داده نشود
  footerNote: string; // متن دلخواه کنار متن تشکر پایین فاکتور — خالی = نمایش داده نشود
  exportOrientation: ExportOrientation; // جهت برگه خروجی PNG/JPG/PDF
  theme: ThemeId;
  dark: boolean;
  onboarded: boolean;
}

export interface Product {
  id: string;
  name: string;
  price: number;
  type: ProductType;
  unit: string;
  minStock: number; // حداقل موجودی — هشدار اتمام کالا (فقط کالا؛ ۰ = بدون هشدار)
  createdAt: number;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  address: string; // آدرس دقیق
  postalCode: string; // کدپستی (۱۰ رقم)
  sheba: string; // شماره شبا مشتری — بدون پیشوند IR
  createdAt: number;
}

export interface InvoiceItem {
  id: string;
  name: string;
  price: number;
  qty: number;
  unit: string;
  productId?: string; // اتصال قلم فاکتور به کالای ثبت‌شده — برای کسر انبار
  discountType?: DiscountType; // تخفیف جشنواره‌ای همین قلم (جدا از تخفیف کلی فاکتور)
  discountValue?: number; // مقدار تخفیف قلم — درصد (۰ تا ۱۰۰) یا مبلغ از قیمت واحد
}

export interface Invoice {
  id: string;
  number: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string; // آدرس دقیق مشتری — روی فاکتور چاپ می‌شود
  customerPostalCode: string; // کدپستی مشتری
  customerSheba: string; // شماره شبا مشتری — بدون پیشوند IR
  items: InvoiceItem[];
  discountType: DiscountType;
  discountValue: number;
  taxEnabled: boolean;
  taxRate: number;
  status: InvoiceStatus;
  paidAmount: number; // مبلغ پرداخت‌شده توسط مشتری — از ۰ تا جمع فاکتور (پرداخت جزئی)
  note: string;
  createdAt: number;
}

export interface Totals {
  subtotal: number; // جمع کل اقلام با قیمت اصلی
  itemsDiscount: number; // جمع تخفیف اقلام (جشنواره‌ای) — جدا از تخفیف کلی
  discount: number; // تخفیف کلی فاکتور
  tax: number;
  total: number;
}

/* ---------------- تخفیف جشنواره‌ای هر قلم فاکتور ---------------- */

/** آیا قلم تخفیف جشنواره‌ای دارد؟ */
export function hasItemDiscount(
  it: Pick<InvoiceItem, "discountType" | "discountValue">
): boolean {
  return (
    (it.discountType === "percent" || it.discountType === "amount") &&
    typeof it.discountValue === "number" &&
    it.discountValue > 0
  );
}

/** مبلغ تخفیف واحد قلم — درصدی یا مبلغی، هرگز بیشتر از قیمت واحد */
export function itemUnitDiscount(
  it: Pick<InvoiceItem, "price" | "discountType" | "discountValue">
): number {
  if (!hasItemDiscount(it)) return 0;
  const price = Math.max(0, it.price || 0);
  const d =
    it.discountType === "percent"
      ? Math.round((price * Math.min(it.discountValue ?? 0, 100)) / 100)
      : Math.min(it.discountValue ?? 0, price);
  return isFinite(d) && d > 0 ? Math.min(d, price) : 0;
}

/** قیمت واحد موثر قلم پس از تخفیف جشنواره‌ای — همان قیمت جدید که جای قیمت اصلی می‌نشیند */
export function itemUnitPrice(
  it: Pick<InvoiceItem, "price" | "discountType" | "discountValue">
): number {
  return Math.max(0, it.price || 0) - itemUnitDiscount(it);
}

/** جمع موثر قلم پس از تخفیف جشنواره‌ای */
export function itemLineTotal(
  it: Pick<InvoiceItem, "price" | "qty" | "discountType" | "discountValue">
): number {
  return itemUnitPrice(it) * Math.max(0, it.qty || 0);
}

/* عکس وضعیت کامل یک حساب کاربری — برای مدیریت چندحسابی؛
   حساب فعال خودش در استور اصلی زندگی می‌کند و حساب‌های غیرفعال
   با همین ساختار در استور حساب‌ها نگه‌داری می‌شوند */
export interface AccountSnapshot {
  profile: Profile;
  products: Product[];
  customers: Customer[];
  invoices: Invoice[];
  returns: ReturnDoc[];
  stockMovements: StockMovement[];
  priceChanges: PriceChange[];
  editorDraft: EditorDraft | null;
}

/* ---------------- انبارداری ---------------- */

/* نوع گردش کالا در انبار:
   initial     = موجودی اولیه هنگام ثبت کالا
   in          = رسید انبار (ورود دستی)
   out         = حواله انبار (خروج دستی)
   invoice_out = کسر خودکار هنگام صدور فاکتور
   return_in   = برگشت به انبار با ثبت مرجوعی
   adjust      = اصلاح موجودی (انبارگردانی) */
export type StockMovementType =
  | "initial"
  | "in"
  | "out"
  | "invoice_out"
  | "return_in"
  | "adjust";

export interface StockMovement {
  id: string;
  productId: string;
  productName: string; // اسنپ‌شات نام کالا — حتی بعد از حذف کالا باقی می‌ماند
  type: StockMovementType;
  qty: number; // مقدار مطلق مثبت
  signed: number; // مثبت = ورود، منفی = خروج
  refType?: "invoice" | "return" | "manual";
  refId?: string;
  refLabel?: string; // مثلاً «فاکتور ۱۰۲»
  note: string;
  createdAt: number;
}

export const STOCK_TYPE_LABEL: Record<StockMovementType, string> = {
  initial: "موجودی اولیه",
  in: "ورود کالا",
  out: "خروج کالا",
  invoice_out: "فروش",
  return_in: "مرجوعی",
  adjust: "اصلاح موجودی",
};

/* ---------------- مرجوعی ---------------- */

export type ReturnReason = "damaged" | "mismatch" | "customer" | "other";
export type RefundMethod = "cash" | "card" | "credit";

export const RETURN_REASON_LABEL: Record<ReturnReason, string> = {
  damaged: "آسیب‌دیدگی کالا",
  mismatch: "مغایرت کالا با سفارش",
  customer: "پشیمانی مشتری",
  other: "سایر",
};

export const REFUND_METHOD_LABEL: Record<RefundMethod, string> = {
  cash: "نقدی",
  card: "کارت‌خوان",
  credit: "اعتباری (کسر از مانده)",
};

export interface ReturnItem {
  id: string;
  name: string;
  price: number;
  qty: number;
  unit: string;
  productId?: string;
}

export interface ReturnDoc {
  id: string;
  number: string;
  invoiceId: string;
  invoiceNumber: string; // شماره فاکتور مرجع
  customerName: string;
  items: ReturnItem[];
  total: number;
  reason: ReturnReason;
  restock: boolean; // برگشت کالا به انبار
  refundMethod: RefundMethod;
  note: string;
  createdAt: number;
}

/* ---------------- آمار تغییرات قیمت ---------------- */

export interface PriceChange {
  id: string;
  productId: string;
  productName: string;
  oldPrice: number;
  newPrice: number;
  source: "manual";
  createdAt: number;
}

/* پیش‌نویس خودکار فرم صدور فاکتور — تا وقتی کاربر وسط کار برگشت
   (مشتری آمد، اپ بسته شد، صفحه عوض شد) داده‌ها از دست نرود */
export interface EditorDraft {
  number: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  customerPostalCode: string;
  customerSheba: string;
  note: string;
  items: InvoiceItem[];
  discountType: DiscountType;
  discountValue: number;
  taxEnabled: boolean;
  taxRate: number;
  status: InvoiceStatus;
  paidAmount: number;
  savedAt: number;
}

export const defaultProfile: Profile = {
  name: "",
  businessName: "",
  businessPhone: "",
  businessAddress: "",
  avatar: "",
  logo: "",
  stamp: "",
  signature: "",
  cardNumber: "",
  accountNumber: "",
  sheba: "",
  bankName: "",
  accountHolder: "",
  nationalId: "",
  shareCaption: DEFAULT_SHARE_CAPTION,
  currency: "toman",
  taxEnabled: false,
  taxRate: 10,
  invoiceStart: 1,
  footerThanks: "با تشکر از اعتماد شما",
  footerNote: "",
  exportOrientation: "portrait",
  theme: "green",
  dark: false,
  onboarded: false,
};

export const THEMES: { id: ThemeId; label: string; color: string; deep: string }[] = [
  { id: "green", label: "سبز", color: "#0F8A6B", deep: "#0B5D50" },
  { id: "purple", label: "بنفش", color: "#7C3AED", deep: "#5B21B6" },
  { id: "pink", label: "سرخابی", color: "#DB2777", deep: "#9D174D" },
  { id: "orange", label: "نارنجی", color: "#EA580C", deep: "#9A3412" },
  { id: "turquoise", label: "فیروزه‌ای", color: "#0D9488", deep: "#115E59" },
  { id: "gold", label: "طلایی", color: "#B45309", deep: "#92400E" },
];

interface FroshState {
  hydrated: boolean;
  profile: Profile;
  products: Product[];
  customers: Customer[];
  invoices: Invoice[];
  returns: ReturnDoc[];
  stockMovements: StockMovement[];
  priceChanges: PriceChange[];
  editorDraft: EditorDraft | null;
  setHydrated: () => void;
  updateProfile: (patch: Partial<Profile>) => void;
  addProduct: (p: Omit<Product, "id" | "createdAt">, initialStock?: number) => void;
  updateProduct: (id: string, patch: Partial<Product>) => void;
  deleteProduct: (id: string) => void;
  addCustomer: (c: Omit<Customer, "id" | "createdAt">) => void;
  updateCustomer: (id: string, patch: Partial<Customer>) => void;
  deleteCustomer: (id: string) => void;
  saveInvoice: (inv: Invoice) => void;
  deleteInvoice: (id: string) => void;
  /* انبارداری */
  addStockMovement: (m: {
    productId: string;
    type: "in" | "out" | "adjust";
    qty: number; // مقدار مطلق — برای adjust مثبت/منفی (دلتا)
    note?: string;
  }) => boolean;
  deleteStockMovement: (id: string) => void;
  /* مرجوعی */
  addReturn: (r: {
    invoiceId: string;
    items: ReturnItem[];
    reason: ReturnReason;
    restock: boolean;
    refundMethod: RefundMethod;
    note?: string;
  }) => ReturnDoc | null;
  deleteReturn: (id: string) => void;
  setEditorDraft: (d: EditorDraft | null) => void;
  restoreAll: (d: {
    profile?: Partial<Profile>;
    products?: Product[];
    customers?: Customer[];
    invoices?: Invoice[];
    returns?: ReturnDoc[];
    stockMovements?: StockMovement[];
    priceChanges?: PriceChange[];
  }) => void;
  /** بارگذاری داده‌های یک حساب کاربری — null یعنی حساب خالی */
  loadAccount: (snap: AccountSnapshot | null) => void;
  resetAll: () => void;
}

/* حافظه محلی ایمن — اگر دسترسی مسدود بود، برنامه قفل نمی‌شود */
export const safeLocalStorage: StateStorage = {
  getItem: (name) => {
    try {
      return window.localStorage.getItem(name);
    } catch {
      return null;
    }
  },
  setItem: (name, value) => {
    try {
      window.localStorage.setItem(name, value);
    } catch {
      /* دسترسی به حافظه محلی ممکن نیست — نادیده گرفته می‌شود */
    }
  },
  removeItem: (name) => {
    try {
      window.localStorage.removeItem(name);
    } catch {
      /* نادیده گرفته می‌شود */
    }
  },
};

/* ---------------- ابزار انبارداری ---------------- */

/** ساخت یک گردش انبار */
function makeMovement(
  m: Omit<StockMovement, "id" | "createdAt"> & { createdAt?: number }
): StockMovement {
  return {
    id: crypto.randomUUID(),
    createdAt: m.createdAt ?? Date.now(),
    productId: m.productId,
    productName: m.productName,
    type: m.type,
    qty: m.qty,
    signed: m.signed,
    refType: m.refType,
    refId: m.refId,
    refLabel: m.refLabel,
    note: m.note ?? "",
  };
}

/** یافتن کالای مرتبط با یک قلم فاکتور — با شناسه یا تطبیق دقیق نام */
export function productForItem(
  item: { productId?: string; name: string },
  products: Product[]
): Product | null {
  if (item.productId) {
    const p = products.find((x) => x.id === item.productId);
    if (p) return p;
  }
  const byName = products.find(
    (p) => p.type === "goods" && p.name.trim() === item.name.trim()
  );
  return byName ?? null;
}

export const useStore = create<FroshState>()(
  persist(
    (set) => ({
      hydrated: false,
      profile: defaultProfile,
      products: [],
      customers: [],
      invoices: [],
      returns: [],
      stockMovements: [],
      priceChanges: [],
      editorDraft: null,

      setHydrated: () => set({ hydrated: true }),

      setEditorDraft: (d) => set({ editorDraft: d }),

      updateProfile: (patch) => set((s) => ({ profile: { ...s.profile, ...patch } })),

      addProduct: (p, initialStock = 0) => {
        const id = crypto.randomUUID();
        const product: Product = { ...p, id, createdAt: Date.now() };
        const movements: StockMovement[] =
          p.type === "goods" && initialStock > 0
            ? [
                makeMovement({
                  productId: id,
                  productName: p.name,
                  type: "initial",
                  qty: initialStock,
                  signed: initialStock,
                  refType: "manual",
                  note: "موجودی اولیه",
                }),
              ]
            : [];
        set((s) => ({
          products: [product, ...s.products],
          stockMovements: [...movements, ...s.stockMovements],
        }));
      },

      updateProduct: (id, patch) =>
        set((s) => {
          const product = s.products.find((p) => p.id === id);
          const changes = [...s.priceChanges];
          // ثبت تغییر قیمت برای آمار
          if (
            product &&
            typeof patch.price === "number" &&
            patch.price !== product.price
          ) {
            changes.unshift({
              id: crypto.randomUUID(),
              productId: id,
              productName: product.name,
              oldPrice: product.price,
              newPrice: patch.price,
              source: "manual",
              createdAt: Date.now(),
            });
          }
          return {
            products: s.products.map((p) => (p.id === id ? { ...p, ...patch } : p)),
            priceChanges: changes,
          };
        }),

      deleteProduct: (id) =>
        set((s) => ({ products: s.products.filter((p) => p.id !== id) })),

      addCustomer: (c) =>
        set((s) => ({
          customers: [
            { ...c, id: crypto.randomUUID(), createdAt: Date.now() },
            ...s.customers,
          ],
        })),
      updateCustomer: (id, patch) =>
        set((s) => ({
          customers: s.customers.map((c) => (c.id === id ? { ...c, ...patch } : c)),
        })),
      deleteCustomer: (id) =>
        set((s) => ({ customers: s.customers.filter((c) => c.id !== id) })),

      saveInvoice: (inv) =>
        set((s) => {
          const exists = s.invoices.some((i) => i.id === inv.id);
          let movements = s.stockMovements;
          if (!exists) {
            // صدور فاکتور جدید — کسر خودکار از انبار برای کالاهای شمارش‌شونده
            const autoMovements: StockMovement[] = [];
            for (const item of inv.items) {
              const p = productForItem(item, s.products);
              if (!p) continue;
              autoMovements.push(
                makeMovement({
                  productId: p.id,
                  productName: p.name,
                  type: "invoice_out",
                  qty: item.qty,
                  signed: -item.qty,
                  refType: "invoice",
                  refId: inv.id,
                  refLabel: `فاکتور ${toEnDigits(inv.number) || inv.number}`,
                  note: "کسر خودکار با صدور فاکتور",
                  createdAt: inv.createdAt,
                })
              );
            }
            movements = [...autoMovements, ...movements];
          } else {
            // ویرایش فاکتور — گردش‌های قدیمی حذف و بر اساس اقلام جدید بازسازی می‌شوند
            movements = movements.filter(
              (m) => !(m.type === "invoice_out" && m.refId === inv.id)
            );
            const autoMovements: StockMovement[] = [];
            for (const item of inv.items) {
              const p = productForItem(item, s.products);
              if (!p) continue;
              autoMovements.push(
                makeMovement({
                  productId: p.id,
                  productName: p.name,
                  type: "invoice_out",
                  qty: item.qty,
                  signed: -item.qty,
                  refType: "invoice",
                  refId: inv.id,
                  refLabel: `فاکتور ${toEnDigits(inv.number) || inv.number}`,
                  note: "کسر خودکار با صدور فاکتور",
                  createdAt: inv.createdAt,
                })
              );
            }
            movements = [...autoMovements, ...movements];
          }
          return {
            invoices: exists
              ? s.invoices.map((i) => (i.id === inv.id ? inv : i))
              : [inv, ...s.invoices],
            stockMovements: movements,
          };
        }),

      deleteInvoice: (id) =>
        set((s) => ({
          invoices: s.invoices.filter((i) => i.id !== id),
          // حذف فاکتور = برگشت خودکار کسری به انبار (حذف گردش‌های همان فاکتور)
          stockMovements: s.stockMovements.filter((m) => m.refId !== id),
        })),

      /* انبارداری — ورود/خروج/اصلاح دستی */
      addStockMovement: (m) => {
        const state = useStore.getState();
        const product = state.products.find((p) => p.id === m.productId);
        if (!product) return false;
        const qty = Math.abs(m.qty);
        if (qty <= 0) return false;
        if (m.type === "out" && productStock(product.id, state.stockMovements) < qty) {
          return false; // موجودی کافی نیست
        }
        const signed = m.type === "out" ? -qty : m.qty;
        const movement = makeMovement({
          productId: product.id,
          productName: product.name,
          type: m.type,
          qty,
          signed,
          refType: "manual",
          note: m.note ?? "",
        });
        set((s) => ({ stockMovements: [movement, ...s.stockMovements] }));
        return true;
      },

      deleteStockMovement: (id) =>
        set((s) => ({
          // فقط گردش‌های دستی حذف‌شدنی هستند — گردش‌های خودکار سند حساب‌اند
          stockMovements: s.stockMovements.filter(
            (m) => !(m.id === id && (m.type === "in" || m.type === "out" || m.type === "adjust"))
          ),
        })),

      /* مرجوعی — ثبت سند + برگشت کالا به انبار */
      addReturn: (r) => {
        const state = useStore.getState();
        const invoice = state.invoices.find((i) => i.id === r.invoiceId);
        if (!invoice || r.items.length === 0) return null;
        const total = r.items.reduce((sum, it) => sum + it.price * it.qty, 0);
        const nums = state.returns
          .map((x) => parseInt(toEnDigits(String(x.number)) || "0", 10))
          .filter((n) => !isNaN(n) && n > 0);
        const nextNum = (nums.length ? Math.max(...nums) : 0) + 1;
        const doc: ReturnDoc = {
          id: crypto.randomUUID(),
          number: String(nextNum),
          invoiceId: r.invoiceId,
          invoiceNumber: invoice.number,
          customerName: invoice.customerName,
          items: r.items,
          total,
          reason: r.reason,
          restock: r.restock,
          refundMethod: r.refundMethod,
          note: (r.note ?? "").trim(),
          createdAt: Date.now(),
        };
        const movements: StockMovement[] = r.restock
          ? r.items
              .map((item) => {
                const p = productForItem(item, state.products);
                if (!p) return null;
                return makeMovement({
                  productId: p.id,
                  productName: p.name,
                  type: "return_in",
                  qty: item.qty,
                  signed: item.qty,
                  refType: "return",
                  refId: doc.id,
                  refLabel: `مرجوعی ${nextNum}`,
                  note: "برگشت به انبار با ثبت مرجوعی",
                });
              })
              .filter(Boolean) as StockMovement[]
          : [];
        set((s) => ({
          returns: [doc, ...s.returns],
          stockMovements: [...movements, ...s.stockMovements],
        }));
        return doc;
      },

      deleteReturn: (id) =>
        set((s) => ({
          returns: s.returns.filter((r) => r.id !== id),
          // حذف سند مرجوعی = حذف گردش برگشت آن
          stockMovements: s.stockMovements.filter(
            (m) => !(m.type === "return_in" && m.refId === id)
          ),
        })),

      /* بازیابی از نسخه پشتیبان — جایگزینی کامل داده‌ها */
      restoreAll: (d) =>
        set(() => ({
          profile: { ...defaultProfile, ...(d.profile ?? {}) },
          products: Array.isArray(d.products) ? d.products : [],
          customers: Array.isArray(d.customers) ? d.customers : [],
          invoices: Array.isArray(d.invoices) ? d.invoices : [],
          returns: Array.isArray(d.returns) ? d.returns : [],
          stockMovements: Array.isArray(d.stockMovements) ? d.stockMovements : [],
          priceChanges: Array.isArray(d.priceChanges) ? d.priceChanges : [],
          editorDraft: null,
        })),

      /** جابه‌جایی بین حساب‌ها — کل داده‌های برنامه با داده‌های حساب مقصد جایگزین می‌شود */
      loadAccount: (snap) =>
        set(() =>
          snap
            ? {
                profile: { ...defaultProfile, ...(snap.profile ?? {}) },
                products: Array.isArray(snap.products) ? snap.products : [],
                customers: Array.isArray(snap.customers) ? snap.customers : [],
                invoices: Array.isArray(snap.invoices) ? snap.invoices : [],
                returns: Array.isArray(snap.returns) ? snap.returns : [],
                stockMovements: Array.isArray(snap.stockMovements)
                  ? snap.stockMovements
                  : [],
                priceChanges: Array.isArray(snap.priceChanges) ? snap.priceChanges : [],
                editorDraft: snap.editorDraft ?? null,
              }
            : {
                /* حساب خالی — بدون هیچ داده‌ای؛ با ورود اول، معرفی‌نامه اجرا می‌شود */
                profile: defaultProfile,
                products: [],
                customers: [],
                invoices: [],
                returns: [],
                stockMovements: [],
                priceChanges: [],
                editorDraft: null,
              }
        ),

      resetAll: () =>
        set({
          profile: defaultProfile,
          products: [],
          customers: [],
          invoices: [],
          returns: [],
          stockMovements: [],
          priceChanges: [],
          editorDraft: null,
        }),
    }),
    {
      name: "froshyar-v1",
      version: 7,
      storage: createJSONStorage(() => safeLocalStorage),
      // مهاجرت داده‌های قدیمی — فیلدهای جدید با مقدار پیش‌فرض پر می‌شوند
      migrate: (persisted, version) => {
        const p = (persisted ?? {}) as Partial<FroshState>;
        const profile = { ...defaultProfile, ...(p.profile ?? {}) };
        // نسخه ۲ — شماره‌گذاری فاکتور از ۱:
        // ۱) شماره شروع قدیمی (۱۰۰۱ پیش‌فرض یا ۱۰) به ۱ تغییر می‌کند
        // ۲) فاکتورهای موجود به‌ترتیب تاریخ از ۱ شماره‌گذاری می‌شوند
        if (version < 2) {
          if (profile.invoiceStart === 1001 || profile.invoiceStart === 10) {
            profile.invoiceStart = 1;
          }
          const invoices = Array.isArray(p.invoices) ? [...p.invoices] : [];
          invoices.sort((a, b) => (a?.createdAt ?? 0) - (b?.createdAt ?? 0));
          invoices.forEach((inv, idx) => {
            if (inv) inv.number = String(idx + 1);
          });
          p.invoices = invoices;
        }
        // نسخه ۳ — متن دلخواه پانویس و جهت خروجی
        if (version < 3) {
          if (typeof profile.footerNote !== "string") profile.footerNote = "";
          if (profile.exportOrientation !== "portrait" && profile.exportOrientation !== "landscape") {
            profile.exportOrientation = "portrait";
          }
        }
        // نسخه ۴ — متن تشکر قابل تغییر پای فاکتور
        if (version < 4) {
          if (typeof profile.footerThanks !== "string" || !profile.footerThanks.trim()) {
            profile.footerThanks = "با تشکر از اعتماد شما";
          }
        }
        // نسخه ۵ — کد ملی (چک صیادی) + پاک‌سازی پیش‌نویس ناسازگار
        if (version < 5) {
          if (typeof profile.nationalId !== "string") profile.nationalId = "";
          delete (p as Partial<FroshState>).editorDraft;
        }
        // نسخه ۶ — پرداخت جزئی (paidAmount) + کپشن اشتراک‌گذاری
        if (version < 6) {
          if (typeof profile.shareCaption !== "string") profile.shareCaption = "";
          const invoices = Array.isArray(p.invoices) ? p.invoices : [];
          for (const inv of invoices) {
            if (!inv || typeof inv !== "object") continue;
            const total = invoiceTotals(inv).total;
            if (typeof inv.paidAmount !== "number" || !isFinite(inv.paidAmount) || inv.paidAmount < 0) {
              // فاکتورهای قدیمی: «پرداخت شده» یعنی کل مبلغ پرداخت شده
              inv.paidAmount = inv.status === "paid" ? total : 0;
            }
            if (inv.status === "paid") inv.paidAmount = total;
          }
          if (p.editorDraft && typeof p.editorDraft.paidAmount !== "number") {
            p.editorDraft.paidAmount = 0;
          }
        }
        // نسخه ۷ — انبارداری، مرجوعی، فیلدهای آدرس/کدپستی/شبا مشتری
        if (version < 7) {
          const products = Array.isArray(p.products) ? p.products : [];
          for (const pr of products) {
            if (!pr || typeof pr !== "object") continue;
            if (typeof (pr as Product).minStock !== "number" || !isFinite((pr as Product).minStock)) {
              (pr as Product).minStock = 0;
            }
          }
          const customers = Array.isArray(p.customers) ? p.customers : [];
          for (const c of customers) {
            if (!c || typeof c !== "object") continue;
            const cc = c as Customer;
            if (typeof cc.address !== "string") cc.address = "";
            if (typeof cc.postalCode !== "string") cc.postalCode = "";
            if (typeof cc.sheba !== "string") cc.sheba = "";
          }
          const invoices = Array.isArray(p.invoices) ? p.invoices : [];
          for (const inv of invoices) {
            if (!inv || typeof inv !== "object") continue;
            if (typeof inv.customerAddress !== "string") inv.customerAddress = "";
            if (typeof inv.customerPostalCode !== "string") inv.customerPostalCode = "";
            if (typeof inv.customerSheba !== "string") inv.customerSheba = "";
          }
          if (!Array.isArray(p.returns)) p.returns = [];
          if (!Array.isArray(p.stockMovements)) p.stockMovements = [];
          if (!Array.isArray(p.priceChanges)) p.priceChanges = [];
          delete (p as Partial<FroshState>).editorDraft;
        }
        return { ...p, profile } as FroshState;
      },
      onRehydrateStorage: () => (state, error) => {
        // حتی در صورت خطا در بازیابی، برنامه باید وارد شود
        if (state) state.setHydrated();
        else if (!error) useStore.getState().setHydrated();
      },
    }
  )
);

/* اگر بازیابی به هر دلیلی کامل نشد، بعد از ۱.۵ ثانیه وارد برنامه شو */
if (typeof window !== "undefined") {
  setTimeout(() => {
    if (!useStore.getState().hydrated) useStore.getState().setHydrated();
  }, 1500);
}

/** شماره فاکتور بعدی (خودکار با احتساب شماره شروع) */
export function nextInvoiceNumber(s: {
  invoices: Invoice[];
  profile: Profile;
}): number {
  const nums = s.invoices
    .map((i) => parseInt(toEnDigits(String(i.number)) || "0", 10))
    .filter((n) => !isNaN(n) && n > 0);
  const maxN = nums.length ? Math.max(...nums) : s.profile.invoiceStart - 1;
  return Math.max(s.profile.invoiceStart, maxN + 1);
}

/* ---------------- انبارداری — محاسبات ---------------- */

/** موجودی فعلی یک کالا = جمع همه گردش‌های آن */
export function productStock(productId: string, movements: StockMovement[]): number {
  return movements.reduce((sum, m) => (m.productId === productId ? sum + m.signed : sum), 0);
}

/** گردش‌های یک کالا — از قدیم به جدید */
export function movementsOfProduct(
  productId: string,
  movements: StockMovement[]
): StockMovement[] {
  return movements
    .filter((m) => m.productId === productId)
    .sort((a, b) => a.createdAt - b.createdAt);
}

export interface StockStatus {
  stock: number;
  minStock: number;
  low: boolean;
}

/** وضعیت موجودی کالاهای شمارش‌شونده */
export function stockStatuses(
  products: Product[],
  movements: StockMovement[]
): Map<string, StockStatus> {
  const map = new Map<string, StockStatus>();
  for (const p of products) {
    if (p.type !== "goods") continue;
    const stock = productStock(p.id, movements);
    const minStock = Math.max(0, p.minStock || 0);
    map.set(p.id, { stock, minStock, low: minStock > 0 && stock <= minStock });
  }
  return map;
}

/* ---------------- پرداخت جزئی و مانده ---------------- */

/** وضعیت پرداخت فاکتور — تسویه‌شده / نیمه‌تسویه / در انتظار */
export function paymentStateOf(inv: {
  items: InvoiceItem[];
  discountType: DiscountType;
  discountValue: number;
  taxEnabled: boolean;
  taxRate: number;
  status: InvoiceStatus;
  paidAmount?: number;
}): PaymentState {
  const total = invoiceTotals(inv).total;
  const paid = Math.min(Math.max(inv.paidAmount ?? 0, 0), total);
  if (total > 0 && paid >= total) return "paid";
  if (paid > 0) return "partial";
  return "pending";
}

/** مبلغ مانده فاکتور */
export function remainingOf(inv: {
  items: InvoiceItem[];
  discountType: DiscountType;
  discountValue: number;
  taxEnabled: boolean;
  taxRate: number;
  paidAmount?: number;
}): number {
  const total = invoiceTotals(inv).total;
  const paid = Math.min(Math.max(inv.paidAmount ?? 0, 0), total);
  return total - paid;
}

/** جمع مانده حساب همه فاکتورها */
export function totalOutstanding(invoices: Invoice[]): number {
  return invoices.reduce((sum, inv) => sum + remainingOf(inv), 0);
}

/** محاسبه جمع‌های فاکتور */
export function invoiceTotals(inv: {
  items: InvoiceItem[];
  discountType: DiscountType;
  discountValue: number;
  taxEnabled: boolean;
  taxRate: number;
}): Totals {
  const subtotal = inv.items.reduce((sum, it) => sum + Math.max(0, it.price) * Math.max(0, it.qty), 0);
  /* تخفیف جشنواره‌ای اقلام — جدا از تخفیف کلی فاکتور */
  const itemsDiscount = inv.items.reduce((sum, it) => sum + itemUnitDiscount(it) * Math.max(0, it.qty), 0);
  const afterItems = Math.max(0, subtotal - itemsDiscount);
  let discount =
    inv.discountType === "percent"
      ? Math.round((afterItems * (inv.discountValue || 0)) / 100)
      : Math.min(inv.discountValue || 0, afterItems);
  if (!isFinite(discount) || discount < 0) discount = 0;
  const taxable = afterItems - discount;
  const tax = inv.taxEnabled ? Math.round((taxable * (inv.taxRate || 0)) / 100) : 0;
  const total = taxable + tax;
  return { subtotal, itemsDiscount, discount, tax, total };
}
