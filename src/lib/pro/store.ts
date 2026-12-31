"use client";

/* فروش‌یار — استور مرکزی
   استور مرکزی پرو؛ داده‌ها داخل همین واحد مدیریت می‌شوند */

import { create } from "zustand";
import { persist, createJSONStorage, type StateStorage } from "zustand/middleware";
import {
  type CashAccount,
  type CashTransaction,
  type Category,
  type CheckDoc,
  type CheckStatus,
  type CountSession,
  type Customer,
  type InstallmentPlan,
  type Invoice,
  type ModuleId,
  type PriceChange,
  type Product,
  type Profile,
  type Purchase,
  type ReturnDoc,
  type ScreenId,
  type StockMovement,
  type Supplier,
  type ThemeId,
  type TransferDoc,
  type UserRow,
  type Warehouse,
  defaultProfile,
  defaultModules,
  ROLE_LABEL,
} from "./types";
import { buildDemoData } from "./demo";
import { remainingOf } from "./helpers";

/* حافظه محلی ایمن — اگر دسترسی مسدود بود برنامه قفل نمی‌شود */
const safeLocalStorage: StateStorage = {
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
      /* سهمیه پر است یا دسترسی ممکن نیست — نادیده گرفته می‌شود */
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

export interface ProData {
  profile: Profile;
  categories: Category[];
  products: Product[];
  customers: Customer[];
  suppliers: Supplier[];
  warehouses: Warehouse[];
  invoices: Invoice[];
  purchases: Purchase[];
  returns: ReturnDoc[];
  transfers: TransferDoc[];
  countSessions: CountSession[];
  accounts: CashAccount[];
  transactions: CashTransaction[];
  stockMovements: StockMovement[];
  priceChanges: PriceChange[];
  checks: CheckDoc[];
  installments: InstallmentPlan[];
  users: UserRow[];
  activityLog: { id: string; at: number; userName: string; action: string; detail: string }[];
}

export interface ProUi {
  screen: ScreenId;
  sidebarOpen: boolean; // موبایل: باز بودن دراور
  sidebarCollapsed: boolean; // دسکتاپ: حالت آیکنی
  newInvoiceOpen: boolean; // کلید میان‌بر «فاکتور جدید» از داشبورد/ناوبری
  newPurchaseOpen: boolean;
  commandOpen: boolean;
}

interface ProState extends ProData, ProUi {
  hydrated: boolean;
  currentUserId: string | null;
  setHydrated: () => void;
  /* ناوبری */
  setScreen: (s: ScreenId) => void;
  toggleSidebar: () => void;
  setMobileSidebar: (open: boolean) => void;
  setCommandOpen: (open: boolean) => void;
  openNewInvoice: () => void;
  consumeNewInvoice: () => void;
  openNewPurchase: () => void;
  consumeNewPurchase: () => void;
  /* پروفایل و ظاهر */
  updateProfile: (patch: Partial<Profile>) => void;
  setTheme: (t: ThemeId) => void;
  setDark: (d: boolean) => void;
  /* دسته‌بندی */
  addCategory: (name: string, parentId: string | null) => void;
  updateCategory: (id: string, name: string) => void;
  deleteCategory: (id: string) => void;
  /* کالا */
  addProduct: (p: Omit<Product, "id" | "createdAt">, initialStock?: { warehouseId: string; qty: number }) => void;
  updateProduct: (id: string, patch: Partial<Product>) => void;
  deleteProduct: (id: string) => void;
  /* مشتری و تأمین‌کننده */
  addCustomer: (c: Omit<Customer, "id" | "createdAt">) => Customer;
  updateCustomer: (id: string, patch: Partial<Customer>) => void;
  deleteCustomer: (id: string) => void;
  addSupplier: (s: Omit<Supplier, "id" | "createdAt">) => void;
  updateSupplier: (id: string, patch: Partial<Supplier>) => void;
  deleteSupplier: (id: string) => void;
  /* انبار */
  addWarehouse: (name: string, note?: string) => void;
  updateWarehouse: (id: string, patch: Partial<Warehouse>) => void;
  deleteWarehouse: (id: string) => { ok: boolean; error?: string };
  setDefaultWarehouse: (id: string) => void;
  /* گردش دستی انبار */
  addStockMovement: (m: {
    productId: string;
    warehouseId: string;
    type: "manual_in" | "manual_out" | "adjust";
    qty: number; // manual_in/manual_out = مقدار مطلق؛ adjust = موجودی واقعی جدید
    unitCost?: number;
    note?: string;
  }) => { ok: boolean; error?: string };
  deleteStockMovement: (id: string) => { ok: boolean; error?: string };
  /* فاکتور فروش و پیش‌فاکتور */
  saveInvoice: (inv: Invoice) => void;
  deleteInvoice: (id: string) => { ok: boolean; error?: string };
  convertQuotation: (id: string) => Invoice | null;
  /** ابطال مستند فاکتور فروش — برگشت انبار و لغو تراکنش‌ها با سند معکوس */
  voidInvoice: (id: string, reason: string) => { ok: boolean; error?: string };
  /** ابطال مستند فاکتور خرید */
  voidPurchase: (id: string, reason: string) => { ok: boolean; error?: string };
  /* خرید */
  savePurchase: (p: Purchase) => void;
  deletePurchase: (id: string) => { ok: boolean; error?: string };
  /* مرجوعی */
  addReturn: (r: {
    invoiceId: string;
    items: { productId: string | null; name: string; qty: number; unit: string; unitPrice: number }[];
    reason: ReturnDoc["reason"];
    restock: boolean;
    refundMethod: ReturnDoc["refundMethod"];
    note?: string;
    /** تعویض کالا — کالاهای تحویل‌شده به مشتری */
    exchangeItems?: { productId: string | null; name: string; qty: number; unit: string; unitPrice: number }[];
  }) => ReturnDoc | null;
  deleteReturn: (id: string) => void;
  /* انتقال بین انبارها */
  addTransfer: (t: {
    fromWarehouseId: string;
    toWarehouseId: string;
    items: { productId: string; qty: number; unit: string }[];
    note?: string;
  }) => { ok: boolean; error?: string; doc?: TransferDoc };
  deleteTransfer: (id: string) => void;
  /* انبارگردانی */
  createCountSession: (warehouseId: string) => CountSession | null;
  updateCountLine: (sessionId: string, productId: string, countedQty: number | null) => void;
  applyCountSession: (id: string) => { ok: boolean; error?: string };
  deleteCountSession: (id: string) => void;
  /* حسابداری */
  addAccount: (a: Omit<CashAccount, "id" | "createdAt">) => void;
  updateAccount: (id: string, patch: Partial<CashAccount>) => void;
  deleteAccount: (id: string) => { ok: boolean; error?: string };
  addTransaction: (t: Omit<CashTransaction, "id" | "createdAt" | "refType" | "refId">) => void;
  updateTransaction: (id: string, patch: Partial<CashTransaction>) => { ok: boolean; error?: string };
  deleteTransaction: (id: string) => { ok: boolean; error?: string };
  /* چک‌ها */
  addCheck: (c: Omit<CheckDoc, "id" | "number" | "status" | "clearedAt" | "createdAt">) => CheckDoc;
  setCheckStatus: (id: string, status: CheckStatus) => { ok: boolean; error?: string };
  deleteCheck: (id: string) => { ok: boolean; error?: string };
  /* اقساط */
  createInstallmentPlan: (p: { invoiceId: string; count: number; firstDueDate: number; note?: string }) => { ok: boolean; error?: string; plan?: InstallmentPlan };
  payInstallment: (planId: string, amount: number, accountId?: string | null) => { ok: boolean; error?: string };
  deleteInstallmentPlan: (id: string) => { ok: boolean; error?: string };
  /* کاربران و فعالیت */
  addUser: (u: Omit<UserRow, "id" | "createdAt">) => { ok: boolean; error?: string; user?: UserRow };
  updateUser: (id: string, patch: Partial<UserRow>) => void;
  deleteUser: (id: string) => { ok: boolean; error?: string };
  setCurrentUser: (id: string | null) => void;
  logActivity: (action: string, detail?: string) => void;
  /* ماژول‌ها */
  setModuleEnabled: (id: ModuleId, enabled: boolean) => void;
  /* داده‌ها */
  restoreAll: (d: ProData) => void;
  loadAccount: (d: ProData | null) => void;
  loadDemoData: (patch?: Partial<Profile>) => void;
  resetAll: () => void;
  markBackedUp: () => void;
}

/* ---------------- ابزارها ---------------- */

const uuid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

function makeMovement(
  m:
    & Omit<StockMovement, "id" | "createdAt" | "refId" | "refLabel" | "unitCost">
    & { refId?: string; refLabel?: string; unitCost?: number; createdAt?: number }
): StockMovement {
  return {
    id: uuid(),
    createdAt: m.createdAt ?? Date.now(),
    productId: m.productId,
    productName: m.productName,
    warehouseId: m.warehouseId,
    warehouseName: m.warehouseName,
    type: m.type,
    qty: m.qty,
    signed: m.signed,
    unitCost: m.unitCost ?? 0,
    refType: m.refType,
    refId: m.refId ?? "",
    refLabel: m.refLabel ?? "",
    note: m.note ?? "",
  };
}

function stockIn(productId: string, warehouseId: string, movements: StockMovement[]): number {
  let sum = 0;
  for (const m of movements) {
    if (m.productId === productId && m.warehouseId === warehouseId) sum += m.signed;
  }
  return sum;
}

/** شماره بعدی سند از بین شماره‌های موجود */
function nextNumber(existing: string[], start: number): string {
  let max = 0;
  for (const n of existing) {
    const v = parseInt(n, 10);
    if (!Number.isNaN(v) && v > max) max = v;
  }
  return String(Math.max(max + 1, start || 1));
}

/** بازسازی تراکنش‌های خودکار یک فاکتور فروش از پرداخت‌هایش */
function syncInvoiceTx(state: ProData, inv: Invoice, fresh: CashTransaction[]): CashTransaction[] {
  const out = fresh.filter((t) => !(t.refType === "invoice" && t.refId === inv.id));
  if (inv.type !== "sale") return out;
  const defaultAcc = state.accounts[0]?.id ?? null;
  for (const p of inv.payments) {
    if (p.amount <= 0) continue;
    const acc = p.accountId && state.accounts.some((a) => a.id === p.accountId) ? p.accountId : defaultAcc;
    if (!acc) continue;
    out.push({
      id: uuid(),
      accountId: acc,
      type: "in",
      amount: Math.round(p.amount),
      category: "فروش",
      description: `دریافت بابت فاکتور ${inv.number}`,
      refType: "invoice",
      refId: inv.id,
      date: p.date || inv.issueDate,
      createdAt: Date.now(),
    });
  }
  return out;
}

/** بازسازی تراکنش‌های خودکار یک فاکتور خرید */
function syncPurchaseTx(state: ProData, p: Purchase, fresh: CashTransaction[]): CashTransaction[] {
  const out = fresh.filter((t) => !(t.refType === "purchase" && t.refId === p.id));
  const defaultAcc = state.accounts[0]?.id ?? null;
  for (const pay of p.payments) {
    if (pay.amount <= 0) continue;
    const acc = pay.accountId && state.accounts.some((a) => a.id === pay.accountId) ? pay.accountId : defaultAcc;
    if (!acc) continue;
    out.push({
      id: uuid(),
      accountId: acc,
      type: "out",
      amount: Math.round(pay.amount),
      category: "خرید",
      description: `پرداخت بابت خرید ${p.number}`,
      refType: "purchase",
      refId: p.id,
      date: pay.date || p.issueDate,
      createdAt: Date.now(),
    });
  }
  return out;
}

/** نام کاربر فعال برای ثبت فعالیت */
function currentUserName(s: { users?: UserRow[]; currentUserId?: string | null }): string {
  if (!s.users || s.users.length === 0) return "مدیر";
  const u = s.currentUserId ? s.users.find((x) => x.id === s.currentUserId) : undefined;
  return u?.name ?? s.users.find((x) => x.role === "owner")?.name ?? s.users[0].name;
}

/** ردیف فعالیت آماده برای ورود به گزارش فعالیت */
function activityRow(s: { users?: UserRow[]; currentUserId?: string | null }, action: string, detail: string) {
  return { id: uuid(), at: Date.now(), userName: currentUserName(s), action, detail };
}

const initialWarehouses: Warehouse[] = [
  { id: "wh-main", name: "انبار اصلی", note: "", isDefault: true, createdAt: Date.now() },
];

const defaultData: ProData = {
  profile: defaultProfile,
  categories: [],
  products: [],
  customers: [],
  suppliers: [],
  warehouses: initialWarehouses,
  invoices: [],
  purchases: [],
  returns: [],
  transfers: [],
  countSessions: [],
  accounts: [],
  transactions: [],
  stockMovements: [],
  priceChanges: [],
  checks: [],
  installments: [],
  users: [],
  activityLog: [],
};

/** داده‌ی خالی برای حساب کاری جدید — معرفی‌نامه برای تنظیمات جداگانه اجرا می‌شود */
export function emptyProData(): ProData {
  return {
    ...defaultData,
    profile: { ...defaultProfile, onboarded: false },
  };
}

export const useStore = create<ProState>()(
  persist(
    (set, get) => ({
      ...defaultData,
      screen: "dashboard",
      sidebarOpen: false,
      sidebarCollapsed: false,
      newInvoiceOpen: false,
      newPurchaseOpen: false,
      commandOpen: false,
      hydrated: false,
      currentUserId: null,

      setHydrated: () => set({ hydrated: true }),

      /* ---------- ناوبری ---------- */
      setScreen: (s) => set({ screen: s, sidebarOpen: false }),
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setMobileSidebar: (open) => set({ sidebarOpen: open }),
      setCommandOpen: (open) => set({ commandOpen: open }),
      openNewInvoice: () => set({ screen: "invoices", newInvoiceOpen: true, sidebarOpen: false }),
      consumeNewInvoice: () => set({ newInvoiceOpen: false }),
      openNewPurchase: () => set({ screen: "purchases", newPurchaseOpen: true, sidebarOpen: false }),
      consumeNewPurchase: () => set({ newPurchaseOpen: false }),

      /* ---------- پروفایل ---------- */
      updateProfile: (patch) => set((s) => ({ profile: { ...s.profile, ...patch } })),
      setTheme: (t) => set((s) => ({ profile: { ...s.profile, theme: t } })),
      setDark: (d) => set((s) => ({ profile: { ...s.profile, dark: d } })),
      markBackedUp: () =>
        set((s) => ({ profile: { ...s.profile, lastBackupAt: Date.now() } })),

      /* ---------- دسته‌بندی ---------- */
      addCategory: (name, parentId) =>
        set((s) => ({
          categories: [
            ...s.categories,
            { id: uuid(), name: name.trim(), parentId, createdAt: Date.now() },
          ],
        })),
      updateCategory: (id, name) =>
        set((s) => ({
          categories: s.categories.map((c) => (c.id === id ? { ...c, name: name.trim() } : c)),
        })),
      deleteCategory: (id) =>
        set((s) => ({
          /* فرزندان به والد دسته حذف‌شده منتقل می‌شوند */
          categories: s.categories
            .filter((c) => c.id !== id)
            .map((c) => (c.parentId === id ? { ...c, parentId: s.categories.find((x) => x.id === id)?.parentId ?? null } : c)),
          products: s.products.map((p) => (p.categoryId === id ? { ...p, categoryId: null } : p)),
        })),

      /* ---------- کالا ---------- */
      addProduct: (p, initialStock) => {
        const id = uuid();
        const product: Product = { ...p, id, createdAt: Date.now() };
        set((s) => {
          const movements: StockMovement[] = [];
          if (
            p.type === "goods" &&
            initialStock &&
            initialStock.qty > 0
          ) {
            const wh = s.warehouses.find((w) => w.id === initialStock.warehouseId) ?? s.warehouses[0];
            if (wh) {
              movements.push(
                makeMovement({
                  productId: id,
                  productName: p.name,
                  warehouseId: wh.id,
                  warehouseName: wh.name,
                  type: "initial",
                  qty: initialStock.qty,
                  signed: initialStock.qty,
                  unitCost: p.purchasePrice,
                  refType: "initial",
                  refLabel: "موجودی اولیه",
                  note: "موجودی اولیه هنگام ثبت کالا",
                })
              );
            }
          }
          return { products: [product, ...s.products], stockMovements: [...movements, ...s.stockMovements] };
        });
      },
      updateProduct: (id, patch) =>
        set((s) => {
          const product = s.products.find((p) => p.id === id);
          if (!product) return {};
          const changes = [...s.priceChanges];
          const now = Date.now();
          if (typeof patch.salePrice === "number" && patch.salePrice !== product.salePrice) {
            changes.unshift({
              id: uuid(),
              productId: id,
              productName: product.name,
              oldPrice: product.salePrice,
              newPrice: patch.salePrice,
              kind: "sale",
              createdAt: now,
            });
          }
          if (typeof patch.purchasePrice === "number" && patch.purchasePrice !== product.purchasePrice) {
            changes.unshift({
              id: uuid(),
              productId: id,
              productName: product.name,
              oldPrice: product.purchasePrice,
              newPrice: patch.purchasePrice,
              kind: "purchase",
              createdAt: now,
            });
          }
          return {
            products: s.products.map((p) => (p.id === id ? { ...p, ...patch } : p)),
            priceChanges: changes,
          };
        }),
      deleteProduct: (id) =>
        set((s) => ({ products: s.products.filter((p) => p.id !== id) })),

      /* ---------- مشتری ---------- */
      addCustomer: (c) => {
        const customer: Customer = { ...c, id: uuid(), createdAt: Date.now() };
        set((s) => ({ customers: [customer, ...s.customers] }));
        return customer;
      },
      updateCustomer: (id, patch) =>
        set((s) => ({ customers: s.customers.map((c) => (c.id === id ? { ...c, ...patch } : c)) })),
      deleteCustomer: (id) =>
        set((s) => ({ customers: s.customers.filter((c) => c.id !== id) })),

      /* ---------- تأمین‌کننده ---------- */
      addSupplier: (sp) =>
        set((s) => ({
          suppliers: [{ ...sp, id: uuid(), createdAt: Date.now() }, ...s.suppliers],
        })),
      updateSupplier: (id, patch) =>
        set((s) => ({ suppliers: s.suppliers.map((x) => (x.id === id ? { ...x, ...patch } : x)) })),
      deleteSupplier: (id) =>
        set((s) => ({ suppliers: s.suppliers.filter((x) => x.id !== id) })),

      /* ---------- انبار ---------- */
      addWarehouse: (name, note = "") =>
        set((s) => ({
          warehouses: [
            ...s.warehouses,
            { id: uuid(), name: name.trim(), note, isDefault: s.warehouses.length === 0, createdAt: Date.now() },
          ],
        })),
      updateWarehouse: (id, patch) =>
        set((s) => ({
          warehouses: s.warehouses.map((w) => (w.id === id ? { ...w, ...patch } : w)),
        })),
      deleteWarehouse: (id) => {
        const s = get();
        const wh = s.warehouses.find((w) => w.id === id);
        if (!wh) return { ok: false, error: "انبار یافت نشد" };
        if (s.warehouses.length <= 1) return { ok: false, error: "حداقل یک انبار باید وجود داشته باشد" };
        if (wh.isDefault) return { ok: false, error: "ابتدا انبار پیش‌فرض را تغییر دهید" };
        const used =
          s.stockMovements.some((m) => m.warehouseId === id) ||
          s.invoices.some((i) => i.warehouseId === id) ||
          s.purchases.some((p) => p.warehouseId === id);
        if (used) return { ok: false, error: "برای این انبار گردش ثبت شده و قابل حذف نیست" };
        set((st) => ({ warehouses: st.warehouses.filter((w) => w.id !== id) }));
        return { ok: true };
      },
      setDefaultWarehouse: (id) =>
        set((s) => ({
          warehouses: s.warehouses.map((w) => ({ ...w, isDefault: w.id === id })),
        })),

      /* ---------- گردش دستی انبار ---------- */
      addStockMovement: (m) => {
        const s = get();
        const product = s.products.find((p) => p.id === m.productId);
        if (!product) return { ok: false, error: "کالا یافت نشد" };
        const wh = s.warehouses.find((w) => w.id === m.warehouseId);
        if (!wh) return { ok: false, error: "انبار یافت نشد" };
        if (m.type === "adjust") {
          /* اصلاح: ورودی = موجودی واقعی شمارش‌شده */
          const current = stockIn(m.productId, m.warehouseId, s.stockMovements);
          const delta = Math.round(m.qty) - current;
          if (delta === 0) return { ok: false, error: "موجودی واقعی با موجودی دفتری برابر است" };
          set((st) => ({
            stockMovements: [
              makeMovement({
                productId: product.id,
                productName: product.name,
                warehouseId: wh.id,
                warehouseName: wh.name,
                type: "adjust",
                qty: Math.abs(delta),
                signed: delta,
                refType: "adjust",
                refLabel: "اصلاح موجودی",
                note: m.note ?? `اصلاح از ${current} به ${Math.round(m.qty)}`,
              }),
              ...st.stockMovements,
            ],
          }));
          return { ok: true };
        }
        const qty = Math.abs(Math.round(m.qty));
        if (qty <= 0) return { ok: false, error: "مقدار باید بزرگ‌تر از صفر باشد" };
        if (m.type === "manual_out" && stockIn(m.productId, m.warehouseId, s.stockMovements) < qty) {
          return { ok: false, error: "موجودی کافی نیست" };
        }
        set((st) => ({
          stockMovements: [
            makeMovement({
              productId: product.id,
              productName: product.name,
              warehouseId: wh.id,
              warehouseName: wh.name,
              type: m.type,
              qty,
              signed: m.type === "manual_in" ? qty : -qty,
              unitCost: m.type === "manual_in" ? Math.max(0, m.unitCost ?? product.purchasePrice) : 0,
              refType: "manual",
              refLabel: m.type === "manual_in" ? "ورود دستی" : "خروج دستی",
              note: m.note ?? (m.type === "manual_in" ? "رسید انبار" : "حواله انبار"),
            }),
            ...st.stockMovements,
          ],
        }));
        return { ok: true };
      },
      deleteStockMovement: (id) => {
        const s = get();
        const m = s.stockMovements.find((x) => x.id === id);
        if (!m) return { ok: false, error: "گردش یافت نشد" };
        if (!["manual_in", "manual_out", "initial", "adjust"].includes(m.type)) {
          return { ok: false, error: "گردش‌های سند خودکار قابل حذف نیستند" };
        }
        set((st) => ({ stockMovements: st.stockMovements.filter((x) => x.id !== id) }));
        return { ok: true };
      },

      /* ---------- فاکتور فروش ---------- */
      saveInvoice: (inv) =>
        set((s) => {
          const exists = s.invoices.some((i) => i.id === inv.id);
          let movements = s.stockMovements.filter(
            (m) => !(m.refType === "invoice" && m.refId === inv.id)
          );
          if (inv.type === "sale") {
            const wh = s.warehouses.find((w) => w.id === inv.warehouseId) ?? s.warehouses[0];
            const auto: StockMovement[] = [];
            for (const item of inv.items) {
              if (!item.productId) continue;
              const p = s.products.find((x) => x.id === item.productId);
              if (!p || p.type !== "goods") continue;
              auto.push(
                makeMovement({
                  productId: p.id,
                  productName: p.name,
                  warehouseId: wh?.id ?? "",
                  warehouseName: wh?.name ?? "",
                  type: "sale_out",
                  qty: item.qty,
                  signed: -item.qty,
                  refType: "invoice",
                  refId: inv.id,
                  refLabel: `فاکتور ${inv.number}`,
                  note: "کسر خودکار با صدور فاکتور",
                  createdAt: inv.issueDate,
                })
              );
            }
            movements = [...auto, ...movements];
          }
          const transactions = syncInvoiceTx(s, inv, s.transactions);
          return {
            invoices: exists
              ? s.invoices.map((i) => (i.id === inv.id ? inv : i))
              : [inv, ...s.invoices],
            stockMovements: movements,
            transactions,
          };
        }),
      deleteInvoice: (id) => {
        const s = get();
        const inv = s.invoices.find((i) => i.id === id);
        if (!inv) return { ok: false, error: "فاکتور یافت نشد" };
        if (inv.type === "sale") {
          return { ok: false, error: "فاکتور فروش از سیستم حذف نمی‌شود؛ از عملیات «ابطال سند» استفاده کنید" };
        }
        set((st) => ({
          invoices: st.invoices.filter((i) => i.id !== id),
          stockMovements: st.stockMovements.filter((m) => !(m.refType === "invoice" && m.refId === id)),
          transactions: st.transactions.filter((t) => !(t.refType === "invoice" && t.refId === id)),
        }));
        return { ok: true };
      },

      /* ---------- ابطال سند فروش (به‌جای حذف) ---------- */
      voidInvoice: (id, reason) => {
        const s = get();
        const inv = s.invoices.find((i) => i.id === id);
        if (!inv) return { ok: false, error: "فاکتور یافت نشد" };
        if (inv.type !== "sale") return { ok: false, error: "پیش‌فاکتور ابطال نمی‌شود؛ قابل حذف است" };
        if (inv.status === "voided") return { ok: false, error: "این سند قبلاً ابطال شده است" };
        if (inv.correctsId) return { ok: false, error: "سند اصلاحی جایگزین این سند شده است" };
        if (s.returns.some((r) => r.invoiceId === id)) {
          return { ok: false, error: "برای این فاکتور مرجوعی ثبت شده است؛ ابتدا مرجوعی را مدیریت کنید" };
        }
        if (s.installments.some((p) => p.invoiceId === id && p.status === "open")) {
          return { ok: false, error: "برای این فاکتور برنامه اقساط جاری وجود دارد" };
        }
        if (s.checks.some((c) => c.invoiceId === id && (c.status === "open" || c.status === "cleared"))) {
          return { ok: false, error: "این فاکتور چک در جریان یا وصول‌شده دارد؛ ابتدا چک‌ها را مدیریت کنید" };
        }
        const reasonText = (reason || "").trim() || "بدون ذکر دلیل";
        const now = Date.now();
        /* برگشت کالاهای خارج‌شده از انبار با گردش معکوس ابطال */
        const movements: StockMovement[] = [];
        for (const m of s.stockMovements) {
          if (m.refType === "invoice" && m.refId === id && m.signed < 0) {
            movements.push(
              makeMovement({
                productId: m.productId,
                productName: m.productName,
                warehouseId: m.warehouseId,
                warehouseName: m.warehouseName,
                type: "void_in",
                qty: m.qty,
                signed: Math.abs(m.signed),
                unitCost: m.unitCost,
                refType: "void",
                refId: id,
                refLabel: `ابطال فاکتور ${inv.number}`,
                note: `برگشت کالا با ابطال سند — دلیل: ${reasonText}`,
              })
            );
          }
        }
        /* لغو تراکنش‌های مالی فاکتور با سند معکوس */
        const transactions: CashTransaction[] = [];
        for (const t of s.transactions) {
          if (t.refType === "invoice" && t.refId === id) {
            transactions.push({
              id: uuid(),
              accountId: t.accountId,
              type: t.type === "in" ? "out" : "in",
              amount: t.amount,
              category: "ابطال سند",
              description: `لغو تراکنش فاکتور ${inv.number} — ${t.description}`,
              refType: "void",
              refId: id,
              date: now,
              createdAt: now,
            });
          }
        }
        set((st) => ({
          invoices: st.invoices.map((i) =>
            i.id === id ? { ...i, status: "voided" as const, voidedAt: now, voidReason: reasonText } : i
          ),
          stockMovements: [...movements, ...st.stockMovements],
          transactions: [...transactions, ...st.transactions],
          activityLog: [
            activityRow(st, "ابطال فاکتور", `فاکتور ${inv.number} — دلیل: ${reasonText}`),
            ...st.activityLog,
          ].slice(0, 500),
        }));
        return { ok: true };
      },

      /* ---------- ابطال سند خرید ---------- */
      voidPurchase: (id, reason) => {
        const s = get();
        const p = s.purchases.find((x) => x.id === id);
        if (!p) return { ok: false, error: "فاکتور خرید یافت نشد" };
        if (p.status === "voided") return { ok: false, error: "این سند قبلاً ابطال شده است" };
        if (p.correctsId) return { ok: false, error: "سند اصلاحی جایگزین این سند شده است" };
        if (s.checks.some((c) => c.purchaseId === id && (c.status === "open" || c.status === "cleared"))) {
          return { ok: false, error: "این خرید چک در جریان یا وصول‌شده دارد؛ ابتدا چک‌ها را مدیریت کنید" };
        }
        const reasonText = (reason || "").trim() || "بدون ذکر دلیل";
        const now = Date.now();
        const movements: StockMovement[] = [];
        for (const m of s.stockMovements) {
          if (m.refType === "purchase" && m.refId === id && m.signed > 0) {
            movements.push(
              makeMovement({
                productId: m.productId,
                productName: m.productName,
                warehouseId: m.warehouseId,
                warehouseName: m.warehouseName,
                type: "void_out",
                qty: m.qty,
                signed: -Math.abs(m.signed),
                unitCost: 0,
                refType: "void",
                refId: id,
                refLabel: `ابطال خرید ${p.number}`,
                note: `برداشت کالا با ابطال سند خرید — دلیل: ${reasonText}`,
              })
            );
          }
        }
        const transactions: CashTransaction[] = [];
        for (const t of s.transactions) {
          if (t.refType === "purchase" && t.refId === id) {
            transactions.push({
              id: uuid(),
              accountId: t.accountId,
              type: t.type === "out" ? "in" : "out",
              amount: t.amount,
              category: "ابطال سند",
              description: `لغو تراکنش خرید ${p.number} — ${t.description}`,
              refType: "void",
              refId: id,
              date: now,
              createdAt: now,
            });
          }
        }
        set((st) => ({
          purchases: st.purchases.map((x) =>
            x.id === id ? { ...x, status: "voided" as const, voidedAt: now, voidReason: reasonText } : x
          ),
          stockMovements: [...movements, ...st.stockMovements],
          transactions: [...transactions, ...st.transactions],
          activityLog: [
            activityRow(st, "ابطال خرید", `فاکتور خرید ${p.number} — دلیل: ${reasonText}`),
            ...st.activityLog,
          ].slice(0, 500),
        }));
        return { ok: true };
      },
      convertQuotation: (id) => {
        const s = get();
        const q = s.invoices.find((i) => i.id === id && i.type === "quotation");
        if (!q) return null;
        const wh = s.warehouses.find((w) => w.id === q.warehouseId) ?? s.warehouses[0];
        const sale: Invoice = {
          ...q,
          id: uuid(),
          type: "sale",
          number: nextNumber(
            s.invoices.filter((i) => i.type === "sale").map((i) => i.number),
            s.profile.invoiceStart
          ),
          payments: [],
          issueDate: Date.now(),
          createdAt: Date.now(),
          updatedAt: Date.now(),
          note: q.note ? `${q.note}\n(تبدیل از پیش‌فاکتور ${q.number})` : `(تبدیل از پیش‌فاکتور ${q.number})`,
          warehouseId: wh?.id ?? "",
        };
        set((st) => ({ invoices: [sale, ...st.invoices] }));
        /* کسر انبار برای فاکتور تازه‌ساخته‌شده */
        get().saveInvoice(sale);
        return sale;
      },

      /* ---------- خرید ---------- */
      savePurchase: (p) =>
        set((s) => {
          const exists = s.purchases.some((x) => x.id === p.id);
          let movements = s.stockMovements.filter(
            (m) => !(m.refType === "purchase" && m.refId === p.id)
          );
          const wh = s.warehouses.find((w) => w.id === p.warehouseId) ?? s.warehouses[0];
          const auto: StockMovement[] = [];
          let products = [...s.products];
          const priceChanges = [...s.priceChanges];
          for (const item of p.items) {
            if (!item.productId) continue;
            const idx = products.findIndex((x) => x.id === item.productId);
            const prod = products[idx];
            if (!prod || prod.type !== "goods") continue;
            auto.push(
              makeMovement({
                productId: prod.id,
                productName: prod.name,
                warehouseId: wh?.id ?? "",
                warehouseName: wh?.name ?? "",
                type: "purchase_in",
                qty: item.qty,
                signed: item.qty,
                unitCost: item.unitCost,
                refType: "purchase",
                refId: p.id,
                refLabel: `خرید ${p.number}`,
                note: "رسید خودکار فاکتور خرید",
                createdAt: p.issueDate,
              })
            );
            if (p.updateCost && item.unitCost > 0 && item.unitCost !== prod.purchasePrice) {
              if (!exists) {
                priceChanges.unshift({
                  id: uuid(),
                  productId: prod.id,
                  productName: prod.name,
                  oldPrice: prod.purchasePrice,
                  newPrice: item.unitCost,
                  kind: "purchase",
                  createdAt: Date.now(),
                });
              }
              products[idx] = { ...prod, purchasePrice: item.unitCost };
            }
          }
          movements = [...auto, ...movements];
          const transactions = syncPurchaseTx(s, p, s.transactions);
          return {
            purchases: exists
              ? s.purchases.map((x) => (x.id === p.id ? p : x))
              : [p, ...s.purchases],
            stockMovements: movements,
            products,
            priceChanges,
            transactions,
          };
        }),
      deletePurchase: (id) => {
        const s = get();
        const p = s.purchases.find((x) => x.id === id);
        if (!p) return { ok: false, error: "فاکتور خرید یافت نشد" };
        if (p.status !== "voided") {
          return { ok: false, error: "فقط سند ابطالی حذف نهایی می‌شود؛ ابتدا سند را ابطال کنید" };
        }
        set((st) => ({
          purchases: st.purchases.filter((x) => x.id !== id),
          stockMovements: st.stockMovements.filter((m) => !(m.refType === "purchase" && m.refId === id)),
          transactions: st.transactions.filter((t) => !(t.refType === "purchase" && t.refId === id)),
        }));
        return { ok: true };
      },

      /* ---------- مرجوعی ---------- */
      addReturn: (r) => {
        const s = get();
        const inv = s.invoices.find((i) => i.id === r.invoiceId);
        if (!inv) return null;
        const items = r.items.map((it) => ({
          id: uuid(),
          productId: it.productId,
          name: it.name,
          qty: it.qty,
          unit: it.unit,
          unitPrice: it.unitPrice,
          total: Math.round(it.qty * it.unitPrice),
        }));
        const total = items.reduce((sum, it) => sum + it.total, 0);
        /* تعویض کالا — کالاهای جایگزین تحویل‌شده به مشتری */
        const exchangeItems = (r.exchangeItems ?? []).map((it) => ({
          id: uuid(),
          productId: it.productId,
          name: it.name,
          qty: it.qty,
          unit: it.unit,
          unitPrice: it.unitPrice,
          total: Math.round(it.qty * it.unitPrice),
        }));
        const exchangeTotal = exchangeItems.reduce((sum, it) => sum + it.total, 0);
        const hasExchange = exchangeItems.length > 0;
        const net = total - exchangeTotal; // مثبت = عودت به مشتری، منفی = دریافت مابه‌التفاوت
        const doc: ReturnDoc = {
          id: uuid(),
          number: nextNumber(s.returns.map((x) => x.number), 1),
          invoiceId: inv.id,
          invoiceNumber: inv.number,
          customerId: inv.customerId,
          customerName: inv.customerName,
          warehouseId: inv.warehouseId,
          items,
          total,
          reason: r.reason,
          restock: r.restock,
          refundMethod: r.refundMethod,
          refundAmount: r.refundMethod === "credit" ? Math.max(net, 0) : 0,
          note: r.note ?? "",
          createdAt: Date.now(),
          exchangeItems: hasExchange ? exchangeItems : undefined,
          exchangeTotal: hasExchange ? exchangeTotal : undefined,
          netSettlement: hasExchange ? net : undefined,
        };
        const wh = s.warehouses.find((w) => w.id === inv.warehouseId) ?? s.warehouses[0];
        const movements: StockMovement[] = [];
        if (r.restock) {
          for (const it of items) {
            if (!it.productId) continue;
            const p = s.products.find((x) => x.id === it.productId);
            if (!p || p.type !== "goods") continue;
            movements.push(
              makeMovement({
                productId: p.id,
                productName: p.name,
                warehouseId: wh?.id ?? "",
                warehouseName: wh?.name ?? "",
                type: "return_in",
                qty: it.qty,
                signed: it.qty,
                refType: "return",
                refId: doc.id,
                refLabel: `مرجوعی ${doc.number}`,
                note: "برگشت به انبار با ثبت مرجوعی",
              })
            );
          }
        }
        /* کالاهای تعویضی از انبار خارج می‌شوند */
        for (const it of exchangeItems) {
          if (!it.productId) continue;
          const p = s.products.find((x) => x.id === it.productId);
          if (!p || p.type !== "goods") continue;
          movements.push(
            makeMovement({
              productId: p.id,
              productName: p.name,
              warehouseId: wh?.id ?? "",
              warehouseName: wh?.name ?? "",
              type: "sale_out",
              qty: it.qty,
              signed: -it.qty,
              refType: "return",
              refId: doc.id,
              refLabel: `تعویض کالا ${doc.number}`,
              note: "خروج کالای جایگزین در تعویض کالا",
            })
          );
        }
        const transactions = [...s.transactions];
        if (r.refundMethod !== "credit" && s.accounts.length > 0) {
          if (net > 0) {
            transactions.unshift({
              id: uuid(),
              accountId: s.accounts[0].id,
              type: "out",
              amount: net,
              category: "مرجوعی",
              description: hasExchange
                ? `عودت مابه‌التفاوت تعویض کالا ${doc.number} بابت فاکتور ${inv.number}`
                : `عودت وجه مرجوعی ${doc.number} بابت فاکتور ${inv.number}`,
              refType: "return",
              refId: doc.id,
              date: Date.now(),
              createdAt: Date.now(),
            });
          } else if (net < 0) {
            transactions.unshift({
              id: uuid(),
              accountId: s.accounts[0].id,
              type: "in",
              amount: Math.abs(net),
              category: "فروش",
              description: `دریافت مابه‌التفاوت تعویض کالا ${doc.number} بابت فاکتور ${inv.number}`,
              refType: "return",
              refId: doc.id,
              date: Date.now(),
              createdAt: Date.now(),
            });
          }
        }
        set((st) => ({
          returns: [doc, ...st.returns],
          stockMovements: [...movements, ...st.stockMovements],
          transactions,
          activityLog: [
            activityRow(
              st,
              hasExchange ? "تعویض کالا" : "ثبت مرجوعی",
              hasExchange
                ? `مرجوعی ${doc.number} بابت فاکتور ${inv.number} — عودت خالص: ${Math.abs(net).toLocaleString("fa-IR")} تومان`
                : `مرجوعی ${doc.number} بابت فاکتور ${inv.number}`
            ),
            ...st.activityLog,
          ].slice(0, 500),
        }));
        return doc;
      },
      deleteReturn: (id) =>
        set((s) => ({
          returns: s.returns.filter((r) => r.id !== id),
          stockMovements: s.stockMovements.filter((m) => !(m.refType === "return" && m.refId === id)),
          transactions: s.transactions.filter((t) => !(t.refType === "return" && t.refId === id)),
        })),

      /* ---------- انتقال بین انبارها ---------- */
      addTransfer: (t) => {
        const s = get();
        if (t.fromWarehouseId === t.toWarehouseId) {
          return { ok: false, error: "انبار مبدأ و مقصد باید متفاوت باشند" };
        }
        const from = s.warehouses.find((w) => w.id === t.fromWarehouseId);
        const to = s.warehouses.find((w) => w.id === t.toWarehouseId);
        if (!from || !to) return { ok: false, error: "انبار یافت نشد" };
        for (const item of t.items) {
          if (item.qty <= 0) return { ok: false, error: "مقدار انتقال باید بزرگ‌تر از صفر باشد" };
          if (stockIn(item.productId, t.fromWarehouseId, s.stockMovements) < item.qty) {
            const p = s.products.find((x) => x.id === item.productId);
            return { ok: false, error: `موجودی «${p?.name ?? "کالا"}» در انبار مبدأ کافی نیست` };
          }
        }
        const doc: TransferDoc = {
          id: uuid(),
          number: nextNumber(s.transfers.map((x) => x.number), 1),
          fromWarehouseId: from.id,
          fromWarehouseName: from.name,
          toWarehouseId: to.id,
          toWarehouseName: to.name,
          items: t.items.map((it) => ({
            id: uuid(),
            productId: it.productId,
            productName: s.products.find((x) => x.id === it.productId)?.name ?? "",
            qty: it.qty,
            unit: it.unit,
          })),
          note: t.note ?? "",
          createdAt: Date.now(),
        };
        const movements: StockMovement[] = [];
        for (const item of doc.items) {
          movements.push(
            makeMovement({
              productId: item.productId,
              productName: item.productName,
              warehouseId: from.id,
              warehouseName: from.name,
              type: "transfer_out",
              qty: item.qty,
              signed: -item.qty,
              refType: "transfer",
              refId: doc.id,
              refLabel: `انتقال ${doc.number}`,
              note: `انتقال به ${to.name}`,
            })
          );
          movements.push(
            makeMovement({
              productId: item.productId,
              productName: item.productName,
              warehouseId: to.id,
              warehouseName: to.name,
              type: "transfer_in",
              qty: item.qty,
              signed: item.qty,
              refType: "transfer",
              refId: doc.id,
              refLabel: `انتقال ${doc.number}`,
              note: `انتقال از ${from.name}`,
            })
          );
        }
        set((st) => ({
          transfers: [doc, ...st.transfers],
          stockMovements: [...movements, ...st.stockMovements],
        }));
        return { ok: true, doc };
      },
      deleteTransfer: (id) =>
        set((s) => ({
          transfers: s.transfers.filter((t) => t.id !== id),
          stockMovements: s.stockMovements.filter((m) => !(m.refType === "transfer" && m.refId === id)),
        })),

      /* ---------- انبارگردانی ---------- */
      createCountSession: (warehouseId) => {
        const s = get();
        const wh = s.warehouses.find((w) => w.id === warehouseId);
        if (!wh) return null;
        const goods = s.products.filter((p) => p.type === "goods");
        const session: CountSession = {
          id: uuid(),
          warehouseId: wh.id,
          warehouseName: wh.name,
          status: "open",
          lines: goods.map((p) => ({
            productId: p.id,
            productName: p.name,
            systemQty: stockIn(p.id, wh.id, s.stockMovements),
            countedQty: null,
          })),
          note: "",
          createdAt: Date.now(),
          appliedAt: null,
        };
        set((st) => ({ countSessions: [session, ...st.countSessions] }));
        return session;
      },
      updateCountLine: (sessionId, productId, countedQty) =>
        set((s) => ({
          countSessions: s.countSessions.map((c) =>
            c.id === sessionId
              ? {
                  ...c,
                  lines: c.lines.map((l) =>
                    l.productId === productId ? { ...l, countedQty } : l
                  ),
                }
              : c
          ),
        })),
      applyCountSession: (id) => {
        const s = get();
        const session = s.countSessions.find((c) => c.id === id);
        if (!session) return { ok: false, error: "جلسه شمردن یافت نشد" };
        if (session.status !== "open") return { ok: false, error: "این جلسه قبلاً اعمال شده است" };
        const movements: StockMovement[] = [];
        for (const line of session.lines) {
          if (line.countedQty === null) continue;
          const delta = Math.round(line.countedQty) - line.systemQty;
          if (delta === 0) continue;
          movements.push(
            makeMovement({
              productId: line.productId,
              productName: line.productName,
              warehouseId: session.warehouseId,
              warehouseName: session.warehouseName,
              type: "adjust",
              qty: Math.abs(delta),
              signed: delta,
              refType: "adjust",
              refId: session.id,
              refLabel: "انبارگردانی",
              note: `شمردن واقعی: ${Math.round(line.countedQty)} — دفتری: ${line.systemQty}`,
              createdAt: Date.now(),
            })
          );
        }
        set((st) => ({
          countSessions: st.countSessions.map((c) =>
            c.id === id ? { ...c, status: "applied", appliedAt: Date.now() } : c
          ),
          stockMovements: [...movements, ...st.stockMovements],
        }));
        return { ok: true };
      },
      deleteCountSession: (id) =>
        set((s) => ({ countSessions: s.countSessions.filter((c) => c.id !== id) })),

      /* ---------- حسابداری ---------- */
      addAccount: (a) =>
        set((s) => ({ accounts: [...s.accounts, { ...a, id: uuid(), createdAt: Date.now() }] })),
      updateAccount: (id, patch) =>
        set((s) => ({ accounts: s.accounts.map((a) => (a.id === id ? { ...a, ...patch } : a)) })),
      deleteAccount: (id) => {
        const s = get();
        if (s.transactions.some((t) => t.accountId === id)) {
          return { ok: false, error: "برای این حساب تراکنش ثبت شده و قابل حذف نیست" };
        }
        set((st) => ({ accounts: st.accounts.filter((a) => a.id !== id) }));
        return { ok: true };
      },
      addTransaction: (t) =>
        set((s) => ({
          transactions: [
            { ...t, id: uuid(), refType: "manual", refId: "", createdAt: Date.now() },
            ...s.transactions,
          ],
        })),
      updateTransaction: (id, patch) => {
        const s = get();
        const t = s.transactions.find((x) => x.id === id);
        if (!t) return { ok: false, error: "تراکنش یافت نشد" };
        if (t.refType !== "manual") {
          return { ok: false, error: "تراکنش‌های سند خودکار قابل ویرایش نیستند" };
        }
        set((st) => ({
          transactions: st.transactions.map((x) => (x.id === id ? { ...x, ...patch } : x)),
        }));
        return { ok: true };
      },
      deleteTransaction: (id) => {
        const s = get();
        const t = s.transactions.find((x) => x.id === id);
        if (!t) return { ok: false, error: "تراکنش یافت نشد" };
        if (t.refType !== "manual") {
          return { ok: false, error: "تراکنش‌های سند خودکار از روی سند اصلی مدیریت می‌شوند" };
        }
        set((st) => ({ transactions: st.transactions.filter((x) => x.id !== id) }));
        return { ok: true };
      },

      /* ---------- چک‌ها ---------- */
      addCheck: (c) => {
        const s = get();
        const doc: CheckDoc = {
          ...c,
          id: uuid(),
          number: nextNumber(s.checks.map((x) => x.number), 1),
          status: "open",
          clearedAt: null,
          createdAt: Date.now(),
        };
        set((st) => ({
          checks: [doc, ...st.checks],
          activityLog: [
            activityRow(st, c.kind === "received" ? "ثبت چک دریافتی" : "ثبت چک پرداختی", `چک ${doc.checkNumber} ${doc.bankName} به مبلغ ${doc.amount.toLocaleString("fa-IR")}`),
            ...st.activityLog,
          ].slice(0, 500),
        }));
        return doc;
      },
      setCheckStatus: (id, status) => {
        const s = get();
        const c = s.checks.find((x) => x.id === id);
        if (!c) return { ok: false, error: "چک یافت نشد" };
        if (c.status === status) return { ok: true };
        if (status === "canceled" && c.status !== "open") {
          return { ok: false, error: "فقط چک در جریان قابل لغو است" };
        }
        const now = Date.now();
        let transactions = s.transactions;
        if (status === "cleared") {
          const acc = c.accountId && s.accounts.some((a) => a.id === c.accountId) ? c.accountId : s.accounts[0]?.id ?? null;
          if (!acc) return { ok: false, error: "ابتدا در صفحه حسابداری یک حساب صندوق یا بانک بسازید" };
          transactions = [
            {
              id: uuid(),
              accountId: acc,
              type: c.kind === "received" ? "in" : "out",
              amount: Math.round(c.amount),
              category: c.kind === "received" ? "وصول چک" : "پرداخت چک",
              description: `${c.kind === "received" ? "وصول" : "پرداخت"} چک شماره ${c.checkNumber} بانک ${c.bankName} — ${c.partyName}`,
              refType: "check",
              refId: c.id,
              date: now,
              createdAt: now,
            },
            ...s.transactions,
          ];
        }
        set((st) => ({
          checks: st.checks.map((x) =>
            x.id === id ? { ...x, status, clearedAt: status === "cleared" ? now : x.clearedAt } : x
          ),
          transactions,
          activityLog: [
            activityRow(st, status === "cleared" ? "وصول/پرداخت چک" : status === "bounced" ? "ثبت برگشت چک" : "لغو چک", `چک ${c.checkNumber} بانک ${c.bankName} — ${c.partyName}`),
            ...st.activityLog,
          ].slice(0, 500),
        }));
        return { ok: true };
      },
      deleteCheck: (id) => {
        const s = get();
        const c = s.checks.find((x) => x.id === id);
        if (!c) return { ok: false, error: "چک یافت نشد" };
        if (c.status === "cleared" || c.status === "bounced") {
          return { ok: false, error: "چک وصول‌شده یا برگشتی سند مالی دارد و حذف نمی‌شود" };
        }
        set((st) => ({
          checks: st.checks.filter((x) => x.id !== id),
          transactions: st.transactions.filter((t) => !(t.refType === "check" && t.refId === id)),
        }));
        return { ok: true };
      },

      /* ---------- اقساط ---------- */
      createInstallmentPlan: (p) => {
        const s = get();
        const inv = s.invoices.find((i) => i.id === p.invoiceId);
        if (!inv || inv.type !== "sale" || inv.status === "voided") {
          return { ok: false, error: "فاکتور فروش معتبر یافت نشد" };
        }
        if (s.installments.some((x) => x.invoiceId === p.invoiceId)) {
          return { ok: false, error: "برای این فاکتور قبلاً برنامه اقساط ثبت شده است" };
        }
        const total = Math.round(remainingOf(inv));
        if (total <= 0) return { ok: false, error: "این فاکتور مانده بدهی ندارد" };
        const count = Math.max(2, Math.round(p.count));
        const perAmount = Math.ceil(total / count);
        const day = 86400000;
        const dueDates = Array.from({ length: count }, (_, k) => p.firstDueDate + k * 30 * day);
        const plan: InstallmentPlan = {
          id: uuid(),
          number: nextNumber(s.installments.map((x) => x.number), 1),
          invoiceId: inv.id,
          invoiceNumber: inv.number,
          customerId: inv.customerId,
          customerName: inv.customerName,
          total,
          count,
          perAmount,
          dueDates,
          paidAmount: 0,
          status: "open",
          note: p.note ?? "",
          createdAt: Date.now(),
        };
        set((st) => ({
          installments: [plan, ...st.installments],
          activityLog: [
            activityRow(st, "تعریف برنامه اقساط", `فاکتور ${inv.number} در ${count} قسط ${perAmount.toLocaleString("fa-IR")} تومانی`),
            ...st.activityLog,
          ].slice(0, 500),
        }));
        return { ok: true, plan };
      },
      payInstallment: (planId, amount, accountId) => {
        const s = get();
        const plan = s.installments.find((x) => x.id === planId);
        if (!plan) return { ok: false, error: "برنامه اقساط یافت نشد" };
        if (plan.status === "settled") return { ok: false, error: "این برنامه تسویه شده است" };
        const amt = Math.round(amount);
        if (amt <= 0) return { ok: false, error: "مبلغ پرداخت باید بزرگ‌تر از صفر باشد" };
        const acc = accountId && s.accounts.some((a) => a.id === accountId) ? accountId : s.accounts[0]?.id ?? null;
        if (!acc) return { ok: false, error: "ابتدا در صفحه حسابداری یک حساب صندوق یا بانک بسازید" };
        const now = Date.now();
        const paidAmount = Math.min(plan.total, plan.paidAmount + amt);
        set((st) => ({
          installments: st.installments.map((x) =>
            x.id === planId
              ? { ...x, paidAmount, status: paidAmount >= x.total ? ("settled" as const) : ("open" as const) }
              : x
          ),
          transactions: [
            {
              id: uuid(),
              accountId: acc,
              type: "in" as const,
              amount: amt,
              category: "قسط",
              description: `دریافت قسط بابت فاکتور ${plan.invoiceNumber} (برنامه ${plan.number})`,
              refType: "installment",
              refId: plan.id,
              date: now,
              createdAt: now,
            },
            ...st.transactions,
          ],
          activityLog: [
            activityRow(st, "دریافت قسط", `فاکتور ${plan.invoiceNumber} به مبلغ ${amt.toLocaleString("fa-IR")} تومان`),
            ...st.activityLog,
          ].slice(0, 500),
        }));
        return { ok: true };
      },
      deleteInstallmentPlan: (id) => {
        const s = get();
        const plan = s.installments.find((x) => x.id === id);
        if (!plan) return { ok: false, error: "برنامه یافت نشد" };
        if (plan.paidAmount > 0) {
          return { ok: false, error: "برنامه دارای پرداخت ثبت‌شده است و حذف نمی‌شود" };
        }
        set((st) => ({ installments: st.installments.filter((x) => x.id !== id) }));
        return { ok: true };
      },

      /* ---------- کاربران و فعالیت ---------- */
      addUser: (u) => {
        const s = get();
        if (s.users.length >= 20) return { ok: false, error: "سقف تعداد کاربران پر است" };
        const name = (u.name || "").trim();
        if (!name) return { ok: false, error: "نام کاربر الزامی است" };
        const pin = (u.pin || "").trim();
        if (!/^\d{4,6}$/.test(pin)) return { ok: false, error: "رمز باید ۴ تا ۶ رقم عددی باشد" };
        if (s.users.some((x) => x.pin === pin)) return { ok: false, error: "این رمز قبلاً برای کاربر دیگری ثبت شده است" };
        const user: UserRow = { ...u, name, id: uuid(), createdAt: Date.now() };
        set((st) => ({
          users: [...st.users, user],
          activityLog: [activityRow(st, "ایجاد کاربر", `${name} (${ROLE_LABEL[user.role]})`), ...st.activityLog].slice(0, 500),
        }));
        return { ok: true, user };
      },
      updateUser: (id, patch) =>
        set((s) => ({ users: s.users.map((x) => (x.id === id ? { ...x, ...patch } : x)) })),
      deleteUser: (id) => {
        const s = get();
        const u = s.users.find((x) => x.id === id);
        if (!u) return { ok: false, error: "کاربر یافت نشد" };
        if (u.role === "owner" && s.users.filter((x) => x.role === "owner" && x.active).length <= 1) {
          return { ok: false, error: "حداقل یک مدیر کل فعال باید باقی بماند" };
        }
        set((st) => ({
          users: st.users.filter((x) => x.id !== id),
          currentUserId: st.currentUserId === id ? null : st.currentUserId,
          activityLog: [activityRow(st, "حذف کاربر", u.name), ...st.activityLog].slice(0, 500),
        }));
        return { ok: true };
      },
      setCurrentUser: (id) => set(() => ({ currentUserId: id })),
      logActivity: (action, detail = "") =>
        set((s) => ({
          activityLog: [activityRow(s, action, detail), ...s.activityLog].slice(0, 500),
        })),

      /* ---------- ماژول‌ها ---------- */
      setModuleEnabled: (id, enabled) =>
        set((s) => ({
          profile: { ...s.profile, modules: { ...s.profile.modules, [id]: enabled } },
          activityLog: [
            activityRow(s, enabled ? "فعال‌سازی ماژول" : "غیرفعال‌سازی ماژول", id),
            ...s.activityLog,
          ].slice(0, 500),
        })),

      /* ---------- داده‌ها ---------- */
      restoreAll: (d) =>
        set(() => ({
          profile: d.profile,
          categories: d.categories,
          products: d.products,
          customers: d.customers,
          suppliers: d.suppliers,
          warehouses: d.warehouses,
          invoices: d.invoices,
          purchases: d.purchases,
          returns: d.returns,
          transfers: d.transfers,
          countSessions: d.countSessions,
          accounts: d.accounts,
          transactions: d.transactions,
          stockMovements: d.stockMovements,
          priceChanges: d.priceChanges,
          checks: d.checks ?? [],
          installments: d.installments ?? [],
          users: d.users ?? [],
          activityLog: d.activityLog ?? [],
        })),
      /** جابه‌جایی حساب کاری — کل داده‌ها با حساب مقصد جایگزین می‌شود؛ بدون داده یعنی حساب خالی */
      loadAccount: (d) =>
        set(() => ({
          ...(d
            ? {
                profile: d.profile,
                categories: d.categories,
                products: d.products,
                customers: d.customers,
                suppliers: d.suppliers,
                warehouses: d.warehouses,
                invoices: d.invoices,
                purchases: d.purchases,
                returns: d.returns,
                transfers: d.transfers,
                countSessions: d.countSessions,
                accounts: d.accounts,
                transactions: d.transactions,
                stockMovements: d.stockMovements,
                priceChanges: d.priceChanges,
                checks: d.checks ?? [],
                installments: d.installments ?? [],
                users: d.users ?? [],
                activityLog: d.activityLog ?? [],
              }
            : emptyProData()),
          screen: "dashboard",
          sidebarOpen: false,
          newInvoiceOpen: false,
          newPurchaseOpen: false,
          commandOpen: false,
          currentUserId: null,
        })),
      loadDemoData: (patch) => set(() => ({ ...buildDemoData(patch ?? {}) })),
      resetAll: () =>
        set(() => ({
          ...defaultData,
          profile: { ...defaultProfile },
        })),
    }),
    {
      name: "froshyar-pro-v1",
      version: 2,
      storage: createJSONStorage(() => safeLocalStorage),
      migrate: (persisted) => {
        const d = (persisted ?? {}) as Partial<ProData> & { currentUserId?: string | null };
        return {
          ...d,
          profile: {
            ...defaultProfile,
            ...(d.profile ?? {}),
            modules: { ...defaultModules(), ...(d.profile?.modules ?? {}) },
          },
          checks: d.checks ?? [],
          installments: d.installments ?? [],
          users: d.users ?? [],
          activityLog: d.activityLog ?? [],
        } as ProState;
      },
      partialize: (s) => ({
        profile: s.profile,
        categories: s.categories,
        products: s.products,
        customers: s.customers,
        suppliers: s.suppliers,
        warehouses: s.warehouses,
        invoices: s.invoices,
        purchases: s.purchases,
        returns: s.returns,
        transfers: s.transfers,
        countSessions: s.countSessions,
        accounts: s.accounts,
        transactions: s.transactions,
        stockMovements: s.stockMovements,
        priceChanges: s.priceChanges,
        checks: s.checks,
        installments: s.installments,
        users: s.users,
        activityLog: s.activityLog,
        currentUserId: s.currentUserId,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated();
      },
    }
  )
);

/* انبار پیش‌فرض همیشه باید وجود داشته باشد */
export function defaultWarehouseOf(warehouses: Warehouse[]): Warehouse {
  return warehouses.find((w) => w.isDefault) ?? warehouses[0];
}
