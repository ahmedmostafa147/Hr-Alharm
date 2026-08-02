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

  const { data: member, error } = await supabase
    .from("app_users")
    .select("display_name, role")
    .eq("user_id", user.id)
    .maybeSingle();

  // لو ماقدرناش نتأكد من الدور، منقولش «محرّر» على سبيل التخمين.
  // الافتراض الآمن إنه مشاهد — الأسوأ إنه يشوف أزرار مايقدرش يستعملها،
  // مش إنه يفتكر إنه ممنوع وهو مسموح.
  const role: AppRole =
    !error && member?.role === "editor" ? "editor" : "viewer";

  return {
    supabase,
    user,
    role,
    isEditor: role === "editor",
    displayName: member?.display_name ?? user.email ?? "",
  };
}

export type AppRole = "editor" | "viewer";

/**
 * رسالة موحّدة لما مشاهد يحاول يعدّل.
 *
 * المنع الحقيقي في الـ RLS — الجملة دي عشان المشاهد يفهم إيه اللي حصل
 * بدل رسالة قاعدة بيانات. كل فعل بيكتب لازم يبدأ بـ:
 *   const { supabase, isEditor } = await requireUser();
 *   if (!isEditor) return { error: VIEWER_BLOCKED };
 */
export const VIEWER_BLOCKED =
  "حسابك للاطلاع بس — التعديل عند صاحب صلاحية التعديل.";
