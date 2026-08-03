"use client";

import { useActionState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { recordPayment, type FormState } from "../actions";

export function PaymentForm({
  customerId,
  today,
}: {
  customerId: string;
  today: string;
}) {
  const [state, formAction] = useActionState<FormState, FormData>(
    recordPayment,
    {},
  );

  return (
    <form action={formAction} className="grid gap-2">
      <input type="hidden" name="customer_id" value={customerId} />

      <div className="grid gap-2 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="amount">
            المبلغ المحصّل
          </label>
          <input
            id="amount"
            name="amount"
            inputMode="decimal"
            required
            placeholder="0.00"
            className="field num"
            dir="ltr"
          />
        </div>
        <div>
          <label className="label" htmlFor="entry_date">
            التاريخ
          </label>
          <input
            id="entry_date"
            name="entry_date"
            type="date"
            defaultValue={today}
            required
            className="field"
            dir="ltr"
          />
        </div>
      </div>

      <div>
        <label className="label" htmlFor="description">
          البيان
        </label>
        <input
          id="description"
          name="description"
          placeholder="تحصيل نقدي"
          className="field"
        />
      </div>

      {state.error && (
        <p role="alert" className="text-[13px] neg">
          {state.error}
        </p>
      )}
      {state.ok && (
        <p role="status" className="text-[13px] pos">
          {state.ok}
        </p>
      )}

      <div>
        <SubmitButton pendingText="جاري التسجيل…">سجّل التحصيل</SubmitButton>
      </div>
    </form>
  );
}
