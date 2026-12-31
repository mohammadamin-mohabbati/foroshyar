/* فروش‌یار — تعریف سراسری پل امن نسخه ویندوز (preload) */

declare global {
  interface Window {
    foroshyar?: {
      desktop?: boolean;
      platform?: string;
      /* پشتیبان‌گیری خودکار */
      chooseBackupDir?: () => Promise<string | null>;
      writeBackup?: (payload: string, dir: string) => Promise<string | null>;
    };
  }
}

export {};
