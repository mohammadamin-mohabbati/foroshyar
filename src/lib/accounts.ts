"use client";

/* مدیریت حساب‌های کاربری — تا ۱۰ حساب مستقل با داده‌ها و تنظیمات جداگانه؛
   حساب فعال همان استور اصلی برنامه است (froshyar-v1) و داده‌های
   حساب‌های غیرفعال به‌صورت عکس (اسنپ‌شات) همین‌جا نگه‌داری می‌شود.
   با جابه‌جایی بین حساب‌ها، عکسِ حساب فعلی ذخیره و داده‌های حساب
   مقصد در استور اصلی بارگذاری می‌شود — بدون هیچ دست‌کاری دیگری. */

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { safeLocalStorage, useStore, type AccountSnapshot } from "./store";

/** سقف تعداد حساب‌ها */
export const MAX_ACCOUNTS = 10;

export interface AccountMeta {
  id: string;
  name: string;
  createdAt: number;
}

interface AccountsState {
  hydrated: boolean;
  accounts: AccountMeta[];
  activeId: string;
  /* داده‌های حساب‌های غیرفعال — کلید = شناسه حساب */
  snapshots: Record<string, AccountSnapshot>;
  setHydrated: () => void;
  /** ساخت نخستین حساب برای کاربران فعلی — فقط یک‌بار اجرا می‌شود */
  bootstrap: () => void;
  /** ساخت حساب خالی جدید؛ حساب فعلی با همه داده‌هایش دست‌نخورده می‌ماند */
  addAccount: (name: string) => boolean;
  /** جابه‌جایی به حساب دیگر — داده‌های هر دو حساب محفوظ می‌ماند */
  switchAccount: (id: string) => boolean;
  /** حذف کامل یک حساب به‌همراه همه داده‌هایش — آخرین حساب قابل حذف نیست */
  deleteAccount: (id: string) => boolean;
}

/** عکس گرفتن از وضعیت کامل حساب فعلی */
function currentSnapshot(): AccountSnapshot {
  const s = useStore.getState();
  return {
    profile: { ...s.profile },
    products: [...s.products],
    customers: [...s.customers],
    invoices: [...s.invoices],
    returns: [...s.returns],
    stockMovements: [...s.stockMovements],
    priceChanges: [...s.priceChanges],
    editorDraft: s.editorDraft,
  };
}

export const useAccounts = create<AccountsState>()(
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
        /* اولین حساب کاربر — داده‌های موجود برنامه به همین حساب تعلق دارند
           و لازم نیست جابه‌جا شود؛ فقط شناسه ثبت می‌شود */
        const id = crypto.randomUUID();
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
        const id = crypto.randomUUID();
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
        const target = s.snapshots[id] ?? null;
        useStore.getState().loadAccount(target);
        set((st) => ({
          activeId: id,
          snapshots: { ...st.snapshots, [st.activeId]: snap },
        }));
        return true;
      },

      deleteAccount: (id) => {
        const s = get();
        if (!s.accounts.some((a) => a.id === id)) return false;
        /* آخرین حساب قابل حذف نیست — حداقل یک حساب همیشه باید بماند */
        if (s.accounts.length <= 1) return false;
        const remaining = s.accounts.filter((a) => a.id !== id);
        const snapshots = { ...s.snapshots };
        delete snapshots[id];
        if (id === s.activeId) {
          /* حذف حساب فعال → داده‌هایش (که همین الان در استور اصلی است)
             دور ریخته می‌شود و داده‌های اولین حساب باقی‌مانده بارگذاری می‌شود */
          const next = remaining[0];
          useStore.getState().loadAccount(snapshots[next.id] ?? null);
          set({ accounts: remaining, activeId: next.id, snapshots });
        } else {
          /* حذف حساب غیرفعال — فقط عکس ذخیره‌شده‌اش پاک می‌شود */
          set({ accounts: remaining, snapshots });
        }
        return true;
      },
    }),
    {
      name: "froshyar-accounts-v1",
      version: 1,
      storage: createJSONStorage(() => safeLocalStorage),
      onRehydrateStorage: () => (state) => {
        if (state) state.setHydrated();
        else useAccounts.getState().setHydrated();
      },
    }
  )
);

/* اگر بازیابی به هر دلیلی کامل نشد، بعد از ۲ ثانیه ادامه بده */
if (typeof window !== "undefined") {
  setTimeout(() => {
    if (!useAccounts.getState().hydrated) useAccounts.getState().setHydrated();
  }, 2000);
}
