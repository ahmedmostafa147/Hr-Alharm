import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { orThrow } from "@/lib/db";
import { Money } from "@/components/money";
import { PrintButton } from "@/components/print-button";
import { PrintHeader } from "@/components/print-header";
import { docRef } from "@/lib/doc-ref";
import { SignatureBlock } from "@/components/signature-block";
import { toBigInt } from "@/lib/money";
import { loadSettings } from "@/lib/settings";
import { monthLabel, formatDate, todayISO } from "@/lib/dates";
import { ACCRUAL_LABEL } from "@/lib/employees";

export const dynamic = "force-dynamic";

interface SnapshotComponent {
  name?: string;
  accrual?: "monthly" | "per_attended_day";
  rate?: number;
  earned?: number;
}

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
  const components = Array.isArray(slip.components_snapshot)
    ? (slip.components_snapshot as SnapshotComponent[])
    : [];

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
        <PrintHeader
          settings={settings}
          docRef={docRef("payslip", slip.id)}
          title={`قسيمة مرتب — ${run ? monthLabel(run.year, run.month) : ""}`}
          meta={
            <>
              <p className="text-muted">
                تاريخ الإقفال:{" "}
                <span className="num">
                  {run?.finalized_at
                    ? formatDate(run.finalized_at.slice(0, 10))
                    : "—"}
                </span>
              </p>
              <p className="text-muted">
                تاريخ الطباعة:{" "}
                <span className="num">{formatDate(todayISO())}</span>
              </p>
            </>
          }
        />

        <dl className="grid gap-x-8 gap-y-1 sm:grid-cols-2 text-[14px] mb-4">
          <div className="flex gap-2">
            <dt className="text-muted">الاسم:</dt>
            <dd className="font-semibold">{slip.employees?.name}</dd>
          </div>
          <div className="flex gap-2">
            <dt className="text-muted">الوظيفة:</dt>
            <dd>{slip.employees?.job_title ?? "—"}</dd>
          </div>
          <div className="flex gap-2">
            <dt className="text-muted">أيام الحضور:</dt>
            <dd className="num !text-start">
              {Number(slip.days_present).toFixed(2)}
            </dd>
          </div>
          <div className="flex gap-2">
            <dt className="text-muted">الغياب:</dt>
            <dd className="num !text-start">
              {slip.days_absent_excused} بإذن، {slip.days_absent_unexcused} بدون
              إذن
            </dd>
          </div>
        </dl>

        <table className="tbl mb-4">
          <thead>
            <tr>
              <th>البند</th>
              <th>القاعدة</th>
              <th>القيمة</th>
              <th>المستحق</th>
            </tr>
          </thead>
          <tbody>
            {components.map((c, i) => (
              <tr key={i}>
                <td className="font-medium">{c.name}</td>
                <td className="text-muted text-[13px]">
                  {c.accrual ? ACCRUAL_LABEL[c.accrual] : "—"}
                </td>
                <td className="money text-muted">
                  <Money value={toBigInt(c.rate ?? 0)} />
                </td>
                <td className="money">
                  <Money value={toBigInt(c.earned ?? 0)} />
                </td>
              </tr>
            ))}
            <tr className="font-semibold">
              <td colSpan={3}>إجمالي المستحق</td>
              <td className="money">
                <Money value={toBigInt(slip.gross_earned)} />
              </td>
            </tr>
            {toBigInt(slip.overtime_amount) > 0n && (
              <tr>
                <td>إضافي</td>
                <td className="text-muted text-[13px]" colSpan={2}>
                  {Number(slip.overtime_hours).toFixed(2)} ساعة
                </td>
                <td className="money pos">
                  <Money value={toBigInt(slip.overtime_amount)} />
                </td>
              </tr>
            )}
            {toBigInt(slip.absence_deduction) > 0n && (
              <tr>
                <td>خصم غياب</td>
                <td colSpan={2}></td>
                <td className="money neg">
                  −<Money value={toBigInt(slip.absence_deduction)} />
                </td>
              </tr>
            )}
            <tr className="font-bold bg-surface">
              <td colSpan={3}>صافي مرتب الشهر</td>
              <td className="money !text-[17px]">
                <Money value={toBigInt(slip.net_earned)} />
              </td>
            </tr>
          </tbody>
        </table>

        <table className="tbl">
          <tbody>
            <tr>
              <td>الرصيد قبل الشهر</td>
              <td className="money">
                <Money value={toBigInt(slip.balance_before)} signed tone />
              </td>
            </tr>
            <tr className="font-semibold">
              <td>الرصيد بعد قيد المرتب</td>
              <td className="money">
                <Money value={toBigInt(slip.balance_after)} signed tone />
              </td>
            </tr>
          </tbody>
        </table>

        <p className="text-[12px] text-muted mt-2">
          الرصيد الموجب معناه إن المصنع ماسك فلوس للعامل. السالب معناه سلفة لسه
          متسددتش.
        </p>

        <SignatureBlock note="استلمت قسيمة المرتب دي ووافقت على الأرقام اللي فيها." />
      </article>

      <p className="no-print text-[13px] text-muted">
        كل أرقام القسيمة دي snapshot اتسجل وقت إقفال الشهر — مش بيتغير لو اتعدّل
        مرتب العامل بعد كده.
      </p>
    </div>
  );
}
