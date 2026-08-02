"use server";

import { revalidatePath } from "next/cache";
import { requireUser, VIEWER_BLOCKED } from "@/lib/supabase/server";

export interface FormState {
  error?: string;
  ok?: string;
}

/**
 * الإقفال — مفيش رجوع.
 * كل الشغل بيتم في Postgres function واحدة (transaction واحدة): لو
 * اتعمل من هنا بكذا request، أي انقطاع في النص بيسيب شهر نصه مقفول،
 * وده أسوأ من إنه ميتقفلش خالص.
 */
export async function finalizePayroll(
  _prev: FormState,
  fd: FormData,
): Promise<FormState> {
  const { supabase, user, isEditor } = await requireUser();
  if (!isEditor) {
    return { error: VIEWER_BLOCKED };
  }

  const month = Number(fd.get("month"));
  const year = Number(fd.get("year"));
  const confirm = String(fd.get("confirm") ?? "");

  if (!month || !year) return { error: "الشهر غير محدد" };
  if (confirm !== "إقفال") {
    return { error: "اكتب كلمة «إقفال» بالظبط عشان تأكد" };
  }

  const { error } = await supabase.rpc("finalize_payroll_run", {
    p_month: month,
    p_year: year,
    p_by: user.email ?? "",
  });

  if (error) return { error: `ما اتقفلش: ${error.message}` };

  revalidatePath("/payroll");
  revalidatePath("/employees", "layout");
  revalidatePath("/");
  return { ok: "الشهر اتقفل." };
}
