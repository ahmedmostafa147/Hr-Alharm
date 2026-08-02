import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { orThrow } from "@/lib/db";
import { PrintButton } from "@/components/print-button";
import { PayslipBody } from "@/components/payslip-body";
import { loadSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function PayslipPage(props: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await props.params;
  const { supabase } = await requireUser();
  const settings = await loadSettings(supabase);

  // من غير فحص الخطأ، عطل مؤقت كان بيقول «القسيمة دي مش موجودة»
  const slip = orThrow(
    await supabase
      .from("payslips")
      .select(
        "id, components_snapshot, gross_earned, days_present, days_absent_excused, days_absent_unexcused, overtime_hours, overtime_amount, absence_deduction, net_earned, balance_before, balance_after, employee_id, employees(name, job_title, national_id), payroll_runs(month, year, finalized_at)",
      )
      .eq("id", id)
      .maybeSingle(),
    "القسيمة",
  );

  if (!slip) notFound();

  const run = slip.payroll_runs;

  return (
    <div className="grid gap-4 max-w-3xl">
      <div className="no-print flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <Link
            href={`/payroll?year=${run?.year}&month=${run?.month}`}
            className="btn text-[14px]"
          >
            رجوع
          </Link>
          <h1 className="text-lg font-bold">قسيمة مرتب</h1>
        </div>
        <PrintButton label="طباعة / حفظ PDF" />
      </div>

      <article className="card p-5">
        <PayslipBody
          slip={slip}
          settings={settings}
          year={run?.year ?? 0}
          month={run?.month ?? 0}
          finalizedAt={run?.finalized_at ?? null}
        />
      </article>

      <p className="no-print text-[13px] text-muted">
        كل أرقام القسيمة دي snapshot اتسجل وقت إقفال الشهر — مش بيتغير لو اتعدّل
        مرتب العامل بعد كده.
      </p>
    </div>
  );
}
