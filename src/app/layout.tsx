import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans_Arabic } from "next/font/google";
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
  applicationName: "نظام المرتبات والحساب الجاري",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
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
      <body className="min-h-full">{children}</body>
    </html>
  );
}
