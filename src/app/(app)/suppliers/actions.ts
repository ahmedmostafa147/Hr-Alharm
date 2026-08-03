"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser, VIEWER_BLOCKED } from "@/lib/supabase/server";
import { parseEGP, MoneyError } from "@/lib/money";

export interface FormState {
  error?: string;
  ok?: string;
}

function readSupplier(fd: FormData) {
  return {
    name: String(fd.get("name") ?? "").trim(),
    phone: String(fd.get("phone") ?? "").trim() || null,
    address: String(fd.get("address") ?? "").trim() || null,
    is_vat: String(fd.get("is_vat") ?? "") === "on",
    tax_number: String(fd.get("tax_number") ?? "").trim() || null,
    notes: String(fd.get("notes") ?? "").trim() || null,
  };
}

export async function createSupplier(
  _prev: FormState,
  fd: FormData,
): Promise<FormState> {
  const { supabase, isEditor } = await requireUser();
  if (!isEditor) return { error: VIEWER_BLOCKED };

  const c = readSupplier(fd);
  if (!c.name) return { error: "اسم المورد مطلوب" };
  if (c.is_vat && !c.tax_number) {
    return { error: "المورد الضريبي لازم يكون ليه رقم تسجيل ضريبي" };
  }

  const { data, error } = await supabase
    .from("suppliers")
    .insert(c)
    .select("id")
    .single();

  if (error) {
    if (error.code === "23505") return { error: "في مورد بنفس الاسم بالفعل" };
    return { error: `ماتسجلش: ${error.message}` };
  }

  revalidatePath("/suppliers");
  redirect(`/suppliers/${data.id}`);
}

export async function updateSupplier(
  _prev: FormState,
  fd: FormData,
): Promise<FormState> {
  const { supabase, isEditor } = await requireUser();
  if (!isEditor) return { error: VIEWER_BLOCKED };

  const id = String(fd.get("id") ?? "");
  if (!id) return { error: "المورد غير محدد" };

  const c = readSupplier(fd);
  if (!c.name) return { error: "اسم المورد مطلوب" };
  if (c.is_vat && !c.tax_number) {
    return { error: "المورد الضريبي لازم يكون ليه رقم تسجيل ضريبي" };
  }

  const { error } = await supabase.from("suppliers").update(c).eq("id", id);
  if (error) {
    if (error.code === "23505") return { error: "في مورد بنفس الاسم بالفعل" };
    return { error: `ماتعدلش: ${error.message}` };
  }

  revalidatePath(`/suppliers/${id}`);
  revalidatePath("/suppliers");
  return { ok: "البيانات اتحفظت." };
}

/** الدفع للمورد — بينقّص اللي علينا له */
export async function recordSupplierPayment(
  _prev: FormState,
  fd: FormData,
): Promise<FormState> {
  const { supabase, user, isEditor } = await requireUser();
  if (!isEditor) return { error: VIEWER_BLOCKED };

  const supplierId = String(fd.get("supplier_id") ?? "");
  const dateStr = String(fd.get("entry_date") ?? "");
  const description = String(fd.get("description") ?? "").trim() || "دفعة";
  if (!supplierId) return { error: "المورد غير محدد" };
  if (!dateStr) return { error: "التاريخ مطلوب" };

  let amount: bigint;
  try {
    amount = parseEGP(String(fd.get("amount") ?? ""));
  } catch (e) {
    return { error: e instanceof MoneyError ? e.message : "مبلغ غير صالح" };
  }
  if (amount <= 0n) return { error: "المبلغ لازم يكون أكبر من صفر" };

  const { error } = await supabase.from("supplier_ledger").insert({
    supplier_id: supplierId,
    entry_type: "payment",
    amount: Number(-amount), // الدفع بينقّص
    entry_date: dateStr,
    description,
    recorded_by: user.email ?? "",
  });

  if (error) return { error: `ماتسجلش: ${error.message}` };

  revalidatePath(`/suppliers/${supplierId}`);
  revalidatePath("/suppliers");
  return { ok: "الدفعة اتسجلت." };
}

/** الإلغاء بدل المسح — الحركة بتفضل ظاهرة مشطوبة في الكشف */
export async function voidSupplierEntry(
  _prev: FormState,
  fd: FormData,
): Promise<FormState> {
  const { supabase, user, isEditor } = await requireUser();
  if (!isEditor) return { error: VIEWER_BLOCKED };

  const id = String(fd.get("id") ?? "");
  const supplierId = String(fd.get("supplier_id") ?? "");
  const reason = String(fd.get("reason") ?? "").trim();
  if (!id) return { error: "الحركة غير محددة" };
  if (!reason) return { error: "اكتب سبب الإلغاء" };

  const { error } = await supabase
    .from("supplier_ledger")
    .update({
      is_voided: true,
      voided_reason: reason,
      voided_by: user.email ?? "",
      voided_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("is_voided", false);

  if (error) return { error: `ما اتلغتش: ${error.message}` };

  revalidatePath(`/suppliers/${supplierId}`);
  revalidatePath("/suppliers");
  return { ok: "الحركة اتلغت." };
}
