/* فروش‌یار ویندوز — پل امن بین صفحه و فرآیند اصلی
   فقط پرچم‌های غیرحساس در معرض دید قرار می‌گیرد؛ هیچ API خطرناکی نیست */

const { contextBridge } = require("electron");

contextBridge.exposeInMainWorld("foroshyar", {
  desktop: true,
  platform: process.platform,
});
