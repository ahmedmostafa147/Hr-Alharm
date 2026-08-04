"use client";

import { useActionState, useState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { voidBonusBatch, type FormState } from "./actions";

export function VoidBatchButton({
  batchId,
  count,
}: {
  batchId: string;
  count: number;
}) {
  const [open, setOpen] = useState(false);
  const [state, formAction] = useActionState<FormState, FormData>(
    voidBonusBatch,
    {},
  );

  if (!open) {
    return (
      <button
        className="btn !px-2 !py-0.5 text-[13px]"
        onClick={() => setOpen(true)}
      >
        إلغاء الدفعة
      </button>
    );
  }

  return (
    <form action={formAction} className="grid gap-1.5 min-w-56">
      <input type="hidden" name="batch_id" value={batchId} />
      <p className="text-[12px] neg">هيتلغي {count} حركة مرة واحدة.</p>
      <input
        name="reason"
        required
        autoFocus
        aria-label="سبب إلغاء دفعة المكافآت"
        placeholder="سبب الإلغاء (إجباري)"
        className="field !py-1 text-[13px]"
      />
      <div className="flex gap-1.5">
        <SubmitButton
          className="btn btn-danger !px-2 !py-0.5 text-[13px]"
          pendingText="…"
        >
          تأكيد
        </SubmitButton>
        <button
          type="button"
          className="btn !px-2 !py-0.5 text-[13px]"
          onClick={() => setOpen(false)}
        >
          رجوع
        </button>
      </div>
      {state.error && <p className="text-[12px] neg">{state.error}</p>}
    </form>
  );
}
