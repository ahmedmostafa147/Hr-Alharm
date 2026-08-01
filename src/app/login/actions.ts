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

  if (error || !auth.user) {
    return { error: "الإيميل أو كلمة السر غلط" };
  }

  // الحساب لازم يكون في قايمة المسموح لهم — مجرد وجود حساب مش كفاية.
  // لازم نفلتر بالمستخدم نفسه: الـ RLS بتخلي العضو يشوف كل الأعضاء،
  // و maybeSingle بترمي خطأ لو رجع أكتر من صف.
  const { data: member } = await supabase
    .from("app_users")
    .select("user_id")
    .eq("user_id", auth.user.id)
    .maybeSingle();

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
