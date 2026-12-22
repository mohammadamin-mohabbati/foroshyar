"use client";

/* نگه‌دارنده چاپ — نسخه چاپی سند دقیقاً مثل پیش‌نمایش
   محتوا به یک عنصر مستقیم زیر body منتقل می‌شود؛ در هنگام چاپ
   همه بخش‌های دیگر پنهان و فقط همین برگه روی کاغذ می‌رود */

import { createPortal } from "react-dom";
import type { ReactNode } from "react";

let printMountEl: HTMLElement | null = null;

function getPrintMount(): HTMLElement | null {
  if (typeof document === "undefined") return null;
  if (!printMountEl) {
    printMountEl = document.getElementById("fy-print-mount");
    if (!printMountEl) {
      printMountEl = document.createElement("div");
      printMountEl.id = "fy-print-mount";
      document.body.appendChild(printMountEl);
    }
  }
  return printMountEl;
}

export function PrintMount({ children }: { children: ReactNode }) {
  /* فقط در مرورگر — در پیش‌رندر خروجی نمی‌دهد */
  if (typeof document === "undefined") return null;
  const el = getPrintMount();
  return el ? createPortal(children, el) : null;
}
