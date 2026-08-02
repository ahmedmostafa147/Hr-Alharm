import Link from "next/link";
import { formatDate } from "@/lib/dates";
import { DAY_NAMES } from "@/lib/settings";
import { fromISODate } from "@/lib/dates";

/**
 * تحذير أيام الحضور الناقصة قبل الإقفال.
 *
 * مقصود إنه يبان بقوة: الإقفال مالوش رجوع، والغلطة هنا معناها إن
 * ناس تاخد ناقص في مرتبها.
 */
export function AttendanceGapWarning({
  gaps,
  year,
  month,
}: {
  gaps: string[];
  year: number;
  month: number;
}) {
  if (gaps.length === 0) return null;

  const shown = gaps.slice(0, 8);
  const rest = gaps.length - shown.length;

  return (
    <section className="no-print card p-4 border-negative bg-[#fef2f2]">
      <h2 className="text-[15px] font-bold neg mb-1">
        في <span className="num">{gaps.length}</span>{" "}
        {gaps.length === 1 ? "يوم شغل" : "أيام شغل"} مافيهاش أي تسجيل حضور
      </h2>
      <p className="text-[13px] leading-relaxed mb-3">
        لو قفلت الشهر كده، الأيام دي هتتحسب <strong>غياب</strong> والعمال
        هياخدوا ناقص. والإقفال <strong>مالوش رجوع</strong> — القسايم بتتسجل
        وقتها ومش بتتغير حتى لو سجّلت الحضور بعد كده.
      </p>

      <ul className="flex flex-wrap gap-1.5 mb-3">
        {shown.map((d) => (
          <li key={d}>
            <Link
              href={`/attendance?date=${d}`}
              className="btn !py-1 !px-2 text-[13px] bg-bg"
            >
              {DAY_NAMES[fromISODate(d).getDay()]} {formatDate(d)}
            </Link>
          </li>
        ))}
        {rest > 0 && (
          <li className="text-[13px] text-muted self-center">
            و<span className="num">{rest}</span> غيرهم
          </li>
        )}
      </ul>

      <p className="text-[12px] text-muted">
        دوس على أي يوم عشان تسجّله. لو الأيام دي إجازة أو المصنع كان واقف،
        سجّلها <strong>عطلة</strong> عشان التحذير ده يختفي والسجل يبقى واضح.{" "}
        <Link
          href={`/attendance/month?year=${year}&month=${month}`}
          className="underline"
        >
          الشبكة الشهرية
        </Link>{" "}
        أسرع لو الأيام كتير.
      </p>
    </section>
  );
}
