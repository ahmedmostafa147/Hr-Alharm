"use client";

import { useActionState, useState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { voidEntry, type FormState } from "./actions";

/** الإلغاء لازم يكون بسبب — والداتابيز نفسها بترفض من غيره */
export function VoidButton({ entryId }: { entryId: string }) {
  const [open, setOpen] = useState(false);
  const [state, formAction] = useActionState<FormState, FormData>(
    voidEntry,
    {},
  );

  if (!open) {
    return (
      <button
        className="btn !px-2 !py-0.5 text-[13px]"
        onClick={() => setOpen(true)}
      >
        إلغاء
      </button>
    );
  }

  return (
    <form action={formAction} className="grid gap-1.5 min-w-52">
      <input type="hidden" name="id" value={entryId} />
      <input
        name="reason"
        aria-label="سبب إلغاء الحركة"
        required
        autoFocus
        placeholder="سبب الإلغاء (إجباري)"
        className="field !py-1 text-[13px]"
      />
      <div className="flex gap-1.5">
        <SubmitButton
          className="btn btn-danger !px-2 !py-0.5 text-[13px]"
          pendingText="…"
        >
          تأكيد الإلغاء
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
