import { MoneyError } from "./money";

/**
 * حساب سطر الفاتورة: الكمية بالكيلو × سعر الكيلو.
 *
 * الكمية ممكن تكون كسور (١٠٠.٥ كيلو) والسعر بالقرش. لو استعملنا
 * أرقام عشرية عادية، ١٠٠.٥ × ٦٥٠٠ ممكن تطلع ٦٥٣٢٤٩.٩٩٩٩ وتتقرّب
 * غلط. فبنحوّل الكمية لأجزاء من الألف ونحسب بأرقام صحيحة.
 */

const KG_DECIMALS = 3;
const KG_SCALE = 1000n;

/** «١٠٠.٥» → 100500 (أجزاء من الألف من الكيلو) */
export function parseKg(input: string): bigint {
  const raw = String(input ?? "")
    .trim()
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[٫,]/g, ".");

  if (!raw) throw new MoneyError("اكتب الكمية");
  if (!/^\d+(\.\d+)?$/.test(raw)) throw new MoneyError("الكمية لازم تكون رقم");

  const [whole, frac = ""] = raw.split(".");
  if (frac.length > KG_DECIMALS) {
    throw new MoneyError(`الكمية أكتر من ${KG_DECIMALS} أرقام عشرية`);
  }
  const value =
    BigInt(whole) * KG_SCALE + BigInt(frac.padEnd(KG_DECIMALS, "0"));
  if (value <= 0n) throw new MoneyError("الكمية لازم تكون أكبر من صفر");
  return value;
}

/** زي parseKg بس بيرجّع null بدل ما يرمي — للتحقق الفوري في الفورمات */
export function parseKgSafe(input: string): bigint | null {
  try {
    return parseKg(input);
  } catch {
    return null;
  }
}

/** 100500 → «100.5» */
export function formatKg(thousandths: bigint): string {
  const whole = thousandths / KG_SCALE;
  const frac = thousandths % KG_SCALE;
  if (frac === 0n) return whole.toString();
  return `${whole}.${String(frac).padStart(KG_DECIMALS, "0").replace(/0+$/, "")}`;
}

/** تقريب نصف لأعلى بعيد عن الصفر — نفس سلوك round في postgres */
function divRound(numerator: bigint, denominator: bigint): bigint {
  const neg = numerator < 0n;
  const abs = neg ? -numerator : numerator;
  const q = (abs * 2n + denominator) / (denominator * 2n);
  return neg ? -q : q;
}

/** إجمالي السطر بالقرش */
export function lineTotal(kgThousandths: bigint, unitPrice: bigint): bigint {
  if (unitPrice < 0n) throw new MoneyError("السعر ماينفعش يكون سالب");
  return divRound(kgThousandths * unitPrice, KG_SCALE);
}

/** الضريبة بالقرش. النسبة زي «14» أو «14.5» */
export function vatAmount(subtotal: bigint, ratePercent: string | number) {
  const rate = String(ratePercent ?? "0").trim();
  if (!/^\d+(\.\d+)?$/.test(rate)) return 0n;
  const [w, f = ""] = rate.split(".");
  const hundredths = BigInt(w) * 100n + BigInt(f.padEnd(2, "0").slice(0, 2));
  if (hundredths === 0n) return 0n;
  return divRound(subtotal * hundredths, 10000n);
}

export const ENTRY_LABEL: Record<string, string> = {
  invoice: "فاتورة",
  purchase: "فاتورة شراء",
  payment: "تحصيل",
  return: "مرتجع",
  opening_balance: "رصيد افتتاحي",
  adjustment: "تسوية",
};

/** نفس القايمة بس من ناحية المورد — «تحصيل» هناك بقى «دفعة» هنا */
export const SUPPLIER_ENTRY_LABEL: Record<string, string> = {
  ...ENTRY_LABEL,
  payment: "دفعة",
  return: "مرتجع مشتريات",
};

/** الرصيد بالكلام — أوضح من الاعتماد على اللون لوحده */
export function balanceLabel(balance: bigint): string {
  if (balance > 0n) return "عليه";
  if (balance < 0n) return "له";
  return "متساوي";
}

/**
 * رصيد المورد بالكلام. مقلوب عن العميل: الموجب هنا معناه إحنا اللي
 * علينا، مش هو. «عليه» على شاشة مورد بتقرا غلط تمامًا.
 */
export function supplierBalanceLabel(balance: bigint): string {
  if (balance > 0n) return "علينا";
  if (balance < 0n) return "لينا";
  return "متساوي";
}

/** عمر أقدم فاتورة بالأيام — بديل تاريخ الاستحقاق، لأن مفيش مدة متفق عليها */
export function debtAgeDays(oldestInvoiceDate: string | null): number | null {
  if (!oldestInvoiceDate) return null;
  const then = new Date(oldestInvoiceDate + "T00:00:00");
  const now = new Date();
  const days = Math.floor((now.getTime() - then.getTime()) / 86_400_000);
  return days >= 0 ? days : null;
}
