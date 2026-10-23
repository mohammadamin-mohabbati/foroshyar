"use client";

/* تولید و اشتراک‌گذاری فاکتور: PNG / JPG / PDF
   - اندروید (Capacitor): ذخیره در کش + Share Plugin → منوی اشتراک‌گذاری سیستم
   - وب: Web Share API، و در نبود پشتیبانی، دانلود مستقیم */

import html2canvas from "html2canvas-pro";
import { jsPDF } from "jspdf";
import { Capacitor } from "@capacitor/core";
import { Filesystem, Directory } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";

export type ExportFormat = "png" | "jpg" | "pdf";

async function renderCanvas(el: HTMLElement): Promise<HTMLCanvasElement> {
  if (document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch (_) {}
  }
  return html2canvas(el, {
    scale: 2,
    backgroundColor: "#ffffff",
    useCORS: true,
    logging: false,
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("خطا در ساخت فایل"))),
      mime,
      quality
    );
  });
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      const comma = result.indexOf(",");
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error("خطا در تبدیل فایل"));
    reader.readAsDataURL(blob);
  });
}

async function buildBlob(
  el: HTMLElement,
  name: string,
  format: ExportFormat
): Promise<{ blob: Blob; fileName: string }> {
  const canvas = await renderCanvas(el);

  if (format === "pdf") {
    const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const pageW = 210;
    const pageH = 297;
    const imgW = pageW;
    const imgH = (canvas.height * pageW) / canvas.width;
    const data = canvas.toDataURL("image/jpeg", 0.95);
    if (imgH <= pageH) {
      pdf.addImage(data, "JPEG", 0, 0, imgW, imgH);
    } else {
      const scaledW = (canvas.width * pageH) / canvas.height;
      pdf.addImage(data, "JPEG", (pageW - scaledW) / 2, 0, scaledW, pageH);
    }
    return { blob: pdf.output("blob"), fileName: `${name}.pdf` };
  }

  const mime = format === "png" ? "image/png" : "image/jpeg";
  const blob = await canvasToBlob(canvas, mime, 0.95);
  return { blob, fileName: `${name}.${format}` };
}

async function buildFile(
  el: HTMLElement,
  name: string,
  format: ExportFormat
): Promise<File> {
  const { blob, fileName } = await buildBlob(el, name, format);
  return new File([blob], fileName, { type: blob.type || "application/octet-stream" });
}

/** اشتراک‌گذاری بومی اندروید از طریق پلاگین Share */
async function shareNative(el: HTMLElement, name: string, format: ExportFormat): Promise<ExportResult> {
  const { blob, fileName } = await buildBlob(el, name, format);
  const base64 = await blobToBase64(blob);
  const saved = await Filesystem.writeFile({
    path: fileName,
    data: base64,
    directory: Directory.Cache,
  });
  await Share.share({
    title: name,
    text: "فاکتور فروش — فروش‌یار",
    url: saved.uri,
    dialogTitle: "اشتراک‌گذاری فاکتور",
  });
  return "shared";
}

export type ExportResult = "shared" | "downloaded" | "cancelled";

/** اشتراک‌گذاری مستقیم (باز شدن منوی اشتراک اندروید) — در نبود پشتیبانی، دانلود */
export async function shareInvoice(
  el: HTMLElement,
  name: string,
  format: ExportFormat
): Promise<ExportResult> {
  // اندروید/iOS بومی: منوی اشتراک‌گذاری سیستم با پلاگین Capacitor
  if (Capacitor.isNativePlatform()) {
    return shareNative(el, name, format);
  }

  const file = await buildFile(el, name, format);
  const nav = navigator as Navigator & {
    canShare?: (data: ShareData) => boolean;
  };

  if (nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({
        files: [file],
        title: name,
        text: "فاکتور فروش",
      });
      return "shared";
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return "cancelled";
      // خطای share → دانلود
    }
  }
  downloadFile(file);
  return "downloaded";
}

/** دانلود مستقیم روی دستگاه */
export async function downloadInvoice(
  el: HTMLElement,
  name: string,
  format: ExportFormat
): Promise<ExportResult> {
  const file = await buildFile(el, name, format);
  downloadFile(file);
  return "downloaded";
}

function downloadFile(file: File) {
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
