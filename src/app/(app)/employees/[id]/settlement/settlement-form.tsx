"use client";

import { useActionState, useMemo, useState } from "react";
import { SubmitButton } from "@/components/submit-button";
import {
  saveSettlementDraft,
  finalizeSettlement,
  type FormState,
} from "./actions";
import { formatEGP, parseEGPSafe } from "@/lib/money";

interface Item {
  label: string;
  amount: string;
  sign: "+" | "-";
}

export function SettlementForm({
  employeeId,
  employeeName,
  balance,
  computedSalary,
  draftId,
  defaultLastDay,
  defaultReason,
  defaultItems,
}: {
  employeeId: string;
  employeeName: string;
  balance: string;
  computedSalary: string;
  draftId: string | null;
  defaultLastDay: string;
  defaultReason: string;
  defaultItems: Item[];
}) {
  const [draftState, saveDraft] = useActionState<FormState, FormData>(
    saveSettlementDraft,
    {},
  );
  const [finalState, finalize] = useActionState<FormState, FormData>(
    finalizeSettlement,
    {},
  );

  const [items, setItems] = useState<Item[]>(
    defaultItems.length ? defaultItems : [{ label: "", amount: "", sign: "+" }],
  );
  const [confirm, setConfirm] = useState("");

  const itemsTotal = useMemo(
    () =>
      items.reduce((sum, it) => {
        const v = parseEGPSafe(it.amount);
        if (v === null || v <= 0n) return sum;
        return sum + (it.sign === "-" ? -v : v);
      }, 0n),
    [items],
  );

  const currentBalance = BigInt(balance);
  const salary = BigInt(computedSalary);
  const finalAmount = currentBalance + salary + itemsTotal;

  const update = (i: number, patch: Partial<Item>) =>
    setItems((s) => s.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));

  return (
    <div className="grid gap-4">
      <form action={saveDraft} className="card p-4 grid gap-3">
        <input type="hidden" name="employee_id" value={employeeId} />

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="last_working_day">
              آخر يوم عمل *
            </label>
            <input
              id="last_working_day"
              name="last_working_day"
              type="date"
              required
              defaultValue={defaultLastDay}
              className="field"
              dir="ltr"
            />
            <p className="text-[12px] text-muted mt-1">
              مرتب الفترة بيتحسب من أول الشهر لحد اليوم ده.
            </p>
          </div>
          <div>
            <label className="label" htmlFor="reason">
              سبب إنهاء الخدمة
            </label>
            <input
              id="reason"
              name="reason"
              defaultValue={defaultReason}
              placeholder="استقالة"
              className="field"
            />
          </div>
        </div>

        <fieldset className="border-t border-line pt-3">
          <legend className="text-[13px] font-semibold mb-2">بنود يدوية</legend>
          <p className="text-[12px] text-muted mb-2">
            مكافأة نهاية خدمة، رصيد إجازات، خصم عهدة… أي حاجة النظام مابيحسبهاش
            لوحده.
          </p>

          <div className="grid gap-2">
            {items.map((it, i) => (
              <div key={i} className="flex gap-2 items-end flex-wrap">
                <div className="flex-1 min-w-40">
                  <input
                    name={`item_label_${i}`}
              aria-label={`بيان البند ${i + 1}`}
                    value={it.label}
                    onChange={(e) => update(i, { label: e.target.value })}
                    placeholder="وصف البند"
                    className="field"
                  />
                </div>
                <select
                  name={`item_sign_${i}`}
              aria-label={`اتجاه البند ${i + 1}`}
                  value={it.sign}
                  onChange={(e) =>
                    update(i, { sign: e.target.value as "+" | "-" })
                  }
                  className="field !w-28"
                >
                  <option value="+">للعامل</option>
                  <option value="-">على العامل</option>
                </select>
                <input
                  name={`item_amount_${i}`}
              aria-label={`مبلغ البند ${i + 1}`}
                  value={it.amount}
                  onChange={(e) => update(i, { amount: e.target.value })}
                  inputMode="decimal"
                  placeholder="0.00"
                  className="field num !w-32"
                  dir="ltr"
                />
                <button
                  type="button"
                  className="btn !px-2 !py-1 text-[13px]"
                  onClick={() =>
                    setItems((s) => s.filter((_, idx) => idx !== i))
                  }
                >
                  شيل
                </button>
              </div>
            ))}
          </div>

          <button
            type="button"
            className="btn text-[14px] mt-2"
            onClick={() =>
              setItems((s) => [...s, { label: "", amount: "", sign: "+" }])
            }
          >
            + بند
          </button>
        </fieldset>

        {draftState.error && (
          <p role="alert" className="text-[13px] neg">
            {draftState.error}
          </p>
        )}
        {draftState.ok && <p className="text-[13px] pos">{draftState.ok}</p>}

        <div>
          <SubmitButton className="btn">
            حفظ المسوّدة وإعادة الحساب
          </SubmitButton>
        </div>
      </form>

      {/* المراجعة */}
      <section className="card p-4">
        <h2 className="text-[13px] font-semibold text-muted mb-3">
          مراجعة التصفية
        </h2>
        <table className="tbl">
          <tbody>
            <tr>
              <td>الرصيد الحالي</td>
              <td className="money">
                <span
                  className={
                    currentBalance > 0n
                      ? "pos"
                      : currentBalance < 0n
                        ? "neg"
                        : ""
                  }
                >
                  {formatEGP(currentBalance)}
                </span>
              </td>
            </tr>
            <tr>
              <td>مرتب الفترة لحد آخر يوم عمل</td>
              <td className="money">{formatEGP(salary)}</td>
            </tr>
            {items
              .filter((it) => it.label && parseEGPSafe(it.amount))
              .map((it, i) => {
                const v = parseEGPSafe(it.amount) ?? 0n;
                const signed = it.sign === "-" ? -v : v;
                return (
                  <tr key={i}>
                    <td className="text-muted">{it.label}</td>
                    <td className="money">
                      <span className={signed < 0n ? "neg" : ""}>
                        {formatEGP(signed)}
                      </span>
                    </td>
                  </tr>
                );
              })}
            <tr className="font-bold bg-surface">
              <td>
                {finalAmount >= 0n
                  ? "المستحق صرفه للعامل"
                  : "المستحق تحصيله من العامل"}
              </td>
              <td className="money">
                <span
                  className={`!text-[20px] ${finalAmount >= 0n ? "pos" : "neg"}`}
                >
                  {formatEGP(finalAmount < 0n ? -finalAmount : finalAmount)}
                </span>
              </td>
            </tr>
          </tbody>
        </table>
        <p className="text-[12px] text-muted mt-2">
          الأرقام دي بتتحدّث لما تحفظ المسوّدة. الرصيد بعد التصفية هيبقى صفر
          بالظبط.
        </p>
      </section>

      {/* الإقفال */}
      <form action={finalize} className="card p-4 border-negative grid gap-2">
        <input type="hidden" name="settlement_id" value={draftId ?? ""} />
        <input type="hidden" name="employee_id" value={employeeId} />

        <h2 className="text-[13px] font-semibold text-muted">إقفال التصفية</h2>
        <p className="text-[14px]">
          هيتقيّد مرتب الفترة والبنود اليدوية و
          {finalAmount >= 0n ? "صرفية" : "تحصيل"} بقيمة{" "}
          <span className="num font-semibold">
            {formatEGP(finalAmount < 0n ? -finalAmount : finalAmount)}
          </span>
          ، ويتقفل حساب <span className="font-semibold">{employeeName}</span>{" "}
          على صفر ويتأرشف.{" "}
          <span className="neg font-semibold">مفيش رجوع بعد كده.</span>
        </p>

        {!draftId && <p className="text-[13px] neg">احفظ المسوّدة الأول.</p>}

        <div className="flex items-end gap-2 flex-wrap">
          <div>
            <label className="label" htmlFor="confirm">
              اكتب «تصفية» للتأكيد
            </label>
            <input
              id="confirm"
              name="confirm"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className="field !w-40"
              autoComplete="off"
            />
          </div>
          <SubmitButton
            className="btn btn-danger"
            disabled={!draftId || confirm !== "تصفية"}
            pendingText="جاري التصفية…"
          >
            إقفال التصفية نهائيًا
          </SubmitButton>
        </div>

        {finalState.error && (
          <p role="alert" className="text-[13px] neg">
            {finalState.error}
          </p>
        )}
        {finalState.ok && <p className="text-[13px] pos">{finalState.ok}</p>}
      </form>
    </div>
  );
}
