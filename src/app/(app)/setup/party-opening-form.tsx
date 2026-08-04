"use client";

import { useActionState, useMemo, useState } from "react";
import { SubmitButton } from "@/components/submit-button";
import type { FormState } from "./party-actions";
import { formatEGP, parseEGPSafe } from "@/lib/money";

export interface Party {
  id: string;
  name: string;
  hasOpening: boolean;
}

/**
 * فورم الأرصدة الافتتاحية للعملاء والموردين.
 *
 * كارت لكل واحد على الموبايل وصف على الكمبيوتر — الجدول كان بيتقص
 * وعمود «الصافي» مايبانش، وهو أهم عمود هنا لأنه اللي بيتسجّل فعلاً.
 */
export function PartyOpeningForm({
  parties,
  today,
  action,
  labels,
}: {
  parties: Party[];
  today: string;
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  labels: {
    /** اسم العمود الأول: اللي في صالحنا */
    debit: string;
    /** اسم العمود التاني: اللي في صالحه */
    credit: string;
    party: string;
    /** وصف الصافي الموجب */
    positive: string;
    /** وصف الصافي السالب */
    negative: string;
  };
}) {
  const [state, formAction] = useActionState<FormState, FormData>(action, {});
  const [debit, setDebit] = useState<Record<string, string>>({});
  const [credit, setCredit] = useState<Record<string, string>>({});
  const [reviewing, setReviewing] = useState(false);

  const pending = parties.filter((p) => !p.hasOpening);

  const lines = useMemo(
    () =>
      pending
        .map((p) => {
          const d = parseEGPSafe(debit[p.id] ?? "") ?? 0n;
          const c = parseEGPSafe(credit[p.id] ?? "") ?? 0n;
          return { party: p, debit: d, credit: c, net: d - c };
        })
        .filter((l) => l.net !== 0n),
    [pending, debit, credit],
  );

  const totals = lines.reduce(
    (t, l) => ({
      debit: t.debit + l.debit,
      credit: t.credit + l.credit,
      net: t.net + l.net,
    }),
    { debit: 0n, credit: 0n, net: 0n },
  );

  return (
    <form action={formAction} className="grid gap-3">
      <div>
        <label className="label" htmlFor="entry_date">
          تاريخ الأرصدة الافتتاحية *
        </label>
        <input
          id="entry_date"
          name="entry_date"
          type="date"
          required
          defaultValue={today}
          className="field !w-auto"
          dir="ltr"
        />
        <p className="text-[12px] text-muted mt-1">
          اليوم اللي الأرقام دي صحيحة فيه — عادةً يوم ما بدأت تستخدم النظام.
        </p>
      </div>

      <div className="card p-3">
        <div className="hidden lg:grid grid-cols-[1fr_10rem_10rem_8rem] gap-2 pb-2 text-[13px] font-semibold text-muted">
          <span>{labels.party}</span>
          <span>{labels.debit}</span>
          <span>{labels.credit}</span>
          <span>الصافي</span>
        </div>

        <div className="grid gap-3 lg:gap-1">
          {parties.map((p) => {
            const d = parseEGPSafe(debit[p.id] ?? "") ?? 0n;
            const c = parseEGPSafe(credit[p.id] ?? "") ?? 0n;
            const net = d - c;
            return (
              <div
                key={p.id}
                className="grid grid-cols-2 gap-2 rounded-md border border-line p-3 lg:border-0 lg:p-0 lg:grid-cols-[1fr_10rem_10rem_8rem] lg:items-center"
              >
                <div className="col-span-2 lg:col-span-1 font-medium text-[14px]">
                  {p.name}
                  {p.hasOpening && (
                    <span className="text-[12px] text-muted mr-2">
                      (متسجل قبل كده)
                    </span>
                  )}
                </div>

                <div>
                  <label className="label lg:sr-only" htmlFor={`debit_${p.id}`}>
                    {labels.debit}
                  </label>
                  <input
                    id={`debit_${p.id}`}
                    name={`debit_${p.id}`}
                    value={debit[p.id] ?? ""}
                    onChange={(ev) =>
                      setDebit((s) => ({ ...s, [p.id]: ev.target.value }))
                    }
                    disabled={p.hasOpening}
                      readOnly={reviewing}
                    inputMode="decimal"
                    placeholder="0"
                    className="field num !py-1"
                    dir="ltr"
                  />
                </div>

                <div>
                  <label className="label lg:sr-only" htmlFor={`credit_${p.id}`}>
                    {labels.credit}
                  </label>
                  <input
                    id={`credit_${p.id}`}
                    name={`credit_${p.id}`}
                    value={credit[p.id] ?? ""}
                    onChange={(ev) =>
                      setCredit((s) => ({ ...s, [p.id]: ev.target.value }))
                    }
                    disabled={p.hasOpening}
                      readOnly={reviewing}
                    inputMode="decimal"
                    placeholder="0"
                    className="field num !py-1"
                    dir="ltr"
                  />
                </div>

                <div className="col-span-2 lg:col-span-1 flex items-baseline gap-2 lg:block">
                  <span className="label !mb-0 lg:sr-only">الصافي</span>
                  {net !== 0n ? (
                    <span
                      className={`num font-semibold ${net > 0n ? "pos" : "neg"}`}
                    >
                      {formatEGP(net)}{" "}
                      <span className="text-[12px] text-muted">
                        {net > 0n ? labels.positive : labels.negative}
                      </span>
                    </span>
                  ) : (
                    <span className="text-muted text-[13px]">—</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* المراجعة الإجبارية قبل الحفظ */}
      {!reviewing ? (
        <div className="flex items-center gap-3 flex-wrap">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setReviewing(true)}
            disabled={lines.length === 0}
          >
            مراجعة قبل الحفظ
          </button>
          <span className="text-[13px] text-muted">
            <span className="num">{lines.length}</span> {labels.party} ليهم رصيد
          </span>
        </div>
      ) : (
        <div className="card p-4 border-negative grid gap-3">
          <h3 className="text-[15px] font-bold">راجع الأرقام دي كويس</h3>

          <div className="overflow-x-auto">
            <table className="tbl">
              <thead>
                <tr>
                  <th>{labels.party}</th>
                  <th>{labels.debit}</th>
                  <th>{labels.credit}</th>
                  <th>الصافي</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((l) => (
                  <tr key={l.party.id}>
                    <td className="font-medium">{l.party.name}</td>
                    <td className="money">{formatEGP(l.debit)}</td>
                    <td className="money">{formatEGP(l.credit)}</td>
                    <td className="money font-semibold">
                      <span className={l.net > 0n ? "pos" : "neg"}>
                        {formatEGP(l.net)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="font-bold bg-surface">
                  <td>الإجمالي</td>
                  <td className="money">{formatEGP(totals.debit)}</td>
                  <td className="money">{formatEGP(totals.credit)}</td>
                  <td className="money">{formatEGP(totals.net)}</td>
                </tr>
              </tfoot>
            </table>
          </div>

          <p className="text-[13px] neg font-medium">
            لازم الأرقام دي تكون اتراجعت مع كل واحد فيهم قبل ما تحفظها. لو دخلت
            غلط، كشف الحساب اللي هيتطبع له هيبقى غلط وهو هيوقّع عليه.
          </p>

          {state.error && (
            <p role="alert" className="text-[13px] neg">
              {state.error}
            </p>
          )}
          {state.ok && <p className="text-[13px] pos">{state.ok}</p>}

          <div className="flex gap-2">
            <SubmitButton className="btn btn-danger">
              تسجيل الأرصدة الافتتاحية
            </SubmitButton>
            <button
              type="button"
              className="btn"
              onClick={() => setReviewing(false)}
            >
              رجوع للتعديل
            </button>
          </div>
        </div>
      )}
    </form>
  );
}
