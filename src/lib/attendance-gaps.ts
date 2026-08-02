import { daysInMonth, toISODate, todayISO } from "./dates";

/**
 * الأيام اللي المفروض فيها شغل ومحصلش فيها ولا تسجيل حضور واحد.
 *
 * ليه ده مهم: إقفال الشهر مالوش رجوع. لو أسبوع كامل ما اتسجّلش،
 * الشهر هيتقفل عادي والعمال هياخدوا ناقص، ومحدش هيكتشف غير لما حد
 * يشتكي — وساعتها القسيمة بقت متسجلة snapshot ومش بتتغير.
 *
 * بنستثني:
 *  - أيام الراحة الأسبوعية (مفيش شغل فيها أصلاً)
 *  - الأيام اللي لسه ما جاتش (لو بتبص على الشهر الحالي)
 */
export function findAttendanceGaps({
  year,
  month,
  restDays,
  recordedDates,
}: {
  year: number;
  month: number;
  /** 0=الأحد … 6=السبت */
  restDays: number[];
  /** التواريخ اللي فيها أي تسجيل، بصيغة YYYY-MM-DD */
  recordedDates: Set<string>;
}): string[] {
  const today = todayISO();
  const total = daysInMonth(year, month);
  const gaps: string[] = [];

  for (let day = 1; day <= total; day++) {
    const date = toISODate(new Date(year, month - 1, day));

    // الأيام اللي لسه ما جاتش مش نقص — هي لسه بدري عليها
    if (date > today) break;

    const weekday = new Date(year, month - 1, day).getDay();
    if (restDays.includes(weekday)) continue;

    if (!recordedDates.has(date)) gaps.push(date);
  }

  return gaps;
}
