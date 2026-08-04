import type { MetadataRoute } from "next";

/**
 * ملف التعريف اللي بيخلي المتصفح يعرض «تثبيت التطبيق».
 *
 * الشاشة اللي بتفتح عند التثبيت هي `/` — ولو المستخدم مش داخل،
 * الـproxy بيوديه على `/login` عادي. ماحطّيناش `/login` كبداية عشان
 * اللي فاتح التطبيق وهو مسجّل يلاقي شغله على طول.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "الهرم لمواد التعبئة والتغليف — نظام المصنع",
    short_name: "الهرم",
    description:
      "حضور ومرتبات وحساب جاري، ومبيعات ومشتريات، وتشغيل ومخزن وجرد.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#ffffff",
    theme_color: "#16305c",
    lang: "ar",
    dir: "rtl",
    categories: ["business", "productivity"],
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      {
        src: "/icon-192-maskable.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icon-512-maskable.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    // اختصارات بالضغط المطوّل على أيقونة التطبيق — أكتر حاجتين بيتعملوا
    // كل يوم
    shortcuts: [
      {
        name: "تسجيل الحضور",
        short_name: "الحضور",
        url: "/attendance",
        icons: [{ src: "/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "الحركات المالية",
        short_name: "الحركات",
        url: "/transactions",
        icons: [{ src: "/icon-192.png", sizes: "192x192" }],
      },
    ],
  };
}
