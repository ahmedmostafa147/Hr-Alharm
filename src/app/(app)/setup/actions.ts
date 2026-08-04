"use server";

import { revalidatePath } from "next/cache";
import { requireUser, VIEWER_BLOCKED } from "@/lib/supabase/server";
import { parseEGP, MoneyError } from "@/lib/money";

export interface FormState {
  error?: string;
  ok?: string;
}

/**
 * الأرصدة الافتتاحية.
 *
 * أخطر خطوة في المشروع كله: لو دخلت غلط، النظام غلط من أول يوم
 * ومحدش هيكتشف غير بعد شهور. عشان كده الحفظ بيرفض أي موظف ليه رصيد
 * افتتاحي مسجل قبل كده بدل ما يزوّد عليه.
 */
export async function saveOpeningBalances(
  _prev: FormState,
  fd: FormData,
): Promise<FormState> {
  const { supabase, user, isEditor } = await requireUser();
  if (!isEditor) {
    return { error: VIEWER_BLOCKED };
  }

  const entryDate = String(fd.get("entry_date") ?? "");
  if (!entryDate) return { error: "تاريخ الأرصدة الافتتاحية مطلوب" };

  const rows: {
    employee_id: string;
    entry_type: "opening_balance";
    amount: number;
    entry_date: string;
    description: string;
    recorded_by: string;
  }[] = [];

  const ids = new Set<string>();
  for (const [key] of fd.entries()) {
    const m = /^held_(.+)$/.exec(key);
    if (m) ids.add(m[1]);
  }

  for (const id of ids) {
    const heldRaw = String(fd.get(`held_${id}`) ?? "").trim();
    const owedRaw = String(fd.get(`owed_${id}`) ?? "").trim();
    if (heldRaw === "" && owedRaw === "") continue;

    let held = 0n;
    let owed = 0n;
    try {
      if (heldRaw !== "") held = parseEGP(heldRaw);
      if (owedRaw !== "") owed = parseEGP(owedRaw);
    } catch (e) {
      return { error: e instanceof MoneyError ? e.message : "مبلغ غير صالح" };
    }
    if (held < 0n || owed < 0n) {
      return { error: "اكتب مبالغ موجبة — العمود هو اللي بيحدد الاتجاه" };
    }

    const net = held - owed;
    if (net === 0n) continue;

    rows.push({
      employee_id: id,
      entry_type: "opening_balance",
      amount: Number(net),
      entry_date: entryDate,
      description: "رصيد افتتاحي عند بداية استخدام النظام",
      recorded_by: user.email ?? "",
    });
  }

  if (rows.length === 0) {
    return { error: "مفيش أي رصيد متسجل" };
  }

  // رفض التسجيل المزدوج
  const { data: already, error: alreadyError } = await supabase
    .from("ledger_entries")
    .select("employee_id")
    .eq("entry_type", "opening_balance")
    .eq("is_voided", false)
    .in(
      "employee_id",
      rows.map((r) => r.employee_id),
    );

  // لو الفحص ده وقع وكمّلنا، الأرصدة الافتتاحية بتتسجل تاني وأرصدة
  // العمال بتتضاعف — وهي الأرقام اللي كل واحد وقّع عليها على ورق.
  // ما ينفعش نكمّل من غير ما نتأكد.
  if (alreadyError) {
    return {
      error: `ماقدرش يتأكد إن مفيش أرصدة افتتاحية مسجلة قبل كده (${alreadyError.message}). ماتسجلش حاجة — جرّب تاني.`,
    };
  }

  if ((already ?? []).length > 0) {
    return {
      error: `فيه ${already!.length} موظف ليهم رصيد افتتاحي مسجل بالفعل. لو عايز تعدّله، الغي الحركة القديمة من كشف الحساب الأول.`,
    };
  }

  const { error } = await supabase.from("ledger_entries").insert(rows);
  if (error) return { error: `ماتسجلش: ${error.message}` };

  // العلامة دي بتوقّف تنبيه «الأرصدة لسه ما اتدخلتش» على الرئيسية.
  // الأرصدة نفسها اتسجلت خلاص فوق، فلو العلامة وقعت مانرجّعش العملية
  // — بس لازم نقول، وإلا التنبيه هيفضل ظاهر والواحد يفتكر إن الحفظ
  // ما اشتغلش ويدخّل الأرقام تاني.
  const { error: flagErr } = await supabase.from("settings").upsert(
    {
      key: "opening_balances_done",
      value: "true",
      updated_by: user.email ?? "",
    },
    { onConflict: "key" },
  );

  revalidatePath("/setup");
  revalidatePath("/employees", "layout");
  revalidatePath("/");
  return {
    ok: flagErr
      ? `اتسجل رصيد افتتاحي لـ${rows.length} موظف — بس تنبيه «الأرصدة لسه ما اتدخلتش» ممكن يفضل ظاهر على الرئيسية (${flagErr.message}). الأرصدة اتسجلت فعلاً، ماتدخّلهاش تاني.`
      : `اتسجل رصيد افتتاحي لـ${rows.length} موظف.`,
  };
}
