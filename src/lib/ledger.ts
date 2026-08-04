import {
  maxBig,
  minBig,
  percentOf,
  multiplyByFraction,
  divideRounded,
} from "./money";

export type EntryType =
  | "salary_earned"
  | "overtime"
  | "bonus"
  | "cash_in"
  | "cash_out"
  | "absence_deduction"
  | "other_deduction"
  | "opening_balance";

export type AccrualMethod = "monthly" | "per_attended_day";

export type AttendanceStatus =
  | "present"
  | "absent_excused"
  | "absent_unexcused"
  | "leave"
  | "holiday";

/**
 * إشارة كل نوع حركة. المستخدم عمره ما بيدخل رقم سالب —
 * بيدخل مبلغ موجب وبيختار النوع، والنظام بيحط الإشارة.
 * نفس القاعدة متطبقة كـ CHECK constraint في الداتابيز.
 */
export const ENTRY_SIGN: Record<EntryType, -1 | 0 | 1> = {
  salary_earned: 1,
  overtime: 1,
  bonus: 1,
  cash_in: 1,
  cash_out: -1,
  absence_deduction: -1,
  other_deduction: -1,
  opening_balance: 0, // ± حسب حالة العامل
};

export const ENTRY_LABEL: Record<EntryType, string> = {
  salary_earned: "مرتب مستحق",
  overtime: "إضافي",
  bonus: "مكافأة",
  cash_in: "تحصيل من العامل",
  cash_out: "صرف / سلفة",
  absence_deduction: "خصم غياب",
  other_deduction: "خصم",
  opening_balance: "رصيد افتتاحي",
};

export const STATUS_LABEL: Record<AttendanceStatus, string> = {
  present: "حاضر",
  absent_excused: "غياب بإذن",
  absent_unexcused: "غياب بدون إذن",
  leave: "إجازة",
  holiday: "عطلة",
};

/**
 * بيحوّل مبلغ موجب أدخله المستخدم للإشارة الصحيحة حسب نوع الحركة.
 * `opening_balance` بس هو اللي بيقبل إشارة من المستخدم.
 */
export function signedAmount(type: EntryType, magnitude: bigint): bigint {
  const sign = ENTRY_SIGN[type];
  if (sign === 0) return magnitude;
  const abs = magnitude < 0n ? -magnitude : magnitude;
  return sign === 1 ? abs : -abs;
}

// ---------------------------------------------------------------------------
// مكوّنات المرتب
// ---------------------------------------------------------------------------

export interface SalaryComponent {
  name: string;
  /** المكوّن الشهري بقيمته الشهرية | المكوّن بيوم الحضور بقيمة اليوم */
  amount: bigint;
  accrual: AccrualMethod;
  isBasic: boolean;
  countsTowardAdvanceCap: boolean;
}

/**
 * إجمالي المرتب الشهري — اللي سقف السلفة بيتحسب منه.
 * ده الأساسي + كل البدلات، يعني اللي العامل بياخده فعلاً آخر الشهر.
 * المكوّنات بيوم الحضور بتتحوّل لقيمة شهرية بضربها في أيام العمل القياسية.
 */
export function referenceSalary(
  components: SalaryComponent[],
  standardWorkingDays: bigint,
): bigint {
  return components
    .filter((c) => c.countsTowardAdvanceCap)
    .reduce(
      (sum, c) =>
        sum +
        (c.accrual === "monthly" ? c.amount : c.amount * standardWorkingDays),
      0n,
    );
}

/** الأساسي الشهري — خصم الغياب بيتحسب منه */
export function basicMonthly(
  components: SalaryComponent[],
  standardWorkingDays: bigint,
): bigint {
  const basic = components.find((c) => c.isBasic);
  if (!basic) return 0n;
  return basic.accrual === "monthly"
    ? basic.amount
    : basic.amount * standardWorkingDays;
}

// ---------------------------------------------------------------------------
// سقف السلفة
// ---------------------------------------------------------------------------

export interface AdvanceCapCheck {
  requested: bigint;
  currentBalance: bigint;
  /** الجزء المسحوب من فلوس العامل نفسه — معفى من السقف إطلاقًا */
  fromOwnBalance: bigint;
  /** الجزء اللي بيبقى سلفة حقيقية على المصنع — ده اللي بيخضع للسقف */
  cappedPortion: bigint;
  cap: bigint;
  exceedsCap: boolean;
}

/**
 * قاعدة السقف من الـ spec §3.
 *
 *   المبلغ الخاضع للسقف = max(0, المطلوب − الرصيد الموجب الحالي)
 *
 * الاستثناء الحرج: السحب من رصيد موجب مايخضعش للسقف إطلاقًا —
 * دي فلوس العامل اللي سايبها في المصنع، مش سلفة. لو حد سايب 20,000
 * وطلب 15,000 منهم، ده مش تجاوز لسقف الـ50% وماينفعش يتعرض عليه تحذير.
 *
 * والتحذير **تحذيري مش مانع** — بيعرض الأرقام والمستخدم يكمّل لو عايز.
 */
export function checkAdvanceCap(params: {
  requested: bigint;
  currentBalance: bigint;
  referenceSalary: bigint;
  capPercent: bigint;
}): AdvanceCapCheck {
  const { requested, currentBalance, referenceSalary, capPercent } = params;

  const positiveBalance = maxBig(0n, currentBalance);
  const fromOwnBalance = minBig(requested, positiveBalance);
  const cappedPortion = maxBig(0n, requested - positiveBalance);
  const cap = percentOf(referenceSalary, capPercent);

  return {
    requested,
    currentBalance,
    fromOwnBalance,
    cappedPortion,
    cap,
    exceedsCap: cappedPortion > cap,
  };
}

/**
 * موافقة تجاوز السقف زي ما هي متسجلة على الحركة.
 * كل الأرقام بالقرش وقت التسجيل — snapshot مش بيتحسب تاني.
 */
export interface CapOverride {
  requested: number;
  capped_portion: number;
  cap: number;
  from_own_balance: number;
  cap_percent: number;
}

/**
 * العمود jsonb فممكن يكون فيه أي شكل — صف قديم، أو حاجة اتكتبت
 * بالإيد من الـSQL editor. بنتأكد من الشكل هنا مرة واحدة بدل ما
 * كل شاشة تفترض إنه سليم وتقع لما ما يكونش.
 */
export function parseCapOverride(value: unknown): CapOverride | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  const keys = [
    "requested",
    "capped_portion",
    "cap",
    "from_own_balance",
    "cap_percent",
  ] as const;
  if (!keys.every((k) => typeof v[k] === "number")) return null;
  return {
    requested: v.requested as number,
    capped_portion: v.capped_portion as number,
    cap: v.cap as number,
    from_own_balance: v.from_own_balance as number,
    cap_percent: v.cap_percent as number,
  };
}

// ---------------------------------------------------------------------------
// الحضور بالساعات
// ---------------------------------------------------------------------------

/** الساعات بتتخزن numeric(4,2) — بنمثلها بأجزاء من مية عشان الحساب يفضل صحيح */
export function hoursToCentihours(hours: string | number): bigint {
  const n = typeof hours === "number" ? hours.toFixed(2) : String(hours).trim();
  const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(n || "0");
  if (!m) return 0n;
  return BigInt(m[1]) * 100n + BigInt((m[2] ?? "").padEnd(2, "0"));
}

/**
 * نسبة اليوم المشتغل — بتغطي نص الوردية والـ6 ساعات وأي حاجة تانية.
 * محدودة بـ1 حتى لو اشتغل أكتر: الزيادة بتتسجل إضافي منفصل.
 */
export function dayFractionCentis(
  hoursWorked: string | number,
  standardShiftHours: bigint,
): bigint {
  const worked = hoursToCentihours(hoursWorked);
  const shift = standardShiftHours * 100n;
  if (shift === 0n) return 0n;
  return minBig(worked, shift);
}

/** استحقاق مكوّن بيوم الحضور عن يوم واحد بنسبته */
export function perDayEarning(
  dailyAmount: bigint,
  hoursWorked: string | number,
  standardShiftHours: bigint,
): bigint {
  const worked = dayFractionCentis(hoursWorked, standardShiftHours);
  return multiplyByFraction(dailyAmount, worked, standardShiftHours * 100n);
}

/** قيمة اليوم = الأساسي ÷ المقسوم (افتراضي 30) */
export function dayValue(
  basicMonthlyAmount: bigint,
  dayDivisor: bigint,
): bigint {
  return divideRounded(basicMonthlyAmount, dayDivisor);
}

/** سعر ساعة الإضافي = قيمة اليوم ÷ ساعات الوردية */
export function overtimeHourlyRate(
  basicMonthlyAmount: bigint,
  dayDivisor: bigint,
  standardShiftHours: bigint,
): bigint {
  return divideRounded(
    dayValue(basicMonthlyAmount, dayDivisor),
    standardShiftHours,
  );
}

/** قيمة الإضافي عن عدد ساعات */
export function overtimeAmount(
  hourlyRate: bigint,
  overtimeHours: string | number,
): bigint {
  return multiplyByFraction(hourlyRate, hoursToCentihours(overtimeHours), 100n);
}

/** الرصيد = مجموع الحركات غير الملغية */
export function computeBalance(
  entries: { amount: bigint; isVoided: boolean }[],
): bigint {
  return entries.reduce((s, e) => (e.isVoided ? s : s + e.amount), 0n);
}
