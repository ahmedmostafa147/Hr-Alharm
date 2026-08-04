"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { orThrow } from "@/lib/db";
import { requireUser, VIEWER_BLOCKED } from "@/lib/supabase/server";
import { parseEGP, MoneyError } from "@/lib/money";

export interface FormState {
  error?: string;
  ok?: boolean;
}

function text(fd: FormData, key: string): string {
  return String(fd.get(key) ?? "").trim();
}

function optional(fd: FormData, key: string): string | null {
  const v = text(fd, key);
  return v === "" ? null : v;
}

export async function createEmployee(
  _prev: FormState,
  fd: FormData,
): Promise<FormState> {
  const { supabase, isEditor } = await requireUser();
  if (!isEditor) {
    return { error: VIEWER_BLOCKED };
  }

  const name = text(fd, "name");
  const startDate = text(fd, "start_date");
  if (!name) return { error: "الاسم مطلوب" };
  if (!startDate) return { error: "تاريخ بداية العمل مطلوب" };

  const { data, error } = await supabase
    .from("employees")
    .insert({
      name,
      start_date: startDate,
      phone: optional(fd, "phone"),
      national_id: optional(fd, "national_id"),
      job_title: optional(fd, "job_title"),
    })
    .select("id")
    .single();

  if (error || !data) return { error: `ماتسجلش: ${error?.message ?? ""}` };

  revalidatePath("/employees");
  redirect(`/employees/${data.id}?new=1`);
}

export async function updateEmployee(
  _prev: FormState,
  fd: FormData,
): Promise<FormState> {
  const { supabase, isEditor } = await requireUser();
  if (!isEditor) {
    return { error: VIEWER_BLOCKED };
  }
  const id = text(fd, "id");
  const name = text(fd, "name");
  if (!id) return { error: "الموظف غير محدد" };
  if (!name) return { error: "الاسم مطلوب" };

  const { error } = await supabase
    .from("employees")
    .update({
      name,
      start_date: text(fd, "start_date"),
      phone: optional(fd, "phone"),
      national_id: optional(fd, "national_id"),
      job_title: optional(fd, "job_title"),
    })
    .eq("id", id);

  if (error) return { error: `ماتحفظش: ${error.message}` };

  revalidatePath(`/employees/${id}`);
  revalidatePath("/employees");
  return { ok: true };
}

/**
 * حفظ مكوّنات المرتب. الحقول بتيجي باسم `amount_<componentTypeId>`.
 * الحقل الفاضي معناه إن المكوّن ده مش منطبق على العامل ده فبيتشال.
 */
export async function saveComponents(
  _prev: FormState,
  fd: FormData,
): Promise<FormState> {
  const { supabase, isEditor } = await requireUser();
  if (!isEditor) {
    return { error: VIEWER_BLOCKED };
  }
  const employeeId = text(fd, "employee_id");
  if (!employeeId) return { error: "الموظف غير محدد" };

  const toUpsert: {
    employee_id: string;
    component_type_id: string;
    amount: number;
  }[] = [];
  const toRemove: string[] = [];

  for (const [key, raw] of fd.entries()) {
    if (!key.startsWith("amount_")) continue;
    const typeId = key.slice("amount_".length);
    const value = String(raw).trim();

    if (value === "") {
      toRemove.push(typeId);
      continue;
    }

    let amount: bigint;
    try {
      amount = parseEGP(value);
    } catch (e) {
      const msg = e instanceof MoneyError ? e.message : "مبلغ غير صالح";
      return { error: msg };
    }
    if (amount < 0n) return { error: "مكوّن المرتب ماينفعش يكون بالسالب" };

    toUpsert.push({
      employee_id: employeeId,
      component_type_id: typeId,
      amount: Number(amount),
    });
  }

  if (toRemove.length) {
    const { error } = await supabase
      .from("employee_salary_components")
      .delete()
      .eq("employee_id", employeeId)
      .in("component_type_id", toRemove);
    if (error) return { error: `ماتحفظش: ${error.message}` };
  }

  if (toUpsert.length) {
    const { error } = await supabase
      .from("employee_salary_components")
      .upsert(toUpsert, { onConflict: "employee_id,component_type_id" });
    if (error) return { error: `ماتحفظش: ${error.message}` };
  }

  revalidatePath(`/employees/${employeeId}`);
  revalidatePath("/employees");
  return { ok: true };
}

export async function setEmployeeActive(fd: FormData) {
  const { supabase, isEditor } = await requireUser();
  if (!isEditor) throw new Error(VIEWER_BLOCKED);

  const id = String(fd.get("id") ?? "");
  const active = String(fd.get("active") ?? "") === "true";
  if (!id) return;

  // بيترمي لو وقع بدل ما يبلع الخطأ. الأكشن ده مالوش شاشة ترجعله
  // رسالة، فالسكوت معناه إن الواحد يدوس ومايحصلش حاجة ومايعرفش ليه.
  orThrow(
    await supabase.from("employees").update({ is_active: active }).eq("id", id),
    active ? "تفعيل الموظف" : "تعطيل الموظف",
  );

  revalidatePath(`/employees/${id}`);
  revalidatePath("/employees");
}
