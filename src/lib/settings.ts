import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./supabase/database.types";
import { orThrow } from "./db";

export type Settings = Record<string, string>;

export const SETTING_DEFAULTS: Settings = {
  factory_name: "المصنع",
  // بيانات الشركة اللي بتظهر في ترويسة الورق المطبوع. سايبينها فاضية
  // بدل ما نحط قيم مخترعة — اللي مايتملاش مابيظهرش على الورق أصلاً.
  company_address: "",
  company_phone: "",
  company_cr: "",
  company_tax: "",
  day_divisor: "30",
  standard_shift_hours: "8",
  standard_working_days: "26",
  absence_excused_days: "1",
  absence_unexcused_days: "2",
  advance_cap_percent: "50",
  weekly_rest_days: "5",
  overtime_mode: "auto",
  overtime_fixed_rate: "0",
  opening_balances_done: "false",
  // حدود التشغيل. الاتنين دول تحذيري مش مانع — بيختلفوا حسب المكن
  // والخامة والاتفاق مع العميل، فلازم محمد يقدر يغيّرهم من البرنامج.
  max_waste_percent: "7",
  delivery_tolerance_percent: "10",
  // مصاريف الشهر اللي مش خامات: مرتبات + كهربا + إيجار وخلافه.
  // بالقرش زي كل الفلوس. صفر = مش متحطّة، والبرنامج ساعتها مابيحسبش
  // نصيب الكيلو أصلاً بدل ما يطلّع رقم من عدم.
  monthly_overhead: "0",
};

export const SETTING_LABELS: Record<string, string> = {
  factory_name: "اسم الشركة",
  company_address: "العنوان",
  company_phone: "التليفون",
  company_cr: "السجل التجاري",
  company_tax: "البطاقة الضريبية",
  day_divisor: "المرتب مقسوم على (لحساب قيمة اليوم)",
  standard_shift_hours: "ساعات الوردية الكاملة",
  standard_working_days: "أيام العمل القياسية في الشهر",
  absence_excused_days: "خصم الغياب بإذن (بالأيام)",
  absence_unexcused_days: "خصم الغياب بدون إذن (بالأيام)",
  advance_cap_percent: "سقف السلفة (% من إجمالي المرتب)",
  weekly_rest_days: "أيام الراحة الأسبوعية",
  overtime_mode: "طريقة حساب الإضافي",
  overtime_fixed_rate: "سعر ساعة الإضافي الثابت",
  max_waste_percent: "الهالك المسموح (% من المصروف)",
  monthly_overhead: "مصاريف الشهر (غير الخامات)",
  delivery_tolerance_percent: "تفاوت التسليم المتفق عليه (%)",
};

export async function loadSettings(
  supabase: SupabaseClient<Database>,
): Promise<Settings> {
  // لو الاستعلام وقع ورجعنا الافتراضيات، الحساب كله بيتعمل بقيم غير
  // اللي محمد ضابطها — قسمة اليوم وسقف السلفة وخصم الغياب — من غير
  // أي علامة إن حاجة غلط. أوقف أحسن.
  const data = orThrow(
    await supabase.from("settings").select("key, value"),
    "إعدادات النظام",
  );
  const loaded = Object.fromEntries((data ?? []).map((r) => [r.key, r.value]));
  return { ...SETTING_DEFAULTS, ...loaded };
}

export function settingBig(s: Settings, key: string): bigint {
  const raw = s[key] ?? SETTING_DEFAULTS[key] ?? "0";
  try {
    return BigInt(raw);
  } catch {
    return BigInt(SETTING_DEFAULTS[key] ?? "0");
  }
}

export function settingInt(s: Settings, key: string): number {
  return Number(s[key] ?? SETTING_DEFAULTS[key] ?? 0);
}

/** أيام الراحة الأسبوعية كأرقام: 0=الأحد … 6=السبت */
export function restDays(s: Settings): number[] {
  return (s.weekly_rest_days ?? "5")
    .split(",")
    .map((d) => Number(d.trim()))
    .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6);
}

export const DAY_NAMES = [
  "الأحد",
  "الاتنين",
  "التلات",
  "الأربع",
  "الخميس",
  "الجمعة",
  "السبت",
];

export const MONTH_NAMES = [
  "يناير",
  "فبراير",
  "مارس",
  "أبريل",
  "مايو",
  "يونيو",
  "يوليو",
  "أغسطس",
  "سبتمبر",
  "أكتوبر",
  "نوفمبر",
  "ديسمبر",
];
