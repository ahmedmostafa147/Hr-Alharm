import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Next 16: الملف ده كان اسمه `middleware.ts` والدالة `middleware`.
 * الاتنين اتغيروا لـ `proxy` — الاسم القديم مابيتنفذش خالص.
 *
 * وظيفته هنا: تحديث الجلسة + إعادة توجيه مبدئية.
 * التحقق الفعلي بيحصل في كل صفحة عن طريق `requireUser()`.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;
  const isAuthRoute = pathname.startsWith("/login");

  if (!user && !isAuthRoute) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  if (user && isAuthRoute) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: [
    /*
     * كل المسارات ما عدا الملفات الثابتة والصور.
     *
     * وملفات الـPWA كمان: المتصفح بيجيب `manifest.webmanifest` و
     * `sw.js` من غير جلسة، ولو اترد عليهم تحويل لصفحة الدخول،
     * «تثبيت التطبيق» مابيظهرش أصلاً وعامل الخدمة مابيتسجّلش.
     */
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|offline.html|robots.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
