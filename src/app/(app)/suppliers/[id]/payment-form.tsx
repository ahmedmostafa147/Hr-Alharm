"use client";

import { useActionState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { recordSupplierPayment, type FormState } from "../actions";

export function PaymentForm({
  supplierId,
  today,
}: {
  supplierId: string;
  today: string;
}) {
  const [state, formAction] = useActionState<FormState, FormData>(
    recordSupplierPayment,
    {},
  );

  return (
    <form action={formAction} className="grid gap-2">
      <input type="hidden" name="supplier_id" value={supplierId} />

      <div className="grid gap-2 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="amount">
            المبلغ المدفوع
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
          placeholder="دفعة نقدية"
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
        <SubmitButton pendingText="جاري التسجيل…">سجّل الدفعة</SubmitButton>
      </div>
    </form>
  );
}
