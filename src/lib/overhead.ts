/**
 * نصيب الكيلو من مصاريف الشهر اللي مش خامات.
 *
 * المشكلة: تكلفة الخامة تقدر تقول عليها بالظبط دي راحت لأنهي أمر —
 * ٥٠٠ كيلو بلاستك خرجوا على أمر رقم ١٠٤. إنما المرتبات والكهربا
 * والإيجار بتتدفع للمصنع كله آخر الشهر، ومفيش عدّاد كهربا على كل
 * أمر. فمحدش يقدر يقول «الأمر ده أكل قد إيه» من الداتا — لازم
 * قاعدة تتقرر.
 *
 * القاعدة المتفق عليها هنا أبسط وأشهر واحدة:
 *
 *     نصيب الكيلو = مصاريف الشهر ÷ الكيلوهات اللي طلعت تام في الشهر
 *
 * يعني كل كيلو خارج من المصنع بيتحمّل نفس النصيب، سواء طلع من الفيلم
 * الكبيرة ولا الصغيرة. مش دقيق ١٠٠٪ — الماكينة اللي بتاكل كهربا أكتر
 * المفروض تتحمّل أكتر — بس دقيق كفاية إنه يوري إن الأمر ده كسّب ولا لأ،
 * وواضح كفاية إن صاحب المصنع يقدر يراجعه ويقول «لأ ده مش مظبوط».
 *
 * الفلوس كلها بالقرش زي باقي النظام.
 */

export interface OverheadShare {
  /** مصاريف الشهر كلها بالقرش */
  monthlyOverhead: bigint;
  /** الكيلوهات اللي طلعت تام في الشهر */
  monthlyKg: number;
  /** نصيب الكيلو الواحد بالقرش، أو null لو مش ممكن يتحسب */
  perKg: bigint | null;
  /** ليه مش ممكن يتحسب — عشان الشاشة تقول السبب بدل ما تسيب فراغ */
  reason: "ok" | "no_overhead" | "no_production";
}

export function overheadPerKg(
  monthlyOverhead: bigint,
  monthlyKg: number,
): OverheadShare {
  const base = { monthlyOverhead, monthlyKg };

  if (monthlyOverhead <= 0n) {
    return { ...base, perKg: null, reason: "no_overhead" };
  }
  // القسمة على صفر مالهاش معنى، والشهر اللي مطلّعش حاجة مصاريفه
  // مابتتوزّعش على ولا كيلو
  if (monthlyKg <= 0) {
    return { ...base, perKg: null, reason: "no_production" };
  }

  return {
    ...base,
    perKg: BigInt(Math.round(Number(monthlyOverhead) / monthlyKg)),
    reason: "ok",
  };
}

/** نصيب أمر تشغيل طلّع كذا كيلو */
export function overheadForOrder(
  perKg: bigint | null,
  finishedKg: number,
): bigint | null {
  if (perKg === null || finishedKg <= 0) return null;
  return BigInt(Math.round(Number(perKg) * finishedKg));
}

/**
 * التكلفة الكاملة للأمر = خامات + نصيبه من المصاريف.
 * بترجع null لو المصاريف مش متحطّة — أحسن من رقم ناقص يبان كامل.
 */
export function fullOrderCost(
  materialCost: bigint,
  overheadShare: bigint | null,
): bigint | null {
  if (overheadShare === null) return null;
  return materialCost + overheadShare;
}
