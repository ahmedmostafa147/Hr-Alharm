"use client";

import { useActionState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { startStocktake, type CountState } from "../actions";

export function StartForm({ today }: { today: string }) {
  const [state, formAction] = useActionState<CountState, FormData>(
    startStocktake,
    {},
  );

  return (
    <form action={formAction} className="card p-4 grid gap-3">
      <h2 className="font-semibold text-[15px]">افتح ورقة جرد</h2>

      <div className="flex gap-3 flex-wrap items-end">
        <div>
          <label className="label" htmlFor="taken_on">
            تاريخ الجرد
          </label>
          <input
            id="taken_on"
            name="taken_on"
            type="date"
            defaultValue={today}
            required
            className="field !w-auto"
            dir="ltr"
          />
        </div>

        <div>
          <label className="label" htmlFor="kind">
            النوع
          </label>
          <select id="kind" name="kind" className="field !w-auto">
            <option value="monthly">شهري</option>
            <option value="annual">سنوي</option>
          </select>
        </div>
      </div>

      <div>
        <label className="label" htmlFor="notes">
          ملاحظات (اختياري)
        </label>
        <input
          id="notes"
          name="notes"
          className="field"
          placeholder="مثلاً: جرد آخر الشهر بحضور عصام"
        />
      </div>

      {state.error && <p className="neg text-[14px]">{state.error}</p>}

      <SubmitButton className="btn btn-primary w-fit">
        افتح الجرد
      </SubmitButton>

      <p className="text-[13px] text-muted">
        أول ما تفتحه، البرنامج بيصوّر رصيد كل صنف في الدفتر دلوقتي. صوّر
        الرصيد ده هو اللي الفرق هيتحسب منه، فمتفتحهوش غير لما تكون فعلاً
        نازل تعدّ.
      </p>
    </form>
  );
}
