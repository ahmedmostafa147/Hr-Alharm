import { Money } from "@/components/money";
import { PrintHeader } from "@/components/print-header";
import { SignatureBlock } from "@/components/signature-block";
import { toBigInt } from "@/lib/money";
import { ACCRUAL_LABEL } from "@/lib/employees";
import { docRef } from "@/lib/doc-ref";
import { formatDate, monthLabel, todayISO } from "@/lib/dates";
import type { Settings } from "@/lib/settings";

export interface SnapshotComponent {
  name?: string;
  accrual?: "monthly" | "per_attended_day";
  rate?: number | string;
  earned?: number | string;
}

export interface PayslipData {
  id: string;
  components_snapshot: unknown;
  gross_earned: number | string;
  days_present: number | string;
  days_absent_excused: number;
  days_absent_unexcused: number;
  overtime_hours: number | string;
  overtime_amount: number | string;
  absence_deduction: number | string;
  net_earned: number | string;
  balance_before: number | string;
  balance_after: number | string;
  employees: { name: string; job_title: string | null } | null;
}

/**
 * جسم قسيمة المرتب. مشترك بين قسيمة العامل الواحد وطباعة الشهر كله —
 * لو اتنسخ في مكانين هيفضلوا يبعدوا عن بعض مع أول تعديل، والعامل
 * ياخد ورقة شكلها غير اللي في الملف.
 */
export function PayslipBody({
  slip,
  settings,
  year,
  month,
  finalizedAt,
}: {
  slip: PayslipData;
  settings: Settings;
  year: number;
  month: number;
  finalizedAt: string | null;
}) {
  const components = Array.isArray(slip.components_snapshot)
    ? (slip.components_snapshot as SnapshotComponent[])
    : [];

  return (
    <>
      <PrintHeader
        settings={settings}
        docRef={docRef("payslip", slip.id)}
        title={`قسيمة مرتب — ${monthLabel(year, month)}`}
        meta={
          <>
            <p className="text-muted">
              تاريخ الإقفال:{" "}
              <span className="num">
                {finalizedAt ? formatDate(finalizedAt.slice(0, 10)) : "—"}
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
        الرصيد الموجب معناه مرتب مستحق للعامل. السالب معناه سلفة عليه لسه
        متسددتش.
      </p>

      <SignatureBlock note="استلمت قسيمة المرتب دي ووافقت على الأرقام اللي فيها." />
    </>
  );
}
