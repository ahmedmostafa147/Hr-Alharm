"use client";

import { useActionState, useMemo, useState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { createRepaymentPlan, type FormState } from "./actions";
import { formatEGP, parseEGPSafe } from "@/lib/money";

export function RepaymentForm({
  employees,
  defaultMonth,
}: {
  employees: { id: string; name: string }[];
  defaultMonth: string;
}) {
  const [state, formAction] = useActionState<FormState, FormData>(
    createRepaymentPlan,
    {},
  );
  const [total, setTotal] = useState("");
  const [months, setMonths] = useState("3");

  const monthly = useMemo(() => {
    const t = parseEGPSafe(total);
    const m = BigInt(months || "1");
    if (t === null || t <= 0n || m <= 0n) return null;
    return t / m;
  }, [total, months]);

  return (
    <form action={formAction} className="grid gap-3">
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="sm:col-span-2">
          <label className="label" htmlFor="rp_employee">
            الموظف *
          </label>
          <select
            id="rp_employee"
            name="employee_id"
            required
            className="field"
            defaultValue=""
          >
            <option value="">— اختار —</option>
            {employees.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="rp_total">
            إجمالي المبلغ *
          </label>
          <input
            id="rp_total"
            name="total_amount"
            inputMode="decimal"
            required
            value={total}
            onChange={(e) => setTotal(e.target.value)}
            placeholder="0.00"
            className="field num"
            dir="ltr"
          />
        </div>
        <div>
          <label className="label" htmlFor="rp_months">
            عدد الشهور *
          </label>
          <select
            id="rp_months"
            name="months"
            required
            value={months}
            onChange={(e) => setMonths(e.target.value)}
            className="field"
          >
            <option value="1">شهر واحد</option>
            <option value="2">شهرين</option>
            <option value="3">3 شهور</option>
          </select>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="rp_start">
            يبدأ من شهر *
          </label>
          <input
            id="rp_start"
            name="start_month"
            type="month"
            required
            defaultValue={defaultMonth}
            className="field"
            dir="ltr"
          />
        </div>
        {monthly !== null && (
          <div className="self-end text-[14px] pb-2">
            القسط الشهري:{" "}
            <span className="num font-semibold">{formatEGP(monthly)}</span>
          </div>
        )}
      </div>

      {state.error && (
        <p role="alert" className="text-[13px] neg">
          {state.error}
        </p>
      )}
      {state.ok && <p className="text-[13px] pos">{state.ok}</p>}

      <div>
        <SubmitButton>تسجيل خطة التقسيط</SubmitButton>
      </div>
    </form>
  );
}
