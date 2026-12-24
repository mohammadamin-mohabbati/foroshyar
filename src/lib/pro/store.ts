"use client";

/* فروش‌یار — استور مرکزی
   استور مرکزی پرو؛ داده‌ها داخل همین واحد مدیریت می‌شوند */

import { create } from "zustand";
import { persist, createJSONStorage, type StateStorage } from "zustand/middleware";
import {
  type CashAccount,
  type CashTransaction,
  type Category,
  type CountSession,
  type Customer,
  type Invoice,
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
  type Warehouse,
  defaultProfile,
} from "./types";
import { buildDemoData } from "./demo";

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
  deleteInvoice: (id: string) => void;
  convertQuotation: (id: string) => Invoice | null;
  /* خرید */
  savePurchase: (p: Purchase) => void;
  deletePurchase: (id: string) => void;
  /* مرجوعی */
  addReturn: (r: {
    invoiceId: string;
    items: { productId: string | null; name: string; qty: number; unit: string; unitPrice: number }[];
    reason: ReturnDoc["reason"];
    restock: boolean;
    refundMethod: ReturnDoc["refundMethod"];
    note?: string;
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
      deleteInvoice: (id) =>
        set((s) => ({
          invoices: s.invoices.filter((i) => i.id !== id),
          stockMovements: s.stockMovements.filter((m) => !(m.refType === "invoice" && m.refId === id)),
          transactions: s.transactions.filter((t) => !(t.refType === "invoice" && t.refId === id)),
        })),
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
      deletePurchase: (id) =>
        set((s) => ({
          purchases: s.purchases.filter((p) => p.id !== id),
          stockMovements: s.stockMovements.filter((m) => !(m.refType === "purchase" && m.refId === id)),
          transactions: s.transactions.filter((t) => !(t.refType === "purchase" && t.refId === id)),
        })),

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
          refundAmount: r.refundMethod === "credit" ? total : 0,
          note: r.note ?? "",
          createdAt: Date.now(),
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
        const transactions = [...s.transactions];
        if (r.refundMethod !== "credit" && s.accounts.length > 0) {
          transactions.unshift({
            id: uuid(),
            accountId: s.accounts[0].id,
            type: "out",
            amount: total,
            category: "مرجوعی",
            description: `عودت وجه مرجوعی ${doc.number} بابت فاکتور ${inv.number}`,
            refType: "return",
            refId: doc.id,
            date: Date.now(),
            createdAt: Date.now(),
          });
        }
        set((st) => ({
          returns: [doc, ...st.returns],
          stockMovements: [...movements, ...st.stockMovements],
          transactions,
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
              }
            : emptyProData()),
          screen: "dashboard",
          sidebarOpen: false,
          newInvoiceOpen: false,
          newPurchaseOpen: false,
          commandOpen: false,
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
      version: 1,
      storage: createJSONStorage(() => safeLocalStorage),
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
