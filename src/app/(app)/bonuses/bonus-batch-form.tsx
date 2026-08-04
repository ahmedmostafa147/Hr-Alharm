"use client";

import { useActionState, useMemo, useState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { createBonusBatch, type FormState } from "./actions";
import { formatEGP, parseEGPSafe } from "@/lib/money";

interface Employee {
  id: string;
  name: string;
}

export function BonusBatchForm({
  employees,
  today,
}: {
  employees: Employee[];
  today: string;
}) {
  const [state, formAction] = useActionState<FormState, FormData>(
    createBonusBatch,
    {},
  );

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [uniform, setUniform] = useState("");

  const toggle = (id: string) =>
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const selectAll = () => setSelected(new Set(employees.map((e) => e.id)));
  const clearAll = () => setSelected(new Set());

  const applyUniform = () => {
    const next = { ...amounts };
    for (const id of selected) next[id] = uniform;
    setAmounts(next);
  };

  const total = useMemo(() => {
    let sum = 0n;
    for (const id of selected) {
      const v = parseEGPSafe(amounts[id] ?? "");
      if (v && v > 0n) sum += v;
    }
    return sum;
  }, [selected, amounts]);

  const missing = [...selected].filter((id) => {
    const v = parseEGPSafe(amounts[id] ?? "");
    return v === null || v <= 0n;
  }).length;

  return (
    <form action={formAction} className="grid gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="description">
            سبب المكافأة *
          </label>
          <input
            id="description"
            name="description"
            required
            placeholder="مكافأة العيد"
            className="field"
          />
          <p className="text-[12px] text-muted mt-1">
            بيظهر في كشف حساب كل موظف.
          </p>
        </div>
        <div>
          <label className="label" htmlFor="entry_date">
            التاريخ *
          </label>
          <input
            id="entry_date"
            name="entry_date"
            type="date"
            required
            defaultValue={today}
            className="field"
            dir="ltr"
          />
        </div>
      </div>

      <div className="flex items-end gap-2 flex-wrap border-t border-line pt-3">
        <button type="button" className="btn text-[14px]" onClick={selectAll}>
          اختار الكل
        </button>
        <button type="button" className="btn text-[14px]" onClick={clearAll}>
          إلغاء التحديد
        </button>
        <div className="flex items-end gap-1.5 mr-auto">
          <div>
            <label className="label" htmlFor="uniform">
              مبلغ موحّد
            </label>
            <input
              id="uniform"
              value={uniform}
              onChange={(e) => setUniform(e.target.value)}
              inputMode="decimal"
              placeholder="0.00"
              className="field num !w-28"
              dir="ltr"
            />
          </div>
          <button
            type="button"
            className="btn text-[14px]"
            onClick={applyUniform}
            disabled={selected.size === 0}
          >
            طبّق على المحددين
          </button>
        </div>
      </div>

      <div className="card overflow-x-auto max-h-[26rem] overflow-y-auto">
        <table className="tbl">
          <thead>
            <tr>
              <th className="w-10"></th>
              <th>الموظف</th>
              <th className="w-40">المبلغ</th>
            </tr>
          </thead>
          <tbody>
            {employees.map((e) => {
              const isSelected = selected.has(e.id);
              return (
                <tr key={e.id} className={isSelected ? "bg-surface" : ""}>
                  <td>
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggle(e.id)}
                      aria-label={`تحديد ${e.name}`}
                    />
                    {isSelected && (
                      <input type="hidden" name={`include_${e.id}`} value="1" />
                    )}
                  </td>
                  <td className="font-medium">{e.name}</td>
                  <td>
                    <input
                      name={`amount_${e.id}`}
                      aria-label={`مكافأة ${e.name}`}
                      value={amounts[e.id] ?? ""}
                      onChange={(ev) =>
                        setAmounts((a) => ({ ...a, [e.id]: ev.target.value }))
                      }
                      disabled={!isSelected}
                      inputMode="decimal"
                      placeholder="0.00"
                      className="field num !py-1"
                      dir="ltr"
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* المراجعة قبل الحفظ */}
      <div className="card p-3 text-[14px] flex flex-wrap gap-x-6 gap-y-1">
        <span>
          عدد الموظفين:{" "}
          <span className="num font-semibold">{selected.size}</span>
        </span>
        <span>
          الإجمالي:{" "}
          <span className="num font-semibold pos">{formatEGP(total)}</span>
        </span>
        {missing > 0 && (
          <span className="neg font-medium">
            فيه <span className="num">{missing}</span> موظف محدد من غير مبلغ
          </span>
        )}
      </div>

      {state.error && (
        <p role="alert" className="text-[13px] neg">
          {state.error}
        </p>
      )}
      {state.ok && <p className="text-[13px] pos">{state.ok}</p>}

      <div>
        <SubmitButton disabled={selected.size === 0 || missing > 0}>
          تسجيل الدفعة
        </SubmitButton>
      </div>
    </form>
  );
}
