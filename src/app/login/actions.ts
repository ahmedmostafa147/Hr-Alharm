"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export interface LoginState {
  error?: string;
}

function safeNext(next: string | null): string {
  // مسارات داخلية بس — يمنع open redirect عن طريق ?next=//evil.com
  if (!next || !next.startsWith("/") || next.startsWith("//")) return "/";
  return next;
}

/**
 * رسالة «الإيميل أو كلمة السر غلط» لازم تتقال بس لما دي تكون الحقيقة.
 * لو النت فصل أو السيرفر وقع، اللي بيحصل إن الواحد يفتكر إنه نسي
 * الباسورد ويفضل يجرّب ويغيّره من غير أي داعي.
 */
function loginErrorMessage(error: { status?: number; code?: string }): string {
  if (error.code === "invalid_credentials" || error.status === 400) {
    return "الإيميل أو كلمة السر غلط";
  }
  if (error.status === 429) {
    return "محاولات كتير في وقت قصير. استنى شوية وجرّب تاني.";
  }
  if (!error.status) {
    return "مفيش اتصال بالسيرفر. اتأكد من النت وجرّب تاني.";
  }
  return "في مشكلة في السيرفر دلوقتي. جرّب تاني كمان شوية.";
}

export async function signIn(
  _prev: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const next = safeNext(String(formData.get("next") ?? "") || null);

  if (!email || !password) {
    return { error: "اكتب الإيميل وكلمة السر" };
  }

  const supabase = await createClient();
  const { data: auth, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    return { error: loginErrorMessage(error) };
  }
  if (!auth.user) {
    return { error: "الإيميل أو كلمة السر غلط" };
  }

  // الحساب لازم يكون في قايمة المسموح لهم — مجرد وجود حساب مش كفاية.
  // لازم نفلتر بالمستخدم نفسه: الـ RLS بتخلي العضو يشوف كل الأعضاء،
  // و maybeSingle بترمي خطأ لو رجع أكتر من صف.
  const { data: member, error: memberError } = await supabase
    .from("app_users")
    .select("user_id")
    .eq("user_id", auth.user.id)
    .maybeSingle();

  // فرق مهم: «الاستعلام وقع» غير «الحساب مش في القايمة». من غير التفرقة
  // دي، أول عطل في النت بيقول للواحد إنه مش مصرّح له وهو مصرّح.
  if (memberError) {
    await supabase.auth.signOut();
    return { error: "مش قادر يتأكد من الصلاحية دلوقتي. جرّب تاني." };
  }

  if (!member) {
    await supabase.auth.signOut();
    return { error: "الحساب ده مش مصرّح له بالدخول للنظام" };
  }

  redirect(next);
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
