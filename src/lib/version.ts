/* نسخه برنامه — تنها منبع رسمی نسخه
   همه صفحات (سایدبار، برگه فاکتور، درباره ما، فایل پشتیبان) باید از همین
   ثابت بخوانند تا هیچ نسخه دستی و ناهماهنگی در برنامه باقی نماند.
   با هر انتشار فقط package.json و APP_RELEASE_ISO به‌روز می‌شود. */

import pkg from "../../package.json";

export const APP_VERSION: string = pkg.version;

/** شماره Build — از نسخه استاندارد ساخته می‌شود: major×10000 + minor×100 + patch */
export const APP_BUILD: number = (() => {
  const [maj, min, pat] = APP_VERSION.split(".").map((n) => parseInt(n, 10) || 0);
  return maj * 10000 + min * 100 + pat;
})();

/** تاریخ انتشار این نسخه (ISO میلادی) — با هر انتشار به‌روز می‌شود */
export const APP_RELEASE_ISO = "2027-01-01";
export const APP_RELEASE_TS = Date.parse(`${APP_RELEASE_ISO}T00:00:00`);
