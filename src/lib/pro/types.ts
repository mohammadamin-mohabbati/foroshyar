"use client";

/* فروش‌یار — مدل داده مشترک همه ماژول‌ها
   واحد داده پرو */

export type ThemeId = "green" | "purple" | "pink" | "orange" | "turquoise" | "gold";
export type Currency = "toman" | "rial";
export type ProductType = "goods" | "service";
export type DiscountType = "percent" | "amount";
export type PayMethod = "cash" | "card" | "transfer";
export type DocType = "sale" | "quotation";

export type ScreenId =
  | "dashboard"
  | "pos"
  | "invoices"
  | "quotations"
  | "purchases"
  | "suppliers"
  | "customers"
  | "club"
  | "products"
  | "warehouse"
  | "returns"
  | "accounting"
  | "checks"
  | "reports"
  | "users"
  | "about"
  | "settings";

export const SCREEN_LABEL: Record<ScreenId, string> = {
  dashboard: "داشبورد مدیریتی",
  pos: "فروش و صندوق",
  invoices: "فاکتورهای فروش",
  quotations: "پیش‌فاکتورها",
  purchases: "خرید و فاکتور خرید",
  suppliers: "تأمین‌کنندگان",
  customers: "مشتریان",
  club: "باشگاه مشتریان",
  products: "کالاها و خدمات",
  warehouse: "انبارداری",
  returns: "مرجوعی‌ها",
  accounting: "حسابداری و صندوق",
  checks: "چک‌ها و اقساط",
  reports: "گزارش‌ها",
  users: "کاربران و دسترسی‌ها",
  about: "درباره‌ما",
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
  /* زبان رابط و تقویم */
  lang: "fa" | "en";
  calendar: "persian" | "gregorian";
  /* باشگاه مشتریان — ارزش تخفیف هر امتیاز هنگام مصرف */
  loyaltyPointValue: number;
  /* یادآور پشتیبان‌گیری دوره‌ای (روز) — صفر = خاموش */
  autoBackupDays: number;
  /* پشتیبان‌گیری خودکار — بازه و مقصد */
  autoBackupMode: "off" | "minutes" | "hourly" | "daily" | "weekly" | "monthly";
  autoBackupMinutes: number; // برای حالت «دقیقه‌ای»
  autoBackupDir: string; // پوشه مقصد در هارد — نسخه ویندوز
  lastAutoBackupAt: number | null;
  /* وضعیت ماژول‌ها */
  modules: Record<ModuleId, boolean>;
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
  lang: "fa",
  calendar: "persian",
  loyaltyPointValue: 1000,
  autoBackupDays: 3,
  autoBackupMode: "off",
  autoBackupMinutes: 30,
  autoBackupDir: "",
  lastAutoBackupAt: null,
  /* توجه: خالی — کلید غایب یعنی فعال (moduleEnabled)؛ ساخت کامل در defaultModules
     برای جلوگیری از TDZ در ارزیابی ماژول انجام نمی‌شود */
  modules: {} as Record<ModuleId, boolean>,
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
  | "void_in"
  | "void_out"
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
  void_in: "برگشت انبار با ابطال سند",
  void_out: "برداشت انبار با ابطال سند",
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
  void_in: "in",
  void_out: "out",
  adjust: "neutral",
};

export type RefType =
  | "invoice"
  | "purchase"
  | "return"
  | "transfer"
  | "adjust"
  | "manual"
  | "void"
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
  /* ابطال سند و سند اصلاحی — به‌جای حذف قطعی */
  status?: "active" | "voided";
  voidedAt?: number;
  voidReason?: string;
  correctsId?: string; // شناسه سند اصلاحی جانشین
  /* مصرف امتیاز باشگاه مشتریان در فاکتور */
  redeemedPoints?: number; // تعداد امتیاز مصرف‌شده
  pointsValue?: number; // ارزش ریالی تخفیف امتیاز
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
  /* ابطال سند خرید و سند اصلاحی */
  status?: "active" | "voided";
  voidedAt?: number;
  voidReason?: string;
  correctsId?: string;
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
  /* تعویض کالا — کالاهای تحویل‌شده به مشتری به‌جای وجه */
  exchangeItems?: ExchangeItem[];
  exchangeTotal?: number;
  netSettlement?: number; // مثبت = عودت به مشتری، منفی = دریافت مابه‌التفاوت
}

export interface ExchangeItem {
  id: string;
  productId: string | null;
  name: string;
  qty: number;
  unit: string;
  unitPrice: number;
  total: number;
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
export type TxRefType = "invoice" | "purchase" | "return" | "manual" | "void" | "check" | "installment";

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

/* ---------------- چک‌ها ---------------- */

export type CheckKind = "received" | "paid";
export type CheckStatus = "open" | "cleared" | "bounced" | "canceled";

export const CHECK_STATUS_LABEL: Record<CheckStatus, string> = {
  open: "در جریان",
  cleared: "وصول/پرداخت شده",
  bounced: "برگشتی",
  canceled: "لغو شده",
};

export interface CheckDoc {
  id: string;
  number: string;
  kind: CheckKind; // received = چک دریافتی، paid = چک پرداختی
  amount: number;
  checkNumber: string;
  bankName: string;
  issueDate: number;
  dueDate: number;
  partyName: string; // صادرکننده (دریافتی) یا گیرنده (پرداختی)
  partyId: string | null; // شناسه مشتری یا تأمین‌کننده
  accountId: string | null; // حساب وصول/پرداخت
  status: CheckStatus;
  invoiceId: string | null;
  purchaseId: string | null;
  note: string;
  clearedAt: number | null;
  createdAt: number;
}

/* ---------------- اقساط ---------------- */

export interface InstallmentPlan {
  id: string;
  number: string;
  invoiceId: string;
  invoiceNumber: string;
  customerId: string | null;
  customerName: string;
  total: number;
  count: number;
  perAmount: number;
  dueDates: number[];
  paidAmount: number;
  status: "open" | "settled";
  note: string;
  createdAt: number;
}

/* ---------------- کاربران و دسترسی ---------------- */

export type UserRole = "owner" | "manager" | "sales" | "warehouse" | "accountant" | "custom";

export const ROLE_LABEL: Record<UserRole, string> = {
  owner: "مدیر کل",
  manager: "مدیر فروشگاه",
  sales: "فروشنده",
  warehouse: "انباردار",
  accountant: "حسابدار",
  custom: "کاربر سفارشی",
};

export type PermissionId =
  | "products"
  | "productDelete"
  | "invoices"
  | "invoiceVoid"
  | "profitView"
  | "purchases"
  | "warehouse"
  | "accounting"
  | "checks"
  | "reports"
  | "customers"
  | "users"
  | "settings";

export const PERMISSION_LABEL: Record<PermissionId, string> = {
  products: "مدیریت کالاها",
  productDelete: "حذف کالا",
  invoices: "صدور و مشاهده فاکتور",
  invoiceVoid: "ابطال فاکتور",
  profitView: "مشاهده سود",
  purchases: "خرید و تأمین‌کننده",
  warehouse: "انبارداری",
  accounting: "صندوق و حسابداری",
  checks: "چک‌ها و اقساط",
  reports: "گزارش‌ها",
  customers: "مشتریان و باشگاه",
  users: "مدیریت کاربران",
  settings: "تنظیمات و پشتیبان‌گیری",
};

export interface UserRow {
  id: string;
  name: string;
  role: UserRole;
  pin: string; // رمز عددی ورود سریع
  permissions: PermissionId[];
  active: boolean;
  createdAt: number;
}

export interface ActivityRow {
  id: string;
  at: number;
  userName: string;
  action: string;
  detail: string;
}

/* ---------------- ماژول‌ها ---------------- */

export type ModuleId =
  | "pos"
  | "invoices"
  | "products"
  | "warehouse"
  | "barcode"
  | "customers"
  | "suppliers"
  | "purchases"
  | "accounting"
  | "checks"
  | "reports"
  | "club"
  | "users"
  | "backup";

export interface ModuleInfo {
  id: ModuleId;
  label: string;
  desc: string;
  version: string;
  deps: ModuleId[];
  core?: boolean; // ماژول پایه — غیرقابل غیرفعال‌سازی
}

export const MODULES: ModuleInfo[] = [
  { id: "invoices", label: "فروش و فاکتورها", desc: "صدور فاکتور فروش و پیش‌فاکتور، چاپ و PDF", version: "1.3.0", deps: ["products", "customers"], core: true },
  { id: "pos", label: "صندوق فروشگاهی", desc: "فروش سریع حضوری با اسکن بارکد و پرداخت ترکیبی", version: "1.3.0", deps: ["invoices"] },
  { id: "products", label: "کالاها و خدمات", desc: "پایگاه کالا، دسته‌بندی، قیمت و موجودی", version: "1.3.0", deps: [], core: true },
  { id: "warehouse", label: "انبار", desc: "چند انبار، گردش، انتقال و انبارگردانی", version: "1.3.0", deps: ["products"] },
  { id: "barcode", label: "بارکدخوان و برچسب", desc: "جستجو با بارکد و چاپ برگه برچسب", version: "1.3.0", deps: ["products"] },
  { id: "customers", label: "مشتریان", desc: "پرونده مشتری، مانده حساب و سوابق", version: "1.3.0", deps: [], core: true },
  { id: "suppliers", label: "تأمین‌کنندگان", desc: "پرونده تأمین‌کننده و مانده بدهی", version: "1.3.0", deps: [] },
  { id: "purchases", label: "خرید", desc: "فاکتور خرید و ورود خودکار به انبار", version: "1.3.0", deps: ["suppliers"] },
  { id: "accounting", label: "حسابداری و صندوق", desc: "صندوق و بانک، درآمد و هزینه، دفتر روزنامه", version: "1.3.0", deps: [] },
  { id: "checks", label: "چک و اقساط", desc: "چک دریافتی/پرداختی و برنامه اقساط فروش", version: "1.3.0", deps: ["accounting"] },
  { id: "reports", label: "گزارش‌های پیشرفته", desc: "فروش، سود، گردش و عملکرد", version: "1.3.0", deps: ["invoices"] },
  { id: "club", label: "باشگاه مشتریان", desc: "امتیاز خرید، سطح‌بندی و تخفیف امتیازی", version: "1.3.0", deps: ["customers"] },
  { id: "users", label: "کاربران و دسترسی‌ها", desc: "نقش‌ها، مجوزها و گزارش فعالیت کاربران", version: "1.3.0", deps: [] },
  { id: "backup", label: "پشتیبان‌گیری", desc: "پشتیبان کامل، بازیابی و پشتیبان خودکار دوره‌ای", version: "1.3.0", deps: [], core: true },
];

/** وضعیت پیش‌فرض ماژول‌ها — همه فعال */
export function defaultModules(): Record<ModuleId, boolean> {
  const out = {} as Record<ModuleId, boolean>;
  for (const m of MODULES) out[m.id] = true;
  return out;
}

export function moduleEnabled(modules: Record<ModuleId, boolean> | undefined, id: ModuleId): boolean {
  if (!modules) return true;
  return modules[id] !== false;
}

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
