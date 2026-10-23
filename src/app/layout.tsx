import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "فروش‌یار | صدور فاکتور ساده و سریع",
  description:
    "برنامه حرفه‌ای صدور فاکتور برای کسب‌وکارها؛ کاملاً آفلاین، بدون نیاز به اینترنت، با فونت فارسی، ۶ تم رنگی و اشتراک‌گذاری فاکتور به صورت PNG، JPG و PDF",
  applicationName: "فروش‌یار",
  manifest: "/manifest.json",
  icons: {
    icon: "/icon.png",
    shortcut: "/icon.png",
    apple: "/apple-touch-icon.png",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "فروش‌یار",
  },
  keywords: ["فاکتور", "فروش‌یار", "صورتحساب", "حسابداری", "فروشگاه", "آفلاین"],
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#0B5D50",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fa" dir="rtl" suppressHydrationWarning>
      <body className="antialiased bg-background text-foreground">{children}</body>
    </html>
  );
}
