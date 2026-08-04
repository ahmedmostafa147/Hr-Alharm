"use server";

import { revalidatePath } from "next/cache";
import { orThrow } from "@/lib/db";
import { requireUser, VIEWER_BLOCKED } from "@/lib/supabase/server";
import { SETTING_DEFAULTS } from "@/lib/settings";

export interface FormState {
  error?: string;
  ok?: boolean;
}

const NUMERIC_SETTINGS = new Set([
  "day_divisor",
  "standard_shift_hours",
  "standard_working_days",
  "absence_excused_days",
  "absence_unexcused_days",
  "advance_cap_percent",
  "overtime_fixed_rate",
  "max_waste_percent",
  "delivery_tolerance_percent",
  "monthly_overhead",
]);

// نسب مالهاش معنى فوق ١٠٠: هالك أكتر من المصروف كله، أو تفاوت تسليم
// بيخلي أي رقم مقبول
const PERCENT_SETTINGS = new Set([
  "max_waste_percent",
  "delivery_tolerance_percent",
]);

export async function updateSettings(
  _prev: FormState,
  fd: FormData,
): Promise<FormState> {
  const { supabase, user, isEditor } = await requireUser();
  if (!isEditor) {
    return { error: VIEWER_BLOCKED };
  }

  const rows: { key: string; value: string; updated_by: string }[] = [];

  for (const key of Object.keys(SETTING_DEFAULTS)) {
    if (!fd.has(key)) continue;
    const value = String(fd.get(key) ?? "").trim();

    if (NUMERIC_SETTINGS.has(key)) {
      const n = Number(value);
      if (!Number.isFinite(n) || n < 0) {
        return { error: `قيمة غير صالحة في «${key}»` };
      }
      if (key === "day_divisor" && n === 0) {
        return { error: "المقسوم عليه ماينفعش يكون صفر" };
      }
      if (key === "standard_shift_hours" && n === 0) {
        return { error: "ساعات الوردية ماينفعش تكون صفر" };
      }
      if (PERCENT_SETTINGS.has(key) && n > 100) {
        return { error: "النسبة ماينفعش تعدّي ١٠٠٪" };
      }
    }

    rows.push({ key, value, updated_by: user.email ?? "" });
  }

  // أيام الراحة بتيجي كـ checkboxes متعددة
  if (fd.has("rest_days_present")) {
    const days = fd
      .getAll("weekly_rest_days")
      .map((d) => String(d))
      .filter((d) => /^[0-6]$/.test(d));
    rows.push({
      key: "weekly_rest_days",
      value: days.join(","),
      updated_by: user.email ?? "",
    });
  }

  if (rows.length === 0) return { ok: true };

  const { error } = await supabase
    .from("settings")
    .upsert(rows, { onConflict: "key" });

  if (error) return { error: `ماتحفظش: ${error.message}` };

  revalidatePath("/settings");
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function saveComponentType(
  _prev: FormState,
  fd: FormData,
): Promise<FormState> {
  const { supabase, isEditor } = await requireUser();
  if (!isEditor) {
    return { error: VIEWER_BLOCKED };
  }

  const id = String(fd.get("id") ?? "").trim();
  const name = String(fd.get("name") ?? "").trim();
  const accrualRaw = String(fd.get("accrual") ?? "");
  const isBasic = fd.get("is_basic") === "on";
  const countsTowardCap = fd.get("counts_toward_advance_cap") === "on";
  const sortOrder = Number(fd.get("sort_order") ?? 0);

  if (!name) return { error: "اسم المكوّن مطلوب" };
  if (accrualRaw !== "monthly" && accrualRaw !== "per_attended_day") {
    return { error: "قاعدة الاستحقاق غير صالحة" };
  }
  const accrual: "monthly" | "per_attended_day" = accrualRaw;

  // الأساسي واحد بالظبط — فيه unique index بيفرض ده، فبنشيل القديم الأول.
  //
  // لو الخطوة دي وقعت وكمّلنا، الحفظ اللي بعدها هيصطدم بنفس الـindex
  // ويرجّع 23505 — واللي هيتعرض ساعتها «فيه مكوّن بنفس الاسم» وهو مش
  // السبب أصلاً. والأسوأ إن المصنع يفضل من غير مكوّن أساسي، وقيمة
  // اليوم بتتحسب منه فالمرتبات كلها تطلع غلط.
  if (isBasic) {
    let q = supabase
      .from("salary_component_types")
      .update({ is_basic: false })
      .eq("is_basic", true);
    if (id) q = q.neq("id", id);

    const { error: clearErr } = await q;
    if (clearErr) {
      return {
        error: `ماقدرش يشيل علامة «الأساسي» من المكوّن القديم (${clearErr.message}). ماتغيّرش حاجة — جرّب تاني.`,
      };
    }
  }

  const payload = {
    name,
    accrual,
    is_basic: isBasic,
    counts_toward_advance_cap: countsTowardCap,
    sort_order: Number.isFinite(sortOrder) ? sortOrder : 0,
  };

  const { error } = id
    ? await supabase.from("salary_component_types").update(payload).eq("id", id)
    : await supabase.from("salary_component_types").insert(payload);

  if (error) {
    if (error.code === "23505") return { error: "فيه مكوّن بنفس الاسم بالفعل" };
    return { error: `ماتحفظش: ${error.message}` };
  }

  revalidatePath("/settings/components");
  revalidatePath("/employees");
  return { ok: true };
}

export async function toggleComponentType(fd: FormData) {
  const { supabase, isEditor } = await requireUser();
  if (!isEditor) throw new Error(VIEWER_BLOCKED);

  const id = String(fd.get("id") ?? "");
  const active = String(fd.get("active") ?? "") === "true";
  if (!id) return;

  // بيترمي لو وقع — المكوّن ده داخل في حساب المرتب، فلو التعطيل
  // فشل في صمت المرتب الجاي هيتحسب بمكوّن المفروض اتشال
  orThrow(
    await supabase
      .from("salary_component_types")
      .update({ is_active: active })
      .eq("id", id),
    active ? "تفعيل المكوّن" : "تعطيل المكوّن",
  );

  revalidatePath("/settings/components");
  revalidatePath("/employees");
}
