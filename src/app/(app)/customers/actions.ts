"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser, VIEWER_BLOCKED } from "@/lib/supabase/server";
import { parseEGP, MoneyError } from "@/lib/money";

export interface FormState {
  error?: string;
  ok?: string;
}

function readCustomer(fd: FormData) {
  return {
    name: String(fd.get("name") ?? "").trim(),
    phone: String(fd.get("phone") ?? "").trim() || null,
    address: String(fd.get("address") ?? "").trim() || null,
    is_vat: String(fd.get("is_vat") ?? "") === "on",
    tax_number: String(fd.get("tax_number") ?? "").trim() || null,
    notes: String(fd.get("notes") ?? "").trim() || null,
  };
}

export async function createCustomer(
  _prev: FormState,
  fd: FormData,
): Promise<FormState> {
  const { supabase, isEditor } = await requireUser();
  if (!isEditor) return { error: VIEWER_BLOCKED };

  const c = readCustomer(fd);
  if (!c.name) return { error: "اسم العميل مطلوب" };
  if (c.is_vat && !c.tax_number) {
    return { error: "العميل الضريبي لازم يكون ليه رقم تسجيل ضريبي" };
  }

  const { data, error } = await supabase
    .from("customers")
    .insert(c)
    .select("id")
    .single();

  if (error) {
    if (error.code === "23505") return { error: "في عميل بنفس الاسم بالفعل" };
    return { error: `ماتسجلش: ${error.message}` };
  }

  revalidatePath("/customers");
  redirect(`/customers/${data.id}`);
}

export async function updateCustomer(
  _prev: FormState,
  fd: FormData,
): Promise<FormState> {
  const { supabase, isEditor } = await requireUser();
  if (!isEditor) return { error: VIEWER_BLOCKED };

  const id = String(fd.get("id") ?? "");
  if (!id) return { error: "العميل غير محدد" };

  const c = readCustomer(fd);
  if (!c.name) return { error: "اسم العميل مطلوب" };
  if (c.is_vat && !c.tax_number) {
    return { error: "العميل الضريبي لازم يكون ليه رقم تسجيل ضريبي" };
  }

  const { error } = await supabase.from("customers").update(c).eq("id", id);
  if (error) {
    if (error.code === "23505") return { error: "في عميل بنفس الاسم بالفعل" };
    return { error: `ماتعدلش: ${error.message}` };
  }

  revalidatePath(`/customers/${id}`);
  revalidatePath("/customers");
  return { ok: "البيانات اتحفظت." };
}

/** التحصيل — بينقّص اللي على العميل */
export async function recordPayment(
  _prev: FormState,
  fd: FormData,
): Promise<FormState> {
  const { supabase, user, isEditor } = await requireUser();
  if (!isEditor) return { error: VIEWER_BLOCKED };

  const customerId = String(fd.get("customer_id") ?? "");
  const dateStr = String(fd.get("entry_date") ?? "");
  const description = String(fd.get("description") ?? "").trim() || "تحصيل";
  if (!customerId) return { error: "العميل غير محدد" };
  if (!dateStr) return { error: "التاريخ مطلوب" };

  let amount: bigint;
  try {
    amount = parseEGP(String(fd.get("amount") ?? ""));
  } catch (e) {
    return { error: e instanceof MoneyError ? e.message : "مبلغ غير صالح" };
  }
  if (amount <= 0n) return { error: "المبلغ لازم يكون أكبر من صفر" };

  const { error } = await supabase.from("customer_ledger").insert({
    customer_id: customerId,
    entry_type: "payment",
    amount: Number(-amount), // التحصيل بينقّص
    entry_date: dateStr,
    description,
    recorded_by: user.email ?? "",
  });

  if (error) return { error: `ماتسجلش: ${error.message}` };

  revalidatePath(`/customers/${customerId}`);
  revalidatePath("/customers");
  return { ok: "التحصيل اتسجل." };
}

/** الإلغاء بدل المسح — الحركة بتفضل ظاهرة مشطوبة في الكشف */
export async function voidCustomerEntry(
  _prev: FormState,
  fd: FormData,
): Promise<FormState> {
  const { supabase, user, isEditor } = await requireUser();
  if (!isEditor) return { error: VIEWER_BLOCKED };

  const id = String(fd.get("id") ?? "");
  const customerId = String(fd.get("customer_id") ?? "");
  const reason = String(fd.get("reason") ?? "").trim();
  if (!id) return { error: "الحركة غير محددة" };
  if (!reason) return { error: "اكتب سبب الإلغاء" };

  const { error } = await supabase
    .from("customer_ledger")
    .update({
      is_voided: true,
      voided_reason: reason,
      voided_by: user.email ?? "",
      voided_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("is_voided", false);

  if (error) return { error: `ما اتلغتش: ${error.message}` };

  revalidatePath(`/customers/${customerId}`);
  revalidatePath("/customers");
  return { ok: "الحركة اتلغت." };
}
