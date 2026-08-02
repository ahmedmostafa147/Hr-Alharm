"use server";

import { revalidatePath } from "next/cache";
import { requireUser, VIEWER_BLOCKED } from "@/lib/supabase/server";
import { parseEGP, MoneyError } from "@/lib/money";
import type { Json } from "@/lib/supabase/database.types";

export interface FormState {
  error?: string;
  ok?: string;
}

export interface ManualItem {
  label: string;
  amount: number;
}

/** بيحفظ/بيحدّث مسوّدة التصفية — لسه مفيش أي حاجة اتقيدت في الحساب */
export async function saveSettlementDraft(
  _prev: FormState,
  fd: FormData,
): Promise<FormState> {
  const { supabase, user, isEditor } = await requireUser();
  if (!isEditor) {
    return { error: VIEWER_BLOCKED };
  }

  const employeeId = String(fd.get("employee_id") ?? "");
  const lastDay = String(fd.get("last_working_day") ?? "");
  const reason = String(fd.get("reason") ?? "").trim() || null;
  if (!employeeId) return { error: "الموظف غير محدد" };
  if (!lastDay) return { error: "آخر يوم عمل مطلوب" };

  // البنود اليدوية: label_N + amount_N + sign_N
  const items: ManualItem[] = [];
  const indices = new Set<string>();
  for (const [key] of fd.entries()) {
    const m = /^item_label_(\d+)$/.exec(key);
    if (m) indices.add(m[1]);
  }

  for (const i of [...indices].sort()) {
    const label = String(fd.get(`item_label_${i}`) ?? "").trim();
    const raw = String(fd.get(`item_amount_${i}`) ?? "").trim();
    const sign = String(fd.get(`item_sign_${i}`) ?? "+");
    if (!label && !raw) continue;
    if (!label) return { error: "فيه بند من غير وصف" };
    if (!raw) return { error: `البند «${label}» من غير مبلغ` };

    let amount: bigint;
    try {
      amount = parseEGP(raw);
    } catch (e) {
      return { error: e instanceof MoneyError ? e.message : "مبلغ غير صالح" };
    }
    if (amount <= 0n)
      return { error: `مبلغ البند «${label}» لازم يكون أكبر من صفر` };

    items.push({
      label,
      amount: Number(sign === "-" ? -amount : amount),
    });
  }

  // المرتب بيتحسب في الداتابيز بنفس منطق المكوّنات
  const { data: computed, error: computeError } = await supabase.rpc(
    "compute_settlement_salary",
    { p_employee: employeeId, p_last_day: lastDay },
  );
  if (computeError) return { error: `ماقدرش يحسب: ${computeError.message}` };

  // الرصيد ده بيتحفظ في balance_before وبيتبني عليه صافي المخالصة.
  // لو الاستعلام وقع وكمّلنا بصفر، العامل بياخد مخالصة غلط.
  const { data: balanceRow, error: balanceError } = await supabase
    .from("employee_balances")
    .select("balance")
    .eq("id", employeeId)
    .maybeSingle();

  if (balanceError) {
    return { error: `ماقدرش يقرا رصيد العامل: ${balanceError.message}` };
  }

  const { data: existing, error: existingError } = await supabase
    .from("settlements")
    .select("id")
    .eq("employee_id", employeeId)
    .eq("status", "draft")
    .maybeSingle();

  // لو ده وقع، هنعمل insert بدل update ونطلّع مسوّدتين لنفس العامل
  if (existingError) {
    return { error: `ماقدرش يقرا المسوّدة الحالية: ${existingError.message}` };
  }

  const payload = {
    employee_id: employeeId,
    last_working_day: lastDay,
    reason,
    computed_salary: Number(computed ?? 0),
    balance_before: Number(balanceRow?.balance ?? 0),
    manual_items: items as unknown as Json,
    created_by: user.email ?? "",
  };

  const { error } = existing
    ? await supabase.from("settlements").update(payload).eq("id", existing.id)
    : await supabase.from("settlements").insert(payload);

  if (error) return { error: `ماتحفظش: ${error.message}` };

  revalidatePath(`/employees/${employeeId}/settlement`);
  return { ok: "المسوّدة اتحفظت." };
}

/** الإقفال — بيقيّد كل الحركات ويصفّر الحساب. مفيش رجوع. */
export async function finalizeSettlement(
  _prev: FormState,
  fd: FormData,
): Promise<FormState> {
  const { supabase, user, isEditor } = await requireUser();
  if (!isEditor) {
    return { error: VIEWER_BLOCKED };
  }

  const settlementId = String(fd.get("settlement_id") ?? "");
  const employeeId = String(fd.get("employee_id") ?? "");
  const confirm = String(fd.get("confirm") ?? "");

  if (!settlementId) return { error: "احفظ المسوّدة الأول" };
  if (confirm !== "تصفية") {
    return { error: "اكتب كلمة «تصفية» بالظبط عشان تأكد" };
  }

  const { error } = await supabase.rpc("finalize_settlement", {
    p_settlement: settlementId,
    p_by: user.email ?? "",
  });

  if (error) return { error: `ما اتقفلتش: ${error.message}` };

  revalidatePath(`/employees/${employeeId}`, "layout");
  revalidatePath("/employees");
  revalidatePath("/");
  return { ok: "التصفية اتقفلت والحساب قفل على صفر." };
}
