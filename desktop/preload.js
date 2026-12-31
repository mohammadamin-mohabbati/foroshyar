/* فروش‌یار ویندوز — پل امن بین صفحه و فرآیند اصلی
   فقط پرچم‌های غیرحساس و دو فرمان پشتیبان‌گیری خودکار در معرض دید قرار می‌گیرد */

const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("foroshyar", {
  desktop: true,
  platform: process.platform,
  /* پشتیبان‌گیری خودکار — انتخاب پوشه مقصد و نوشتن فایل پشتیبان در هارد */
  chooseBackupDir: () => ipcRenderer.invoke("fy:choose-backup-dir"),
  writeBackup: (payload, dir) => ipcRenderer.invoke("fy:write-backup", payload, dir),
});
