"use client";

import { useActionState, useState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { voidPurchase, type FormState } from "../actions";

export function VoidPurchaseButton({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const [state, formAction] = useActionState<FormState, FormData>(
    voidPurchase,
    {},
  );

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="btn text-[14px]">
        إلغاء الفاتورة
      </button>
    );
  }

  return (
    <form action={formAction} className="card p-3 grid gap-2 min-w-64">
      <input type="hidden" name="id" value={id} />
      <label className="label" htmlFor="reason">
        سبب الإلغاء
      </label>
      <input
        id="reason"
        name="reason"
        required
        autoFocus
        className="field !py-1"
        placeholder="اتسجلت غلط"
      />
      <p className="text-[12px] text-muted">
        الفاتورة هتفضل ظاهرة مشطوبة، وهتتشال من حساب المورد.
      </p>
      {state.error && (
        <p role="alert" className="text-[13px] neg">
          {state.error}
        </p>
      )}
      <div className="flex gap-2">
        <SubmitButton className="btn btn-danger" pendingText="جاري الإلغاء…">
          أكّد الإلغاء
        </SubmitButton>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="btn text-[14px]"
        >
          رجوع
        </button>
      </div>
    </form>
  );
}
