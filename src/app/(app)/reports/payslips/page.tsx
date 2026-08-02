import Link from "next/link";
import { requireUser } from "@/lib/supabase/server";
import { orThrow } from "@/lib/db";
import { loadSettings } from "@/lib/settings";
import { PrintButton } from "@/components/print-button";
import { PayslipBody, type PayslipData } from "@/components/payslip-body";
import { ScreenIntro } from "@/components/screen-intro";
import { monthLabel } from "@/lib/dates";

export const dynamic = "force-dynamic";

/**
 * كل قسايم الشهر في صفحة واحدة، كل قسيمة في ورقة لوحدها.
 *
 * قبل كده كان لازم تفتح قسيمة كل عامل لوحدها وتطبعها — ٤٠ عامل يعني
 * ٤٠ صفحة و٤٠ طباعة.
 */
export default async function AllPayslips(props: {
  searchParams: Promise<{ year?: string; month?: string }>;
}) {
  const sp = await props.searchParams;
  const now = new Date();
  const year = Number(sp.year) || now.getFullYear();
  const month = Number(sp.month) || now.getMonth() + 1;

  const { supabase } = await requireUser();
  const settings = await loadSettings(supabase);

  const run = orThrow(
    await supabase
      .from("payroll_runs")
      .select("id, status, finalized_at")
      .eq("year", year)
      .eq("month", month)
      .maybeSingle(),
    "بيانات الشهر",
  );

  const slips =
    run?.status === "finalized"
      ? orThrow(
          await supabase
            .from("payslips")
            .select(
              "id, components_snapshot, gross_earned, days_present, days_absent_excused, days_absent_unexcused, overtime_hours, overtime_amount, absence_deduction, net_earned, balance_before, balance_after, employees(name, job_title)",
            )
            .eq("payroll_run_id", run.id),
          "قسايم الشهر",
        )
      : null;

  const rows = [...(slips ?? [])].sort((a, b) =>
    (a.employees?.name ?? "").localeCompare(b.employees?.name ?? "", "ar"),
  );

  return (
    <div className="grid gap-3">
      <ScreenIntro
        title={`قسايم ${monthLabel(year, month)}`}
        what="كل قسايم الشهر ورا بعض، كل عامل في ورقة لوحده. دوس طباعة مرة واحدة وهتطلع كلها مترتبة بالاسم."
        warning="القسايم بتظهر بعد ما تقفل الشهر بس — قبل الإقفال الأرقام لسه مش متسجلة."
      />

      <div className="no-print flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <Link
            href={`/payroll?year=${year}&month=${month}`}
            className="btn text-[14px]"
          >
            رجوع
          </Link>
          <h1 className="text-lg font-bold">
            قسايم {monthLabel(year, month)}
            <span className="text-muted font-normal text-[14px] mr-2">
              ({rows.length})
            </span>
          </h1>
        </div>
        {rows.length > 0 && <PrintButton label="طباعة الكل / حفظ PDF" />}
      </div>

      {rows.length === 0 ? (
        <div className="card p-6 text-center text-[14px]">
          <p className="text-muted mb-3">
            {run?.status === "finalized"
              ? "الشهر مقفول بس مفيش قسايم."
              : `${monthLabel(year, month)} لسه ما اتقفلش، فمفيش قسايم.`}
          </p>
          <Link
            href={`/payroll?year=${year}&month=${month}`}
            className="btn btn-primary text-[14px]"
          >
            افتح شاشة المرتبات
          </Link>
        </div>
      ) : (
        rows.map((slip, i) => (
          <article
            key={slip.id}
            className={`card p-5 ${i > 0 ? "print-break" : ""}`}
          >
            <PayslipBody
              slip={slip as unknown as PayslipData}
              settings={settings}
              year={year}
              month={month}
              finalizedAt={run?.finalized_at ?? null}
            />
          </article>
        ))
      )}
    </div>
  );
}
