"use client";

import { useActionState, useState, useMemo } from "react";
import Link from "next/link";
import { SubmitButton } from "@/components/submit-button";
import { saveComponents, type FormState } from "./actions";
import { formatEGP, parseEGPSafe, percentOf } from "@/lib/money";
import { referenceSalary, type SalaryComponent } from "@/lib/ledger";
import {
  ACCRUAL_LABEL,
  ACCRUAL_UNIT,
  type ComponentType,
} from "@/lib/employees";

export function ComponentsEditor({
  employeeId,
  types,
  current,
  standardWorkingDays,
  advanceCapPercent,
}: {
  employeeId: string;
  types: ComponentType[];
  current: Record<string, string>;
  standardWorkingDays: string;
  advanceCapPercent: string;
}) {
  const [state, formAction] = useActionState<FormState, FormData>(
    saveComponents,
    {},
  );
  const [values, setValues] = useState<Record<string, string>>(current);

  const workingDays = BigInt(standardWorkingDays || "26");
  const capPercent = BigInt(advanceCapPercent || "50");

  // معاينة فورية — عشان تشوف الإجمالي والسقف قبل ما تحفظ
  const { reference, cap } = useMemo(() => {
    const comps: SalaryComponent[] = types
      .map((t) => {
        const amount = parseEGPSafe(values[t.id] ?? "");
        if (amount === null || amount < 0n) return null;
        return {
          name: t.name,
          amount,
          accrual: t.accrual,
          isBasic: t.isBasic,
          countsTowardAdvanceCap: t.countsTowardAdvanceCap,
        };
      })
      .filter((c): c is SalaryComponent => c !== null);

    const ref = referenceSalary(comps, workingDays);
    return { reference: ref, cap: percentOf(ref, capPercent) };
  }, [values, types, workingDays, capPercent]);

  if (types.length === 0) {
    return (
      <p className="text-[14px] text-muted p-3">
        مفيش أنواع مكوّنات متعرّفة.{" "}
        <Link href="/settings/components" className="underline">
          عرّفها من هنا
        </Link>
        .
      </p>
    );
  }

  return (
    <form action={formAction}>
      <input type="hidden" name="employee_id" value={employeeId} />

      <div className="overflow-x-auto">
        <table className="tbl">
          <caption className="caption-top text-start text-[13px] text-muted p-3 pt-0 leading-relaxed">
            المبلغ اللي بتكتبه معناه يتغيّر حسب قاعدة الاستحقاق:{" "}
            <strong className="text-ink">شهري ثابت</strong> يعني الرقم ده بياخده
            آخر الشهر مهما حضر،{" "}
            <strong className="text-ink">بيوم الحضور</strong> يعني الرقم ده عن
            كل يوم يحضره — يعني ٥٠ بيوم الحضور بتساوي{" "}
            <span className="num">{(50 * Number(workingDays)).toString()}</span>{" "}
            في الشهر.
          </caption>
          <thead>
            <tr>
              <th>المكوّن</th>
              <th>قاعدة الاستحقاق</th>
              <th className="w-44">المبلغ</th>
            </tr>
          </thead>
          <tbody>
            {types.map((t) => (
              <tr key={t.id}>
                <td className="font-medium">
                  {t.name}
                  {t.isBasic && (
                    <span className="text-[12px] text-muted mr-1.5">
                      (الأساسي)
                    </span>
                  )}
                  {!t.countsTowardAdvanceCap && (
                    <span className="text-[12px] text-muted mr-1.5">
                      (خارج حساب السقف)
                    </span>
                  )}
                </td>
                <td className="text-muted text-[14px]">
                  {ACCRUAL_LABEL[t.accrual]}
                </td>
                <td>
                  <div className="flex items-center gap-1.5">
                    <input
                      name={`amount_${t.id}`}
                        aria-label={`قيمة ${t.name}`}
                      value={values[t.id] ?? ""}
                      onChange={(e) =>
                        setValues((v) => ({ ...v, [t.id]: e.target.value }))
                      }
                      inputMode="decimal"
                      placeholder="—"
                      className="field num !w-24"
                      dir="ltr"
                    />
                    <span
                      className={`text-[12px] whitespace-nowrap px-1.5 py-0.5 rounded font-medium ${
                        t.accrual === "per_attended_day"
                          ? "bg-[#fef3c7] text-[#92400e]"
                          : "text-muted"
                      }`}
                    >
                      {ACCRUAL_UNIT[t.accrual]}
                    </span>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="p-3 border-t border-line grid gap-2">
        <div className="flex flex-wrap gap-x-6 gap-y-1 text-[14px]">
          <span>
            إجمالي المرتب الشهري:{" "}
            <span className="num font-semibold">{formatEGP(reference)}</span>
          </span>
          <span className="text-muted">
            سقف السلفة ({capPercent.toString()}%):{" "}
            <span className="num font-medium">{formatEGP(cap)}</span>
          </span>
        </div>

        <p className="text-[12px] text-muted">
          المكوّن «بيوم الحضور» بيتحوّل لقيمة شهرية بضربه في{" "}
          {workingDays.toString()} يوم عمل. سيب الخانة فاضية لو المكوّن ده مش
          منطبق على الموظف.
        </p>

        {state.error && (
          <p role="alert" className="text-[13px] neg">
            {state.error}
          </p>
        )}
        {state.ok && <p className="text-[13px] pos">اتحفظ.</p>}

        <div>
          <SubmitButton>حفظ المرتب</SubmitButton>
        </div>
      </div>
    </form>
  );
}
