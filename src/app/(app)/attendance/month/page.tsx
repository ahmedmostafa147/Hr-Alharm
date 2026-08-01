import Link from "next/link";
import { requireUser } from "@/lib/supabase/server";
import { loadSettings, restDays, DAY_NAMES } from "@/lib/settings";
import { monthRange, monthLabel, daysInMonth } from "@/lib/dates";
import type { AttendanceStatus } from "@/lib/supabase/database.types";

export const dynamic = "force-dynamic";

/** رمز مختصر لكل حالة — الشبكة لازم تفضل مقروءة بـ31 عمود */
function mark(
  status: AttendanceStatus | undefined,
  hours: number,
  shiftHours: number,
): { text: string; cls: string; title: string } {
  if (!status) return { text: "·", cls: "text-muted", title: "مش متسجل" };
  switch (status) {
    case "present":
      return hours > 0 && hours < shiftHours
        ? { text: "ن", cls: "pos", title: `نص يوم (${hours} ساعة)` }
        : { text: "ح", cls: "pos font-medium", title: `حاضر (${hours} ساعة)` };
    case "absent_excused":
      return { text: "ذ", cls: "neg", title: "غياب بإذن" };
    case "absent_unexcused":
      return { text: "غ", cls: "neg font-bold", title: "غياب بدون إذن" };
    case "leave":
      return { text: "إ", cls: "text-muted", title: "إجازة" };
    case "holiday":
      return { text: "ع", cls: "text-muted", title: "عطلة" };
  }
}

export default async function MonthGridPage(props: {
  searchParams: Promise<{ year?: string; month?: string }>;
}) {
  const sp = await props.searchParams;
  const now = new Date();
  const year = Number(sp.year) || now.getFullYear();
  const month = Number(sp.month) || now.getMonth() + 1;

  const { supabase } = await requireUser();
  const settings = await loadSettings(supabase);
  const shiftHours = Number(settings.standard_shift_hours || 8);
  const rest = restDays(settings);
  const { start, end } = monthRange(year, month);
  const totalDays = daysInMonth(year, month);

  const [{ data: employees }, { data: records }] = await Promise.all([
    supabase
      .from("employees")
      .select("id, name")
      .eq("is_active", true)
      .order("name"),
    supabase
      .from("attendance")
      .select("employee_id, date, status, hours_worked")
      .gte("date", start)
      .lte("date", end),
  ]);

  const byKey = new Map<string, { status: AttendanceStatus; hours: number }>();
  for (const r of records ?? []) {
    byKey.set(`${r.employee_id}|${r.date}`, {
      status: r.status,
      hours: Number(r.hours_worked),
    });
  }

  const days = Array.from({ length: totalDays }, (_, i) => i + 1);
  const prev = month === 1 ? { y: year - 1, m: 12 } : { y: year, m: month - 1 };
  const next = month === 12 ? { y: year + 1, m: 1 } : { y: year, m: month + 1 };

  return (
    <div className="grid gap-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h1 className="text-lg font-bold">
          الشبكة الشهرية — {monthLabel(year, month)}
        </h1>
        <Link href="/attendance" className="btn btn-primary text-[14px]">
          تسجيل الحضور
        </Link>
      </div>

      <div className="flex items-center gap-2">
        <Link
          href={`/attendance/month?year=${prev.y}&month=${prev.m}`}
          className="btn text-[14px]"
        >
          ← الشهر اللي قبله
        </Link>
        <Link
          href={`/attendance/month?year=${next.y}&month=${next.m}`}
          className="btn text-[14px]"
        >
          الشهر اللي بعده →
        </Link>
      </div>

      {(employees ?? []).length === 0 ? (
        <div className="card p-6 text-center text-muted text-[14px]">
          مفيش موظفين نشطين.
        </div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="tbl">
            <thead>
              <tr>
                <th className="sticky start-0 bg-surface z-[1]">الموظف</th>
                {days.map((d) => {
                  const iso = `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
                  const dow = new Date(year, month - 1, d).getDay();
                  return (
                    <th
                      key={d}
                      className={`!px-1 text-center ${rest.includes(dow) ? "!bg-[#f3f4f6]" : ""}`}
                      title={DAY_NAMES[dow]}
                    >
                      <Link href={`/attendance?date=${iso}`} className="block">
                        <span className="num !text-center block">{d}</span>
                        <span className="text-[10px] font-normal">
                          {DAY_NAMES[dow].slice(0, 3)}
                        </span>
                      </Link>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {(employees ?? []).map((e) => (
                <tr key={e.id}>
                  <td className="sticky start-0 bg-bg whitespace-nowrap font-medium z-[1]">
                    <Link
                      href={`/employees/${e.id}`}
                      className="hover:underline"
                    >
                      {e.name}
                    </Link>
                  </td>
                  {days.map((d) => {
                    const iso = `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
                    const rec = byKey.get(`${e.id}|${iso}`);
                    const m = mark(rec?.status, rec?.hours ?? 0, shiftHours);
                    const dow = new Date(year, month - 1, d).getDay();
                    return (
                      <td
                        key={d}
                        title={`${e.name} — ${d}/${month}: ${m.title}`}
                        className={`!px-1 text-center ${m.cls} ${
                          rest.includes(dow) ? "bg-surface" : ""
                        }`}
                      >
                        {m.text}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="text-[13px] text-muted">
        <span className="pos font-medium">ح</span> حاضر ·{" "}
        <span className="pos">ن</span> نص يوم ·{" "}
        <span className="neg">ذ</span> غياب بإذن ·{" "}
        <span className="neg font-bold">غ</span> غياب بدون إذن · إ إجازة · ع
        عطلة · · مش متسجل. اضغط على رقم اليوم عشان تسجّل فيه.
      </p>
    </div>
  );
}
