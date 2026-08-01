import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Database } from "./database.types";

/** Next 16: `cookies()` بقت async — الوصول المتزامن اتشال خالص */
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, options);
            }
          } catch {
            // اتنادت من Server Component — الـ proxy بيتولى تحديث الجلسة
          }
        },
      },
    },
  );
}

/**
 * التحقق الحقيقي من الجلسة.
 *
 * الـ proxy بيعمل فحص مبدئي بس (زي ما دوكس Next بتقول صراحةً إنه
 * مش حل مصادقة كامل)، فكل صفحة محمية لازم تتحقق بنفسها هنا.
 */
export async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");
  return { supabase, user };
}
