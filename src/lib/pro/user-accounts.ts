"use client";

/* حساب‌های کاری فروش‌یار — تا ۱۰ حساب مستقل با داده‌ها و تنظیمات جداگانه.
   حساب فعال همان استور اصلی برنامه است (froshyar-pro-v1) و داده‌های
   حساب‌های غیرفعال به‌صورت عکس (اسنپ‌شات) همین‌جا نگه‌داری می‌شود.
   با جابه‌جایی بین حساب‌ها، عکسِ حساب فعلی ذخیره و داده‌های حساب
   مقصد در استور اصلی بارگذاری می‌شود — بدون هیچ دست‌کاری دیگری. */

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { useStore, emptyProData, type ProData } from "./store";

/** سقف تعداد حساب‌ها */
export const MAX_ACCOUNTS = 10;

export interface WorkAccountMeta {
  id: string;
  name: string;
  createdAt: number;
}

interface WorkAccountsState {
  hydrated: boolean;
  accounts: WorkAccountMeta[];
  activeId: string;
  /* داده‌های حساب‌های غیرفعال — کلید = شناسه حساب */
  snapshots: Record<string, ProData>;
  setHydrated: () => void;
  /** ساخت نخستین حساب — فقط یک‌بار اجرا می‌شود */
  bootstrap: () => void;
  /** ساخت حساب خالی جدید؛ حساب فعلی با همه داده‌هایش دست‌نخورده می‌ماند */
  addAccount: (name: string) => boolean;
  /** جابه‌جایی به حساب دیگر — داده‌های هر دو حساب محفوظ می‌ماند */
  switchAccount: (id: string) => boolean;
}

function uuid(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `acc-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/** عکس گرفتن از داده‌های کامل حساب فعلی */
function currentSnapshot(): ProData {
  const s = useStore.getState();
  return {
    profile: { ...s.profile },
    categories: [...s.categories],
    products: [...s.products],
    customers: [...s.customers],
    suppliers: [...s.suppliers],
    warehouses: [...s.warehouses],
    invoices: [...s.invoices],
    purchases: [...s.purchases],
    returns: [...s.returns],
    transfers: [...s.transfers],
    countSessions: [...s.countSessions],
    accounts: [...s.accounts],
    transactions: [...s.transactions],
    stockMovements: [...s.stockMovements],
    priceChanges: [...s.priceChanges],
  };
}

export const useWorkAccounts = create<WorkAccountsState>()(
  persist(
    (set, get) => ({
      hydrated: false,
      accounts: [],
      activeId: "",
      snapshots: {},

      setHydrated: () => set({ hydrated: true }),

      bootstrap: () => {
        const s = get();
        if (!s.hydrated) return;
        if (s.accounts.length > 0) {
          /* اصلاح شناسه فعال خراب — در غیر این صورت کاری لازم نیست */
          if (!s.activeId || !s.accounts.some((a) => a.id === s.activeId)) {
            set({ activeId: s.accounts[0].id });
          }
          return;
        }
        /* اولین حساب کاربر — داده‌های موجود برنامه به همین حساب تعلق دارند */
        const id = uuid();
        set({
          accounts: [{ id, name: "حساب ۱", createdAt: Date.now() }],
          activeId: id,
        });
      },

      addAccount: (name) => {
        const s = get();
        if (s.accounts.length >= MAX_ACCOUNTS) return false;
        if (!s.activeId || !s.accounts.some((a) => a.id === s.activeId)) return false;
        const label = name.trim() || `حساب ${s.accounts.length + 1}`;
        const id = uuid();
        /* ۱) عکس داده‌های حساب فعلی ذخیره می‌شود — هیچ چیز از دست نمی‌رود
           ۲) حساب جدید فعال می‌شود
           ۳) استور اصلی با یک حساب خالی جایگزین می‌شود (معرفی‌نامه دوباره اجرا می‌شود) */
        const snap = currentSnapshot();
        set((st) => ({
          accounts: [...st.accounts, { id, name: label, createdAt: Date.now() }],
          activeId: id,
          snapshots: { ...st.snapshots, [st.activeId]: snap },
        }));
        useStore.getState().loadAccount(null);
        return true;
      },

      switchAccount: (id) => {
        const s = get();
        if (id === s.activeId) return true;
        if (!s.accounts.some((a) => a.id === id)) return false;
        /* عکس حساب فعلی → ذخیره؛ داده‌های حساب مقصد → بارگذاری */
        const snap = currentSnapshot();
        const target = s.snapshots[id] ?? emptyProData();
        useStore.getState().loadAccount(target);
        set((st) => ({
          activeId: id,
          snapshots: { ...st.snapshots, [st.activeId]: snap },
        }));
        return true;
      },
    }),
    {
      name: "froshyar-pro-accounts-v1",
      version: 1,
      storage: createJSONStorage(() => {
        if (typeof window === "undefined") {
          return { getItem: () => null, setItem: () => undefined, removeItem: () => undefined };
        }
        return window.localStorage;
      }),
      onRehydrateStorage: () => (state) => {
        if (state) state.setHydrated();
        else useWorkAccounts.getState().setHydrated();
      },
    }
  )
);

/* اگر بازیابی به هر دلیلی کامل نشد، بعد از ۲ ثانیه ادامه بده */
if (typeof window !== "undefined") {
  setTimeout(() => {
    if (!useWorkAccounts.getState().hydrated) useWorkAccounts.getState().setHydrated();
  }, 2000);
}
