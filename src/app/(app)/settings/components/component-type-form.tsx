"use client";

import { useActionState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { saveComponentType, type FormState } from "../actions";

export function ComponentTypeForm({
  nextSortOrder,
}: {
  nextSortOrder: number;
}) {
  const [state, formAction] = useActionState<FormState, FormData>(
    saveComponentType,
    {},
  );

  return (
    <form action={formAction} className="grid gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="name">
            اسم المكوّن *
          </label>
          <input
            id="name"
            name="name"
            required
            placeholder="بدل إنتاج"
            className="field"
          />
        </div>
        <div>
          <label className="label" htmlFor="accrual">
            قاعدة الاستحقاق *
          </label>
          <select id="accrual" name="accrual" className="field" required>
            <option value="monthly">شهري ثابت</option>
            <option value="per_attended_day">بيوم الحضور</option>
          </select>
        </div>
      </div>

      <input type="hidden" name="sort_order" value={nextSortOrder} />

      <label className="flex items-center gap-2 text-[14px]">
        <input
          type="checkbox"
          name="counts_toward_advance_cap"
          defaultChecked
        />
        يدخل في حساب سقف السلفة
      </label>

      <label className="flex items-center gap-2 text-[14px]">
        <input type="checkbox" name="is_basic" />
        ده الأساسي (خصم الغياب بيتحسب منه)
      </label>
      <p className="text-[12px] text-muted -mt-2">
        الأساسي واحد بس. لو علّمت على ده، اللي كان أساسي هيتشال منه.
      </p>

      {state.error && (
        <p role="alert" className="text-[13px] neg">
          {state.error}
        </p>
      )}
      {state.ok && <p className="text-[13px] pos">اتحفظ.</p>}

      <div>
        <SubmitButton>إضافة المكوّن</SubmitButton>
      </div>
    </form>
  );
}
