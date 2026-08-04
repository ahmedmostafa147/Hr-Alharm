import type { MetadataRoute } from "next";

/**
 * البرنامج جوّه المصنع ومالوش لازمة في محركات البحث — والصفحات كلها
 * ورا تسجيل دخول أصلاً. `noindex` متحطوط في الميتاداتا كمان، وده
 * بيخلي النية واضحة للزواحف اللي بتقرا الملف ده قبل ما تطلب أي صفحة.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", disallow: "/" },
  };
}
