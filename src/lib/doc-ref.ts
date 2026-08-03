/**
 * رقم مسلسل للمستندات المطبوعة.
 *
 * الشرط الأهم إنه **ثابت**: نفس المستند لازم يدّي نفس الرقم مهما
 * اتطبع كام مرة. لو الرقم بيتغيّر مع كل طباعة، مش هينفع حد يرجّعله
 * لما يحصل خلاف على ورقة معيّنة — وده الغرض منه أصلاً.
 *
 * عشان كده الرقم بيتحسب من هوية المستند نفسه (نوعه + المعرّف +
 * الفترة) مش من عدّاد ولا من وقت الطباعة، فمش محتاج جدول جديد
 * ولا بيتأثر لو اتطبع من جهازين في نفس الوقت.
 */

/** FNV-1a — بسيطة وثابتة، وكفاية للغرض ده */
function hash(input: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36).toUpperCase().padStart(6, "0").slice(-6);
}

export type DocKind =
  | "payslip"
  | "statement"
  | "settlement"
  | "monthly"
  | "production"
  | "stock_card"
  | "work_orders";

const PREFIX: Record<DocKind, string> = {
  payslip: "PS",
  statement: "ST",
  settlement: "SE",
  monthly: "MR",
  production: "PR",
  stock_card: "SC",
  work_orders: "WO",
};

/**
 * @param kind نوع المستند
 * @param parts اللي بيحدّد المستند بالظبط (رقم القسيمة، أو الموظف + الفترة)
 */
export function docRef(kind: DocKind, ...parts: (string | number)[]): string {
  const body = parts.map(String).join("|");
  return `${PREFIX[kind]}-${hash(`${kind}|${body}`)}`;
}
