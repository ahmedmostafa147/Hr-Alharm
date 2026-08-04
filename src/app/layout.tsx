import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans_Arabic } from "next/font/google";
import { ServiceWorkerRegistrar } from "@/components/pwa";
import "./globals.css";

const arabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-arabic",
  display: "swap",
});

export const metadata: Metadata = {
  // الاسم الكامل في التبويب عشان اللي فاتح كذا تبويب يعرف ده إيه
  title: "الهرم لمواد التعبئة والتغليف — نظام المرتبات والحساب الجاري",
  description: "حضور ومرتبات وحساب جاري لعمال الهرم لمواد التعبئة والتغليف",
  applicationName: "نظام المصنع",
  // ملف التعريف بيتولّد من app/manifest.ts — ده اللي بيخلي المتصفح
  // يعرض «تثبيت التطبيق»
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "الهرم",
    // شريط الحالة بيبقى بلون التطبيق بدل الأبيض لما يتفتح متثبّت
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
  },
  // البرنامج جوّه المصنع — مالوش لازمة في نتايج البحث
  robots: { index: false, follow: false },
  other: {
    // Next بيطلّع `mobile-web-app-capable` (المعيار الحديث). الآيفونات
    // القديمة لسه بتدوّر على النسخة القديمة دي، فبنحطها معاها.
    "apple-mobile-web-app-capable": "yes",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // لون شريط المتصفح — نفس لون الهوية عشان التطبيق المتثبّت يبان
  // كأنه تطبيق مش صفحة
  themeColor: "#16305c",
  // الشاشة بتوصل لحواف الموبايل، والـlayout فيه safe-area-inset
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="ar"
      dir="rtl"
      className={`${arabic.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        {children}
        <ServiceWorkerRegistrar />
      </body>
    </html>
  );
}
