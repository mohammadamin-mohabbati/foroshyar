"use client";

/* فروش‌یار پرو — مدل داده مشترک همه ماژول‌ها
   معماری: کاملاً کلاینت-محلی (بدون سرور، بدون API) — داده‌ها روی خود دستگاه */

export type ThemeId = "green" | "purple" | "pink" | "orange" | "turquoise" | "gold";
export type Currency = "toman" | "rial";
export type ProductType = "goods" | "service";
export type DiscountType = "percent" | "amount";
export type PayMethod = "cash" | "card" | "transfer";
export type DocType = "sale" | "quotation";

export type ScreenId =
  | "dashboard"
  | "invoices"
  | "purchases"
  | "suppliers"
  | "customers"
  | "club"
  | "products"
  | "warehouse"
  | "returns"
  | "accounting"
  | "reports"
  | "settings";

export const SCREEN_LABEL: Record<ScreenId, string> = {
  dashboard: "داشبورد مدیریتی",
  invoices: "فاکتورهای فروش",
  purchases: "خرید و فاکتور خرید",
  suppliers: "تأمین‌کنندگان",
  customers: "مشتریان",
  club: "باشگاه مشتریان",
  products: "کالاها و خدمات",
  warehouse: "انبارداری",
  returns: "مرجوعی‌ها",
  accounting: "حسابداری و صندوق",
  reports: "گزارش‌ها",
  settings: "تنظیمات",
};

export interface Profile {
  name: string;
  businessName: string;
  businessPhone: string;
  businessAddress: string;
  avatar: string; // dataURL
  logo: string; // dataURL — بالای برگه‌ها
  stamp: string; // dataURL — مهر پایین برگه
  signature: string; // dataURL — امضا پایین برگه
  cardNumber: string;
  accountNumber: string;
  sheba: string;
  bankName: string;
  accountHolder: string;
  nationalId: string;
  currency: Currency;
  taxEnabled: boolean;
  taxRate: number;
  invoiceStart: number;
  purchaseStart: number;
  loyaltyPer: number; // هر این مقدار خرید = ۱ امتیاز باشگاه
  footerThanks: string;
  footerNote: string;
  theme: ThemeId;
  dark: boolean;
  onboarded: boolean;
  lastBackupAt: number | null;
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
  currency: "toman",
  taxEnabled: false,
  taxRate: 10,
  invoiceStart: 1,
  purchaseStart: 1,
  loyaltyPer: 100000,
  footerThanks: "با تشکر از اعتماد شما",
  footerNote: "",
  theme: "green",
  dark: false,
  onboarded: false,
  lastBackupAt: null,
};

export const THEMES: { id: ThemeId; label: string; color: string; deep: string }[] = [
  { id: "green", label: "سبز", color: "#0F8A6B", deep: "#0B5D50" },
  { id: "purple", label: "بنفش", color: "#7C3AED", deep: "#5B21B6" },
  { id: "pink", label: "سرخابی", color: "#DB2777", deep: "#9D174D" },
  { id: "orange", label: "نارنجی", color: "#EA580C", deep: "#9A3412" },
  { id: "turquoise", label: "فیروزه‌ای", color: "#0D9488", deep: "#115E59" },
  { id: "gold", label: "طلایی", color: "#B45309", deep: "#92400E" },
];

export const UNITS = [
  "عدد", "کیلوگرم", "گرم", "متر", "متر مربع", "متر مکعب",
  "لیتر", "بسته", "جین", "ساعت", "نفر", "خدمت",
];

/* ---------------- پایگاه کالا ---------------- */

export interface Category {
  id: string;
  name: string;
  parentId: string | null;
  createdAt: number;
}

export interface Product {
  id: string;
  name: string;
  code: string; // بارکد / شناسه کالا
  categoryId: string | null;
  type: ProductType;
  unit: string;
  purchasePrice: number; // بهای خرید — مبنای سود و ارزش‌گذاری انبار
  salePrice: number;
  minStock: number; // ۰ = بدون هشدار
  maxStock: number; // ۰ = بدون سقف
  image: string; // dataURL یا ""
  note: string;
  active: boolean;
  createdAt: number;
}

/* ---------------- افراد ---------------- */

export interface Customer {
  id: string;
  name: string;
  phone: string;
  address: string;
  postalCode: string;
  sheba: string;
  nationalId: string;
  creditLimit: number; // ۰ = بدون سقف
  redeemedPoints: number; // امتیاز مصرف‌شده باشگاه
  note: string;
  createdAt: number;
}

export interface Supplier {
  id: string;
  name: string;
  phone: string;
  address: string;
  sheba: string;
  note: string;
  createdAt: number;
}

export interface Warehouse {
  id: string;
  name: string;
  note: string;
  isDefault: boolean;
  createdAt: number;
}

/* ---------------- انبار ---------------- */

export type MovementType =
  | "initial"
  | "purchase_in"
  | "sale_out"
  | "return_in"
  | "return_out"
  | "transfer_out"
  | "transfer_in"
  | "manual_in"
  | "manual_out"
  | "adjust";

export const MOVEMENT_LABEL: Record<MovementType, string> = {
  initial: "موجودی اولیه",
  purchase_in: "رسید خرید",
  sale_out: "فروش",
  return_in: "مرجوعی فروش",
  return_out: "مرجوعی خرید",
  transfer_out: "انتقال (خروج)",
  transfer_in: "انتقال (ورود)",
  manual_in: "ورود دستی",
  manual_out: "خروج دستی",
  adjust: "اصلاح موجودی",
};

/** جهت گردش برای رنگ‌بندی: in = سبز (ورود)، out = قرمز (خروج) */
export const MOVEMENT_TONE: Record<MovementType, "in" | "out" | "neutral"> = {
  initial: "in",
  purchase_in: "in",
  sale_out: "out",
  return_in: "in",
  return_out: "out",
  transfer_out: "out",
  transfer_in: "in",
  manual_in: "in",
  manual_out: "out",
  adjust: "neutral",
};

export type RefType =
  | "invoice"
  | "purchase"
  | "return"
  | "transfer"
  | "adjust"
  | "manual"
  | "initial";

export interface StockMovement {
  id: string;
  productId: string;
  productName: string; // اسنپ‌شات — حتی بعد از حذف کالا باقی می‌ماند
  warehouseId: string;
  warehouseName: string;
  type: MovementType;
  qty: number; // مقدار مطلق
  signed: number; // مثبت = ورود، منفی = خروج
  unitCost: number; // بهای تمام‌شده هنگام ورود (۰ برای خروج‌ها)
  refType: RefType;
  refId: string;
  refLabel: string;
  note: string;
  createdAt: number;
}

/* ---------------- فاکتور فروش / پیش‌فاکتور ---------------- */

export interface InvoiceItem {
  id: string;
  productId: string | null;
  name: string;
  qty: number;
  unit: string;
  unitPrice: number;
  discountType: DiscountType;
  discountValue: number;
  total: number; // جمع قلم پس از تخفیف قلم
}

export interface Payment {
  id: string;
  method: PayMethod;
  amount: number;
  accountId: string | null;
  date: number;
  note: string;
}

export const PAY_METHOD_LABEL: Record<PayMethod, string> = {
  cash: "نقدی",
  card: "کارت‌خوان",
  transfer: "حواله / کارت به کارت",
};

export interface Invoice {
  id: string;
  number: string;
  type: DocType; // sale = فاکتور فروش، quotation = پیش‌فاکتور
  customerId: string | null;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  customerPostalCode: string;
  customerSheba: string;
  warehouseId: string;
  items: InvoiceItem[];
  discountType: DiscountType; // تخفیف کل فاکتور
  discountValue: number;
  taxEnabled: boolean;
  taxRate: number;
  shipping: number; // هزینه ارسال
  payments: Payment[]; // فقط برای sale
  issueDate: number; // تاریخ صدور — قابل انتخاب با تقویم شمسی
  dueDate: number | null; // سررسید نسیه
  note: string;
  createdAt: number;
  updatedAt: number;
}

/* ---------------- خرید ---------------- */

export interface PurchaseItem {
  id: string;
  productId: string | null;
  name: string;
  qty: number;
  unit: string;
  unitCost: number;
  total: number;
}

export interface Purchase {
  id: string;
  number: string;
  supplierId: string | null;
  supplierName: string;
  supplierPhone: string;
  warehouseId: string;
  items: PurchaseItem[];
  discountType: DiscountType;
  discountValue: number;
  taxEnabled: boolean;
  taxRate: number;
  shipping: number;
  payments: Payment[]; // پرداخت‌های به تأمین‌کننده
  issueDate: number;
  dueDate: number | null;
  note: string;
  updateCost: boolean; // به‌روزرسانی قیمت خرید کالاها
  createdAt: number;
  updatedAt: number;
}

/* ---------------- مرجوعی ---------------- */

export type ReturnReason = "damaged" | "mismatch" | "customer" | "other";
export const RETURN_REASON_LABEL: Record<ReturnReason, string> = {
  damaged: "آسیب‌دیدگی کالا",
  mismatch: "مغایرت کالا با سفارش",
  customer: "پشیمانی مشتری",
  other: "سایر",
};

export type RefundMethod = "cash" | "card" | "credit";
export const REFUND_METHOD_LABEL: Record<RefundMethod, string> = {
  cash: "نقدی",
  card: "کارت‌خوان",
  credit: "اعتباری (کسر از مانده)",
};

export interface ReturnItem {
  id: string;
  productId: string | null;
  name: string;
  qty: number;
  unit: string;
  unitPrice: number;
  total: number;
}

export interface ReturnDoc {
  id: string;
  number: string;
  invoiceId: string;
  invoiceNumber: string;
  customerId: string | null;
  customerName: string;
  warehouseId: string;
  items: ReturnItem[];
  total: number;
  reason: ReturnReason;
  restock: boolean;
  refundMethod: RefundMethod;
  refundAmount: number;
  note: string;
  createdAt: number;
}

/* ---------------- انتقال بین انبارها ---------------- */

export interface TransferItem {
  id: string;
  productId: string;
  productName: string;
  qty: number;
  unit: string;
}

export interface TransferDoc {
  id: string;
  number: string;
  fromWarehouseId: string;
  fromWarehouseName: string;
  toWarehouseId: string;
  toWarehouseName: string;
  items: TransferItem[];
  note: string;
  createdAt: number;
}

/* ---------------- انبارگردانی ---------------- */

export interface CountLine {
  productId: string;
  productName: string;
  systemQty: number;
  countedQty: number | null; // null = هنوز شمرده نشده
}

export interface CountSession {
  id: string;
  warehouseId: string;
  warehouseName: string;
  status: "open" | "applied";
  lines: CountLine[];
  note: string;
  createdAt: number;
  appliedAt: number | null;
}

/* ---------------- حسابداری ---------------- */

export type AccountType = "cash" | "bank";

export interface CashAccount {
  id: string;
  name: string;
  type: AccountType;
  bankName: string;
  cardNumber: string;
  accountNumber: string;
  sheba: string;
  note: string;
  createdAt: number;
}

export type TxType = "in" | "out";
export type TxRefType = "invoice" | "purchase" | "return" | "manual";

export interface CashTransaction {
  id: string;
  accountId: string;
  type: TxType;
  amount: number;
  category: string;
  description: string;
  refType: TxRefType;
  refId: string; // "" برای دستی
  date: number;
  createdAt: number;
}

export const EXPENSE_CATEGORIES = [
  "اجاره", "حقوق و دستمزد", "آب و برق و گاز", "تلفن و اینترنت",
  "حمل و نقل", "تبلیغات", "تعمیر و نگهداری", "لوازم اداری", "مالیات", "سایر",
];

export const INCOME_CATEGORIES = ["سرمایه اولیه", "درآمد سایر", "سایر"];

/* ---------------- آمار تغییرات قیمت ---------------- */

export interface PriceChange {
  id: string;
  productId: string;
  productName: string;
  oldPrice: number;
  newPrice: number;
  kind: "sale" | "purchase";
  createdAt: number;
}

/* ---------------- باشگاه مشتریان ---------------- */

export interface LoyaltyLevel {
  min: number; // حداقل تعداد فاکتور
  label: string;
  tone: "neutral" | "bronze" | "silver" | "gold";
}

export const LOYALTY_LEVELS: LoyaltyLevel[] = [
  { min: 10, label: "طلایی", tone: "gold" },
  { min: 5, label: "نقره‌ای", tone: "silver" },
  { min: 2, label: "برنزی", tone: "bronze" },
  { min: 0, label: "تازه‌وارد", tone: "neutral" },
];

export function loyaltyLevelOf(invoiceCount: number): LoyaltyLevel {
  return LOYALTY_LEVELS.find((l) => invoiceCount >= l.min) ?? LOYALTY_LEVELS[LOYALTY_LEVELS.length - 1];
}
