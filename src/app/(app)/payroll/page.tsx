import Link from "next/link";
import { ScreenIntro } from "@/components/screen-intro";
import { ViewerNote } from "@/components/viewer-note";
import { requireUser } from "@/lib/supabase/server";
import { orThrow } from "@/lib/db";
import { Money } from "@/components/money";
import { toBigInt } from "@/lib/money";
import { monthLabel } from "@/lib/dates";
import { formatDateTime } from "@/lib/dates";
import { FinalizeForm } from "./finalize-form";
import { AttendanceGapWarning } from "@/components/attendance-gap-warning";
import { findAttendanceGaps } from "@/lib/attendance-gaps";
import { loadSettings, restDays } from "@/lib/settings";
import { monthRange } from "@/lib/dates";

export const dynamic = "force-dynamic";

export default async function PayrollPage(props: {
  searchParams: Promise<{ year?: string; month?: string }>;
}) {
  const sp = await props.searchParams;
  const now = new Date();
  const year = Number(sp.year) || now.getFullYear();
  const month = Number(sp.month) || now.getMonth() + 1;

  const { supabase, isEditor } = await requireUser();

  const [{ data: run }, { data: preview, error: previewError }] =
    await Promise.all([
      supabase
        .from("payroll_runs")
        .select("id, status, finalized_at, finalized_by")
        .eq("month", month)
        .eq("year", year)
        .maybeSingle(),
      supabase.rpc("compute_payroll", { p_month: month, p_year: year }),
    ]);

  const isFinalized = run?.status === "finalized";

  // أيام الشغل اللي مافيهاش تسجيل حضور. بنحسبها قبل الإقفال بس —
  // بعد الإقفال الأرقام اتسجلت والتحذير بقى بلا فايدة.
  let gaps: string[] = [];
  if (!isFinalized) {
    const settings = await loadSettings(supabase);
    const { start, end } = monthRange(year, month);
    const dates = orThrow(
      await supabase
        .from("attendance")
        .select("date")
        .gte("date", start)
        .lte("date", end),
      "تواريخ الحضور",
    );
    gaps = findAttendanceGaps({
      year,
      month,
      restDays: restDays(settings),
      recordedDates: new Set((dates ?? []).map((d) => d.date)),
    });
  }

  // بعد الإقفال بنعرض الـ snapshot المتسجل مش الحساب الحالي
  const payslips = isFinalized
    ? orThrow(
        await supabase
          .from("payslips")
          .select(
            "id, employee_id, gross_earned, days_present, days_absent_excused, days_absent_unexcused, overtime_hours, overtime_amount, absence_deduction, net_earned, balance_before, balance_after, employees(name)",
          )
          .eq("payroll_run_id", run.id),
        "قسايم الشهر",
      )
    : null;

  const rows = isFinalized
    ? (payslips ?? [])
        .map((p) => ({
          employee_id: p.employee_id,
          employee_name: p.employees?.name ?? "—",
          gross_earned: p.gross_earned,
          days_present: p.days_present,
          days_absent_excused: p.days_absent_excused,
          days_absent_unexcused: p.days_absent_unexcused,
          overtime_hours: p.overtime_hours,
          overtime_amount: p.overtime_amount,
          absence_deduction: p.absence_deduction,
          net_earned: p.net_earned,
          balance_before: p.balance_before,
          balance_after: p.balance_after,
          installment: 0,
          suggested_payout: p.balance_after,
          payslip_id: p.id,
        }))
        .sort((a, b) => a.employee_name.localeCompare(b.employee_name, "ar"))
    : (preview ?? []).map((p) => ({ ...p, payslip_id: null as string | null }));

  const totals = rows.reduce(
    (t, r) => ({
      gross: t.gross + toBigInt(r.gross_earned),
      overtime: t.overtime + toBigInt(r.overtime_amount),
      absence: t.absence + toBigInt(r.absence_deduction),
      net: t.net + toBigInt(r.net_earned),
      payout: t.payout + toBigInt(r.suggested_payout),
    }),
    { gross: 0n, overtime: 0n, absence: 0n, net: 0n, payout: 0n },
  );

  const prev = month === 1 ? { y: year - 1, m: 12 } : { y: year, m: month - 1 };
  const next = month === 12 ? { y: year + 1, m: 1 } : { y: year, m: month + 1 };

  return (
    <div className="grid gap-3">
      <ScreenIntro
        title="مرتبات الشهر"
        what="الشاشة دي بتحسب مرتب كل عامل من الحضور اللي اتسجّل خلال الشهر، وبتوريك الأرقام قبل ما تعتمدها. الحساب بيتعمل لحظيًا — يعني لو عدّلت حضور، الأرقام هنا بتتغيّر معاه."
        steps={[
          "اتأكد إن حضور الشهر كله متسجّل الأول.",
          "راجع الأرقام في الجدول: المستحق، الإضافي، خصم الغياب، والصافي.",
          "لو لقيت رقم غلط، ارجع صلّح الحضور أو الحركة وارجع هنا تاني.",
          "لما تطمن، اقفل الشهر — ساعتها الأرقام بتتسجّل وتتقيّد في حسابات العمال.",
        ]}
        warning="إقفال الشهر مالوش رجوع. بعد الإقفال الأرقام بتتثبّت زي ما هي حتى لو عدّلت الحضور بعد كده — عشان القسايم اللي العمال وقّعوا عليها تفضل مطابقة."
      />
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h1 className="text-lg font-bold">
          المرتبات — {monthLabel(year, month)}
        </h1>
        <div className="flex gap-2">
          <Link
            href={`/payroll?year=${prev.y}&month=${prev.m}`}
            className="btn text-[14px]"
          >
            ← اللي قبله
          </Link>
          <Link
            href={`/payroll?year=${next.y}&month=${next.m}`}
            className="btn text-[14px]"
          >
            اللي بعده →
          </Link>
        </div>
      </div>

      {isFinalized ? (
        <div className="card p-3 text-[14px]">
          <span className="font-semibold pos">الشهر ده مقفول.</span>{" "}
          <span className="text-muted">
            اتقفل بواسطة {run.finalized_by} في{" "}
            {formatDateTime(run.finalized_at)}. الأرقام دي snapshot متسجل وقت
            الإقفال ومش بيتغير لو عدّلت المرتبات دلوقتي.
          </span>
          <div className="mt-2 flex gap-2 flex-wrap">
            <Link
              href={`/reports/payslips?year=${year}&month=${month}`}
              className="btn btn-primary text-[13px]"
            >
              اطبع قسايم الشهر كلها
            </Link>
            <Link
              href={`/reports/monthly?year=${year}&month=${month}`}
              className="btn text-[13px]"
            >
              ملخص الشهر
            </Link>
          </div>
        </div>
      ) : (
        <div className="card p-3 text-[14px]">
          <span className="font-semibold">معاينة.</span>{" "}
          <span className="text-muted">
            لسه ما اتقيدش حاجة في حسابات العمال. راجع الأرقام الأول، وبعدين اقفل
            من تحت.
          </span>
        </div>
      )}

      {previewError && (
        <p className="card p-3 text-[13px] neg">
          خطأ في الحساب: {previewError.message}
        </p>
      )}

      {rows.length === 0 ? (
        <div className="card p-6 text-center text-muted text-[14px]">
          مفيش موظفين نشطين.
        </div>
      ) : (
        <>
          <div className="card overflow-x-auto">
            <table className="tbl">
              <thead>
                <tr>
                  <th>الموظف</th>
                  <th>أيام الحضور</th>
                  <th>غياب</th>
                  <th>الإجمالي</th>
                  <th>إضافي</th>
                  <th>خصم غياب</th>
                  <th>الصافي</th>
                  <th>الرصيد قبل</th>
                  <th>الرصيد بعد</th>
                  <th>المقترح صرفه</th>
                  {isFinalized && <th></th>}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.employee_id}>
                    <td className="font-medium whitespace-nowrap">
                      <Link
                        href={`/employees/${r.employee_id}`}
                        className="hover:underline"
                      >
                        {r.employee_name}
                      </Link>
                    </td>
                    <td className="num">{Number(r.days_present).toFixed(2)}</td>
                    <td className="num text-[13px]">
                      {r.days_absent_excused > 0 && (
                        <span title="بإذن">{r.days_absent_excused}ذ </span>
                      )}
                      {r.days_absent_unexcused > 0 && (
                        <span className="neg" title="بدون إذن">
                          {r.days_absent_unexcused}غ
                        </span>
                      )}
                      {r.days_absent_excused === 0 &&
                        r.days_absent_unexcused === 0 &&
                        "—"}
                    </td>
                    <td className="money">
                      <Money value={toBigInt(r.gross_earned)} />
                    </td>
                    <td className="money">
                      <Money value={toBigInt(r.overtime_amount)} />
                    </td>
                    <td className="money">
                      <Money value={toBigInt(r.absence_deduction)} />
                    </td>
                    <td className="money font-semibold">
                      <Money value={toBigInt(r.net_earned)} />
                    </td>
                    <td className="money">
                      <Money value={toBigInt(r.balance_before)} signed tone />
                    </td>
                    <td className="money">
                      <Money value={toBigInt(r.balance_after)} signed tone />
                    </td>
                    <td className="money">
                      <Money value={toBigInt(r.suggested_payout)} />
                      {toBigInt(r.installment) > 0n && (
                        <span className="text-[11px] text-muted block">
                          بعد قسط <Money value={toBigInt(r.installment)} />
                        </span>
                      )}
                    </td>
                    {isFinalized && (
                      <td>
                        <Link
                          href={`/reports/payslip/${r.payslip_id}`}
                          className="btn !px-2 !py-0.5 text-[13px]"
                        >
                          القسيمة
                        </Link>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="font-semibold bg-surface">
                  <td colSpan={3}>الإجمالي</td>
                  <td className="money">
                    <Money value={totals.gross} />
                  </td>
                  <td className="money">
                    <Money value={totals.overtime} />
                  </td>
                  <td className="money">
                    <Money value={totals.absence} />
                  </td>
                  <td className="money">
                    <Money value={totals.net} />
                  </td>
                  <td colSpan={2}></td>
                  <td className="money">
                    <Money value={totals.payout} />
                  </td>
                  {isFinalized && <td></td>}
                </tr>
              </tfoot>
            </table>
          </div>

          {!isFinalized && (
            <AttendanceGapWarning gaps={gaps} year={year} month={month} />
          )}

          {!isFinalized && (
            <section className="card p-4 border-negative">
              <h2 className="text-[13px] font-semibold text-muted mb-2">
                إقفال الشهر
              </h2>
              {isEditor ? (
                <FinalizeForm
                  month={month}
                  year={year}
                  monthLabel={monthLabel(year, month)}
                  employeeCount={rows.length}
                />
              ) : (
                <ViewerNote what="إقفال الشهر" />
              )}
            </section>
          )}
        </>
      )}

      <p className="text-[13px] text-muted">
        «المقترح صرفه» = الرصيد بعد الإقفال ناقص قسط التقسيط لو فيه خطة سارية.
        ده اقتراح بس — الصرف الفعلي بتسجله من شاشة الحركات.
      </p>
    </div>
  );
}
