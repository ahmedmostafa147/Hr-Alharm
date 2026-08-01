"use client";

import { useActionState, useState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { finalizePayroll, type FormState } from "./actions";

/**
 * الإقفال مالوش رجعة، فالتأكيد بكتابة الكلمة مش بضغطة زرار —
 * ضغطة غلط هنا بتقيّد مرتبات شهر كامل على كل العمال.
 */
export function FinalizeForm({
  month,
  year,
  monthLabel,
  employeeCount,
}: {
  month: number;
  year: number;
  monthLabel: string;
  employeeCount: number;
}) {
  const [state, formAction] = useActionState<FormState, FormData>(
    finalizePayroll,
    {},
  );
  const [confirm, setConfirm] = useState("");

  return (
    <form action={formAction} className="grid gap-2">
      <input type="hidden" name="month" value={month} />
      <input type="hidden" name="year" value={year} />

      <p className="text-[14px]">
        إقفال <span className="font-semibold">{monthLabel}</span> هيقيّد
        المرتبات والإضافي وخصومات الغياب لـ
        <span className="num font-semibold"> {employeeCount} </span>
        موظف في حساباتهم الجارية، ويكتب قسايمهم.{" "}
        <span className="neg font-semibold">مفيش رجوع بعد كده.</span>
      </p>

      <div className="flex items-end gap-2 flex-wrap">
        <div>
          <label className="label" htmlFor="confirm">
            اكتب «إقفال» للتأكيد
          </label>
          <input
            id="confirm"
            name="confirm"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            className="field !w-40"
            autoComplete="off"
          />
        </div>
        <SubmitButton
          className="btn btn-danger"
          disabled={confirm !== "إقفال"}
          pendingText="جاري الإقفال…"
        >
          إقفال الشهر نهائيًا
        </SubmitButton>
      </div>

      {state.error && (
        <p role="alert" className="text-[13px] neg">
          {state.error}
        </p>
      )}
      {state.ok && <p className="text-[13px] pos">{state.ok}</p>}
    </form>
  );
}
