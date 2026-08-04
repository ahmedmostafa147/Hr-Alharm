"use server";

import { revalidatePath } from "next/cache";
import { orThrow } from "@/lib/db";
import { requireUser, VIEWER_BLOCKED } from "@/lib/supabase/server";
import { parseEGP, MoneyError } from "@/lib/money";
import {
  signedAmount,
  checkAdvanceCap,
  referenceSalary,
  type EntryType,
} from "@/lib/ledger";
import { loadAllComponents, loadBalances } from "@/lib/employees";
import { loadSettings, settingBig } from "@/lib/settings";

export interface FormState {
  error?: string;
  ok?: string;
  /**
   * السلفة عدّت السقف. الشاشة بتعرض الأرقام والمستخدم يوافق ويبعت
   * تاني — والموافقة ساعتها بتتسجل على الحركة نفسها.
   */
  capWarning?: {
    requested: string;
    cappedPortion: string;
    cap: string;
    fromOwnBalance: string;
    capPercent: string;
  };
}

/** الأنواع اللي المستخدم يقدر يسجّلها بإيده. الباقي بيتقيّد من تشغيل المرتب. */
const MANUAL_TYPES = new Set<EntryType>([
  "cash_out",
  "other_deduction",
  "bonus",
]);

export async function recordEntry(
  _prev: FormState,
  fd: FormData,
): Promise<FormState> {
  const { supabase, user, isEditor } = await requireUser();
  if (!isEditor) {
    return { error: VIEWER_BLOCKED };
  }

  const employeeId = String(fd.get("employee_id") ?? "");
  const type = String(fd.get("entry_type") ?? "") as EntryType;
  const entryDate = String(fd.get("entry_date") ?? "");
  const description = String(fd.get("description") ?? "").trim() || null;

  if (!employeeId) return { error: "اختار الموظف" };
  if (!MANUAL_TYPES.has(type)) return { error: "نوع الحركة غير صالح" };
  if (!entryDate) return { error: "التاريخ مطلوب" };

  let magnitude: bigint;
  try {
    magnitude = parseEGP(String(fd.get("amount") ?? ""));
  } catch (e) {
    return { error: e instanceof MoneyError ? e.message : "مبلغ غير صالح" };
  }
  if (magnitude <= 0n) return { error: "المبلغ لازم يكون أكبر من صفر" };

  // المستخدم بيدخل مبلغ موجب دايمًا — النظام هو اللي بيحط الإشارة
  const amount = signedAmount(type, magnitude);

  /*
   * السقف بيتحسب هنا من الأول، مش بياخد كلام المتصفح.
   *
   * الشاشة بتحسبه كمان عشان التحذير يبان وانت بتكتب، بس اللي بيتسجل
   * لازم يكون محسوب من الرصيد والمرتب اللي في الداتابيز دلوقتي —
   * الأرقام في المتصفح ممكن تكون بقالها ساعة والرصيد اتغيّر بعدها.
   *
   * والتحذير تحذيري مش مانع: بيوقف أول مرة، والمستخدم يوافق ويكمّل،
   * والموافقة بتتسجل بأرقامها على الحركة.
   */
  let capOverride: Record<string, number> | null = null;

  if (type === "cash_out") {
    const settings = await loadSettings(supabase);
    const [components, balances] = await Promise.all([
      loadAllComponents(supabase),
      loadBalances(supabase),
    ]);

    const check = checkAdvanceCap({
      requested: magnitude,
      currentBalance: balances.get(employeeId) ?? 0n,
      referenceSalary: referenceSalary(
        components.get(employeeId) ?? [],
        settingBig(settings, "standard_working_days"),
      ),
      capPercent: settingBig(settings, "advance_cap_percent"),
    });

    if (check.exceedsCap) {
      if (String(fd.get("confirm_cap")) !== "yes") {
        return {
          capWarning: {
            requested: check.requested.toString(),
            cappedPortion: check.cappedPortion.toString(),
            cap: check.cap.toString(),
            fromOwnBalance: check.fromOwnBalance.toString(),
            capPercent: settingBig(settings, "advance_cap_percent").toString(),
          },
        };
      }

      capOverride = {
        requested: Number(check.requested),
        capped_portion: Number(check.cappedPortion),
        cap: Number(check.cap),
        from_own_balance: Number(check.fromOwnBalance),
        cap_percent: Number(settingBig(settings, "advance_cap_percent")),
      };
    }
  }

  const { error } = await supabase.from("ledger_entries").insert({
    employee_id: employeeId,
    entry_type: type,
    amount: Number(amount),
    entry_date: entryDate,
    description,
    cap_override: capOverride,
    recorded_by: user.email ?? "",
  });

  if (error) return { error: `ماتسجلش: ${error.message}` };

  revalidatePath("/transactions");
  revalidatePath(`/employees/${employeeId}`);
  revalidatePath("/");
  return {
    ok: capOverride
      ? "الحركة اتسجلت — واتسجل معاها إنها عدّت السقف ومين وافق."
      : "الحركة اتسجلت.",
  };
}

export async function voidEntry(
  _prev: FormState,
  fd: FormData,
): Promise<FormState> {
  const { supabase, user, isEditor } = await requireUser();
  if (!isEditor) {
    return { error: VIEWER_BLOCKED };
  }

  const id = String(fd.get("id") ?? "");
  const reason = String(fd.get("reason") ?? "").trim();

  if (!id) return { error: "الحركة غير محددة" };
  if (!reason) return { error: "لازم تكتب سبب الإلغاء" };

  const { error } = await supabase
    .from("ledger_entries")
    .update({
      is_voided: true,
      voided_reason: reason,
      voided_by: user.email ?? "",
      voided_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("is_voided", false);

  if (error) return { error: `ماتلغتش: ${error.message}` };

  revalidatePath("/transactions");
  revalidatePath("/employees", "layout");
  revalidatePath("/");
  return { ok: "الحركة اتلغت." };
}

export async function createRepaymentPlan(
  _prev: FormState,
  fd: FormData,
): Promise<FormState> {
  const { supabase, user, isEditor } = await requireUser();
  if (!isEditor) {
    return { error: VIEWER_BLOCKED };
  }

  const employeeId = String(fd.get("employee_id") ?? "");
  const months = Number(fd.get("months") ?? 0);
  const startMonth = String(fd.get("start_month") ?? "");

  if (!employeeId) return { error: "اختار الموظف" };
  if (![1, 2, 3].includes(months)) return { error: "التقسيط من شهر لـ3 شهور" };
  if (!startMonth) return { error: "شهر البداية مطلوب" };

  let total: bigint;
  try {
    total = parseEGP(String(fd.get("total_amount") ?? ""));
  } catch (e) {
    return { error: e instanceof MoneyError ? e.message : "مبلغ غير صالح" };
  }
  if (total <= 0n) return { error: "المبلغ لازم يكون أكبر من صفر" };

  // القسط الأخير بياخد الباقي عشان مجموع الأقساط يساوي الإجمالي بالظبط
  const monthly = total / BigInt(months);

  const { error } = await supabase.from("repayment_plans").insert({
    employee_id: employeeId,
    total_amount: Number(total),
    months,
    monthly_amount: Number(monthly),
    start_month: `${startMonth}-01`,
    created_by: user.email ?? "",
  });

  if (error) return { error: `ماتسجلش: ${error.message}` };

  revalidatePath("/transactions");
  revalidatePath(`/employees/${employeeId}`);
  return { ok: "خطة التقسيط اتسجلت." };
}

export async function cancelRepaymentPlan(fd: FormData) {
  const { supabase, isEditor } = await requireUser();
  if (!isEditor) throw new Error(VIEWER_BLOCKED);

  const id = String(fd.get("id") ?? "");
  if (!id) return;

  // بيترمي لو وقع — السكوت هنا معناه إن الخطة تفضل شغالة والواحد
  // فاكر إنه لغاها
  orThrow(
    await supabase
      .from("repayment_plans")
      .update({ status: "cancelled" })
      .eq("id", id),
    "إلغاء خطة التقسيط",
  );

  revalidatePath("/transactions");
}
