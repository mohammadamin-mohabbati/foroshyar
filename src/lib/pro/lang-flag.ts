/* زبان فعلی رابط — ماژول کوچک بدون وابستگی تا حلقه وارد (import) رخ ندهد.
   persian.ts برای قالب‌بندی عدد و تاریخ به این فلگ نگاه می‌کند تا در زبان
   انگلیسی، ارقام لاتین و تاریخ میلادی ارائه شود. */

export type AppLang = "fa" | "en";

let APP_LANG: AppLang = "fa";

export function setAppLang(l: AppLang): void {
  APP_LANG = l;
}

export function appLang(): AppLang {
  return APP_LANG;
}

export function isEn(): boolean {
  return APP_LANG === "en";
}
