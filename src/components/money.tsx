import { formatEGP, formatEGPSigned } from "@/lib/money";

/**
 * عرض مبلغ. `tone` بيلوّن حسب الإشارة — موجب = المصنع مدين للعامل،
 * سالب = العامل مدين للمصنع. لون واحد لكل اتجاه والباقي رمادي.
 */
export function Money({
  value,
  signed = false,
  tone = false,
  className = "",
}: {
  value: bigint;
  signed?: boolean;
  tone?: boolean;
  className?: string;
}) {
  const toneClass = tone ? (value > 0n ? "pos" : value < 0n ? "neg" : "") : "";
  return (
    <span className={`num ${toneClass} ${className}`}>
      {signed ? formatEGPSigned(value) : formatEGP(value)}
    </span>
  );
}

/** الرقم الرئيسي في الشاشة — فلوس العمال المحتجزة */
export function BigMoney({
  value,
  tone = false,
}: {
  value: bigint;
  tone?: boolean;
}) {
  const toneClass = tone ? (value > 0n ? "pos" : value < 0n ? "neg" : "") : "";
  return <div className={`num-lg ${toneClass}`}>{formatEGP(value)}</div>;
}
