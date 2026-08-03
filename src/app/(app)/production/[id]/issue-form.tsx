"use client";

import { useActionState, useState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { issueMaterials, type FormState } from "../actions";

export interface RecipeLine {
  materialId: string;
  name: string;
  plannedKg: number;
  issuedKg: number;
}

export function IssueForm({
  orderId,
  today,
  recipe,
}: {
  orderId: string;
  today: string;
  recipe: RecipeLine[];
}) {
  const [state, formAction] = useActionState<FormState, FormData>(
    issueMaterials,
    {},
  );
  // الافتراضي هو الباقي من الخلطة — أكتر حاجة بتتصرف
  const [amounts, setAmounts] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      recipe.map((r) => {
        const left = r.plannedKg - r.issuedKg;
        return [r.materialId, left > 0 ? String(left) : ""];
      }),
    ),
  );

  return (
    <form action={formAction} className="grid gap-3">
      <input type="hidden" name="work_order_id" value={orderId} />

      <div>
        <label className="label" htmlFor="issue_date">
          تاريخ الصرف
        </label>
        <input
          id="issue_date"
          name="issue_date"
          type="date"
          defaultValue={today}
          required
          className="field !w-auto"
          dir="ltr"
        />
      </div>

      <div className="grid gap-3 lg:gap-1">
        <div className="hidden lg:grid grid-cols-[1fr_7rem_7rem_8rem] gap-2 text-[13px] font-semibold text-muted">
          <span>الخامة</span>
          <span>في الخلطة</span>
          <span>اتصرف</span>
          <span>اصرف دلوقتي</span>
        </div>

        {recipe.map((r, i) => (
          <div
            key={r.materialId}
            className="grid grid-cols-2 gap-2 rounded-md border border-line p-3 lg:border-0 lg:p-0 lg:grid-cols-[1fr_7rem_7rem_8rem] lg:items-center"
          >
            <input type="hidden" name={`material_${i}`} value={r.materialId} />
            <div className="col-span-2 lg:col-span-1 font-medium text-[14px]">
              {r.name}
            </div>
            <div className="flex items-baseline gap-2 lg:block">
              <span className="label !mb-0 lg:sr-only">في الخلطة</span>
              <span className="num text-muted">{r.plannedKg}</span>
            </div>
            <div className="flex items-baseline gap-2 lg:block">
              <span className="label !mb-0 lg:sr-only">اتصرف</span>
              <span className="num">{r.issuedKg}</span>
            </div>
            <div className="col-span-2 lg:col-span-1">
              <label className="label lg:sr-only" htmlFor={`kg_${i}`}>
                اصرف دلوقتي
              </label>
              <input
                id={`kg_${i}`}
                name={`kg_${i}`}
                value={amounts[r.materialId] ?? ""}
                onChange={(e) =>
                  setAmounts((s) => ({ ...s, [r.materialId]: e.target.value }))
                }
                inputMode="decimal"
                className="field num !py-1"
                dir="ltr"
              />
            </div>
          </div>
        ))}
      </div>

      {state.error && (
        <p role="alert" className="text-[13px] neg">
          {state.error}
        </p>
      )}
      {state.ok && <p className="text-[13px] pos">{state.ok}</p>}

      {state.stockWarning && state.stockWarning.length > 0 && (
        <div role="alert" className="card p-4 border-gold grid gap-2 bg-surface">
          <p className="text-[15px] font-bold">
            المخزن مافيهوش الكمية دي على الورق
          </p>
          <table className="tbl">
            <thead>
              <tr>
                <th>الخامة</th>
                <th className="w-28">في المخزن</th>
                <th className="w-28">المطلوب</th>
              </tr>
            </thead>
            <tbody>
              {state.stockWarning.map((w) => (
                <tr key={w.itemName}>
                  <td>{w.itemName}</td>
                  <td className="num">{w.available}</td>
                  <td className="num font-semibold">{w.needed}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-[13px] text-muted">
            تحذير مش منع. الرصيد الدفتري ممكن يكون متأخر عن الفعلي — لو الخامة
            موجودة فعلاً، كمّل والفرق هيبان في الجرد.
          </p>
          <input type="hidden" name="confirm_stock" value="yes" />
          <div>
            <SubmitButton className="btn btn-danger" pendingText="جاري الصرف…">
              أنا متأكد، اصرف
            </SubmitButton>
          </div>
        </div>
      )}

      <div>
        <SubmitButton pendingText="جاري الصرف…">اصرف الخامات</SubmitButton>
      </div>
    </form>
  );
}
