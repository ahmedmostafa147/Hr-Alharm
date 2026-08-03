"use client";

import { useActionState, useState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { closeWorkOrder, cancelWorkOrder, type FormState } from "../actions";

export function CloseButtons({ id }: { id: string }) {
  const [cancelling, setCancelling] = useState(false);
  const [closeState, closeAction] = useActionState<FormState, FormData>(
    closeWorkOrder,
    {},
  );
  const [cancelState, cancelAction] = useActionState<FormState, FormData>(
    cancelWorkOrder,
    {},
  );

  if (cancelling) {
    return (
      <form action={cancelAction} className="card p-3 grid gap-2 min-w-64">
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
          placeholder="العميل لغى الطلبية"
        />
        <p className="text-[12px] text-muted">
          الخامات اللي اتصرفت والتشغيلات اللي اتسجلت بتفضل مكانها في المخزن —
          دي حاجات حصلت فعلاً.
        </p>
        {cancelState.error && (
          <p role="alert" className="text-[13px] neg">
            {cancelState.error}
          </p>
        )}
        <div className="flex gap-2">
          <SubmitButton className="btn btn-danger" pendingText="جاري الإلغاء…">
            أكّد الإلغاء
          </SubmitButton>
          <button
            type="button"
            onClick={() => setCancelling(false)}
            className="btn text-[14px]"
          >
            رجوع
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="grid gap-1">
      <div className="flex gap-2">
        <form action={closeAction}>
          <input type="hidden" name="id" value={id} />
          <SubmitButton className="btn text-[14px]" pendingText="جاري الإقفال…">
            اقفل الأمر
          </SubmitButton>
        </form>
        <button
          type="button"
          onClick={() => setCancelling(true)}
          className="btn text-[14px]"
        >
          إلغاء الأمر
        </button>
      </div>
      {closeState.error && (
        <p role="alert" className="text-[13px] neg">
          {closeState.error}
        </p>
      )}
    </div>
  );
}
