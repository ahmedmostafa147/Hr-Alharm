/**
 * كل الفلوس في النظام `bigint` بالقرش.
 *
 *   150.50 جنيه  =  15050n
 *
 * ممنوع `number` للفلوس في أي مكان في الكود. الـ BIGINT بالقرش في
 * الداتابيز ملهوش أي قيمة لو الـ JS حوّله لـ float في النص —
 * 0.1 + 0.2 !== 0.3، والقرش اللي بيضيع في الطريق بيبقى خلاف مع عامل.
 */

const PIASTRES_PER_POUND = 100n;

export class MoneyError extends Error {}

/** بيحوّل الأرقام العربية-الهندية (١٢٣) لإنجليزية عشان اللصق ما يفشلش */
function normalizeDigits(s: string): string {
  return s.replace(/[٠-٩۰-۹]/g, (d) => {
    const code = d.charCodeAt(0);
    const base = code >= 0x06f0 ? 0x06f0 : 0x0660;
    return String(code - base);
  });
}

/**
 * بيحوّل نص لمبلغ بالقرش. بيرفض أي حاجة أكتر من رقمين عشريين
 * بدل ما يقرّبها في الخفا.
 *
 *   parseEGP("150.50") === 15050n
 *   parseEGP("1,200")  === 120000n
 *   parseEGP("150.505") → MoneyError
 */
export function parseEGP(input: string): bigint {
  const s = normalizeDigits(String(input))
    .trim()
    .replace(/[,٬\s]/g, "");
  if (s === "") throw new MoneyError("المبلغ مطلوب");

  const m = /^([-+])?(\d+)(?:[.٫](\d{1,2}))?$/.exec(s);
  if (!m) throw new MoneyError(`مبلغ غير صالح: ${input}`);

  const [, sign, whole, frac = ""] = m;
  const piastres =
    BigInt(whole) * PIASTRES_PER_POUND + BigInt(frac.padEnd(2, "0"));
  return sign === "-" ? -piastres : piastres;
}

/** زي parseEGP بس بيرجّع null بدل ما يرمي — للتحقق الفوري في الفورمات */
export function parseEGPSafe(input: string): bigint | null {
  try {
    return parseEGP(input);
  } catch {
    return null;
  }
}

/**
 * بيعرض المبلغ بفواصل الآلاف.
 *
 * التعامل في مصر دلوقتي بالجنيه، مفيش قروش. فالمبلغ الصحيح بيتعرض
 * من غير كسور — «6,500» مش «6,500.00» — والصفرين دول كانوا ضوضاء
 * على كل رقم في كل شاشة.
 *
 * بس القروش بتفضل متخزنة وبتتعرض **لو موجودة فعلاً**: ١٠٠.٥ كيلو ×
 * ٦٥ جنيه = ٦٥٣٢.٥٠ بالظبط. لو خبّيناها، مجموع السطور المعروضة
 * مايساويش الإجمالي المعروض، والعميل يبص على الورقة يلاقي حسابها
 * مش مظبوط. فالكسر بيبان لما يكون له وجود بس.
 *
 * الأرقام إنجليزية — ده المتعارف عليه في التعاملات التجارية في مصر.
 */
export function formatEGP(piastres: bigint): string {
  const negative = piastres < 0n;
  const abs = negative ? -piastres : piastres;
  const whole = (abs / PIASTRES_PER_POUND)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const piastresPart = abs % PIASTRES_PER_POUND;
  const sign = negative ? "-" : "";
  if (piastresPart === 0n) return `${sign}${whole}`;
  return `${sign}${whole}.${piastresPart.toString().padStart(2, "0")}`;
}

/** بإشارة صريحة — للحركات في كشف الحساب */
export function formatEGPSigned(piastres: bigint): string {
  return piastres > 0n ? `+${formatEGP(piastres)}` : formatEGP(piastres);
}

/** الداتابيز بترجّع BIGINT كـ string عشان مايتقصش في الـ JS */
export function toBigInt(
  v: string | number | bigint | null | undefined,
): bigint {
  if (v === null || v === undefined || v === "") return 0n;
  return BigInt(v);
}

export const abs = (v: bigint): bigint => (v < 0n ? -v : v);
export const maxBig = (a: bigint, b: bigint): bigint => (a > b ? a : b);
export const minBig = (a: bigint, b: bigint): bigint => (a < b ? a : b);

/**
 * قسمة بتقرّب لأقرب قرش (half-up على القيمة المطلقة).
 * بتُستخدم في قيمة اليوم والساعة — من غير تقريب متسق الأرقام
 * مش هتتطابق بين المعاينة والإقفال.
 */
export function divideRounded(amount: bigint, divisor: bigint): bigint {
  if (divisor === 0n) throw new MoneyError("القسمة على صفر");
  const negative = amount < 0n !== divisor < 0n;
  const a = abs(amount);
  const d = abs(divisor);
  const q = (a * 2n + d) / (d * 2n);
  return negative ? -q : q;
}

/** ضرب مبلغ في نسبة عشرية (زي 0.5 ليوم نص وردية) بتقريب لأقرب قرش */
export function multiplyByFraction(
  amount: bigint,
  numerator: bigint,
  denominator: bigint,
): bigint {
  return divideRounded(amount * numerator, denominator);
}

/** نسبة مئوية من مبلغ — 50% من 10000 جنيه */
export function percentOf(amount: bigint, percent: bigint): bigint {
  return divideRounded(amount * percent, 100n);
}
