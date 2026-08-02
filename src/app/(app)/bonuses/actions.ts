"use server";

import { revalidatePath } from "next/cache";
import { requireUser, VIEWER_BLOCKED } from "@/lib/supabase/server";
import { parseEGP, MoneyError } from "@/lib/money";

export interface FormState {
  error?: string;
  ok?: string;
}

/**
 * دفعة مكافآت لمجموعة موظفين.
 * الحقول: `include_<employeeId>` و `amount_<employeeId>`.
 */
export async function createBonusBatch(
  _prev: FormState,
  fd: FormData,
): Promise<FormState> {
  const { supabase, user, isEditor } = await requireUser();
  if (!isEditor) {
    return { error: VIEWER_BLOCKED };
  }

  const description = String(fd.get("description") ?? "").trim();
  const entryDate = String(fd.get("entry_date") ?? "");
  if (!description) return { error: "اكتب سبب المكافأة (بيظهر في كشف الحساب)" };
  if (!entryDate) return { error: "التاريخ مطلوب" };

  const items: { employee_id: string; amount: number }[] = [];

  for (const [key] of fd.entries()) {
    if (!key.startsWith("include_")) continue;
    const id = key.slice("include_".length);
    const raw = String(fd.get(`amount_${id}`) ?? "").trim();
    if (raw === "") return { error: "فيه موظف متحدد من غير مبلغ" };

    let amount: bigint;
    try {
      amount = parseEGP(raw);
    } catch (e) {
      return { error: e instanceof MoneyError ? e.message : "مبلغ غير صالح" };
    }
    if (amount <= 0n) return { error: "كل المبالغ لازم تكون أكبر من صفر" };

    items.push({ employee_id: id, amount: Number(amount) });
  }

  if (items.length === 0) return { error: "اختار موظف واحد على الأقل" };

  const { error } = await supabase.rpc("create_bonus_batch", {
    p_description: description,
    p_entry_date: entryDate,
    p_recorded_by: user.email ?? "",
    p_items: items,
  });

  if (error) return { error: `ماتسجلتش: ${error.message}` };

  revalidatePath("/bonuses");
  revalidatePath("/transactions");
  revalidatePath("/employees", "layout");
  revalidatePath("/");
  return { ok: `اتسجلت مكافأة لـ${items.length} موظف.` };
}

export async function voidBonusBatch(
  _prev: FormState,
  fd: FormData,
): Promise<FormState> {
  const { supabase, user, isEditor } = await requireUser();
  if (!isEditor) {
    return { error: VIEWER_BLOCKED };
  }

  const batchId = String(fd.get("batch_id") ?? "");
  const reason = String(fd.get("reason") ?? "").trim();
  if (!batchId) return { error: "الدفعة غير محددة" };
  if (!reason) return { error: "لازم تكتب سبب الإلغاء" };

  const { data, error } = await supabase.rpc("void_bonus_batch", {
    p_batch: batchId,
    p_reason: reason,
    p_by: user.email ?? "",
  });

  if (error) return { error: `ماتلغتش: ${error.message}` };

  revalidatePath("/bonuses");
  revalidatePath("/transactions");
  revalidatePath("/employees", "layout");
  revalidatePath("/");
  return { ok: `اتلغت الدفعة و${data ?? 0} حركة معاها.` };
}
