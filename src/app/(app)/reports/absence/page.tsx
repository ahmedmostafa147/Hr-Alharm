import Link from "next/link";
import { BtnLink } from "@/components/btn-link";
import { requireUser } from "@/lib/supabase/server";
import { orThrow } from "@/lib/db";
import { loadSettings } from "@/lib/settings";
import { PrintButton } from "@/components/print-button";
import { PrintHeader } from "@/components/print-header";
import { ScreenIntro } from "@/components/screen-intro";
import { docRef } from "@/lib/doc-ref";
import { monthLabel, monthRange, formatDate, todayISO } from "@/lib/dates";
import { MONTH_NAMES } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function AbsenceReport(props: {
  searchParams: Promise<{ year?: string; month?: string }>;
}) {
  const sp = await props.searchParams;
  const now = new Date();
  const year = Number(sp.year) || now.getFullYear();
  const month = Number(sp.month) || now.getMonth() + 1;

  const { supabase } = await requireUser();
  const settings = await loadSettings(supabase);
  const { start, end } = monthRange(year, month);

  const [employees, records] = await Promise.all([
    orThrow(
      await supabase
        .from("employees")
        .select("id, name, job_title")
        .eq("is_active", true)
        .order("name"),
      "الموظفين",
    ),
    orThrow(
      await supabase
        .from("attendance")
        .select("employee_id, status")
        .gte("date", start)
        .lte("date", end),
      "الحضور",
    ),
  ]);

  type Tally = {
    present: number;
    excused: number;
    unexcused: number;
    leave: number;
    holiday: number;
  };
  const empty = (): Tally => ({
    present: 0,
    excused: 0,
    unexcused: 0,
    leave: 0,
    holiday: 0,
  });

  const byEmployee = new Map<string, Tally>();
  for (const r of records ?? []) {
    const t = byEmployee.get(r.employee_id) ?? empty();
    if (r.status === "present") t.present++;
    else if (r.status === "absent_excused") t.excused++;
    else if (r.status === "absent_unexcused") t.unexcused++;
    else if (r.status === "leave") t.leave++;
    else if (r.status === "holiday") t.holiday++;
    byEmployee.set(r.employee_id, t);
  }

  // الترتيب بالغياب بدون إذن الأول — ده اللي بيهم فعلاً
  const rows = (employees ?? [])
    .map((e) => ({ ...e, t: byEmployee.get(e.id) ?? empty() }))
    .sort(
      (a, b) =>
        b.t.unexcused - a.t.unexcused ||
        b.t.excused - a.t.excused ||
        a.name.localeCompare(b.name, "ar"),
    );

  const totals = rows.reduce(
    (s, r) => ({
      present: s.present + r.t.present,
      excused: s.excused + r.t.excused,
      unexcused: s.unexcused + r.t.unexcused,
    }),
    { present: 0, excused: 0, unexcused: 0 },
  );

  const years = [year - 1, year, year + 1];

  return (
    <div className="grid gap-3">
      <ScreenIntro
        title="تقرير الغياب"
        what="بيوريك كل عامل غاب كام يوم في الشهر، مرتّبين بالأكتر غيابًا بدون إذن. مفيد قبل ما تقفل الشهر أو لما تحب تشوف مين بيتأخر كتير."
      />

      <div className="no-print flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <BtnLink href="/reports" className="text-[14px]">
            رجوع
          </BtnLink>
          <h1 className="text-lg font-bold">غياب {monthLabel(year, month)}</h1>
        </div>
        <PrintButton label="طباعة / حفظ PDF" />
      </div>

      <form className="no-print card p-3 flex items-end gap-2 flex-wrap">
        <div>
          <label className="label" htmlFor="month">
            الشهر
          </label>
          <select
            id="month"
            name="month"
            defaultValue={month}
            className="field !w-auto"
          >
            {MONTH_NAMES.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="year">
            السنة
          </label>
          <select
            id="year"
            name="year"
            defaultValue={year}
            className="field !w-auto num"
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
        <button className="btn text-[14px]" type="submit">
          عرض
        </button>
      </form>

      <article className="card p-5">
        <PrintHeader
          settings={settings}
          title={`تقرير الغياب — ${monthLabel(year, month)}`}
          docRef={docRef("monthly", "absence", year, month)}
          meta={
            <p className="text-muted">
              تاريخ الطباعة:{" "}
              <span className="num">{formatDate(todayISO())}</span>
            </p>
          }
        />

        {rows.length === 0 ? (
          <p className="text-center text-muted text-[14px] py-6">
            مفيش موظفين نشطين.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead>
                <tr>
                  <th>الموظف</th>
                  <th>الوظيفة</th>
                  <th className="w-24">أيام حضور</th>
                  <th className="w-24">غياب بإذن</th>
                  <th className="w-28">غياب بدون إذن</th>
                  <th className="w-20">إجازة</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="font-medium">
                      <Link href={`/employees/${r.id}`} className="underline">
                        {r.name}
                      </Link>
                    </td>
                    <td className="text-muted text-[14px]">
                      {r.job_title ?? "—"}
                    </td>
                    <td className="num">{r.t.present}</td>
                    <td className="num">{r.t.excused || "—"}</td>
                    <td
                      className={`num ${r.t.unexcused > 0 ? "neg font-semibold" : ""}`}
                    >
                      {r.t.unexcused || "—"}
                    </td>
                    <td className="num">{r.t.leave || "—"}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-ink font-semibold">
                  <td colSpan={2}>الإجمالي</td>
                  <td className="num">{totals.present}</td>
                  <td className="num">{totals.excused}</td>
                  <td className="num neg">{totals.unexcused}</td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </article>

      <p className="no-print text-[13px] text-muted">
        «أيام حضور» بتعدّ اليوم اللي فيه تسجيل حضور، حتى لو نص يوم. خصم الغياب
        نفسه بيتحسب وقت إقفال الشهر حسب الإعدادات.
      </p>
    </div>
  );
}
