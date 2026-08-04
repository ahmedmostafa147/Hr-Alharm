"use client";

import { useActionState, useMemo, useState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { saveOpeningBalances, type FormState } from "./actions";
import { formatEGP, parseEGPSafe } from "@/lib/money";

interface Employee {
  id: string;
  name: string;
  hasOpening: boolean;
}

export function OpeningBalancesForm({
  employees,
  today,
}: {
  employees: Employee[];
  today: string;
}) {
  const [state, formAction] = useActionState<FormState, FormData>(
    saveOpeningBalances,
    {},
  );
  const [held, setHeld] = useState<Record<string, string>>({});
  const [owed, setOwed] = useState<Record<string, string>>({});
  const [reviewing, setReviewing] = useState(false);

  const pending = employees.filter((e) => !e.hasOpening);

  const lines = useMemo(
    () =>
      pending
        .map((e) => {
          const h = parseEGPSafe(held[e.id] ?? "") ?? 0n;
          const o = parseEGPSafe(owed[e.id] ?? "") ?? 0n;
          return { employee: e, held: h, owed: o, net: h - o };
        })
        .filter((l) => l.net !== 0n),
    [pending, held, owed],
  );

  const totals = lines.reduce(
    (t, l) => ({
      held: t.held + l.held,
      owed: t.owed + l.owed,
      net: t.net + l.net,
    }),
    { held: 0n, owed: 0n, net: 0n },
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

      <div className="card overflow-x-auto">
        <table className="tbl">
          <thead>
            <tr>
              <th>الموظف</th>
              <th className="w-40">مستحق للعامل</th>
              <th className="w-40">عليه سلفة</th>
              <th className="w-32">الصافي</th>
            </tr>
          </thead>
          <tbody>
            {employees.map((e) => {
              const h = parseEGPSafe(held[e.id] ?? "") ?? 0n;
              const o = parseEGPSafe(owed[e.id] ?? "") ?? 0n;
              const net = h - o;
              return (
                <tr key={e.id}>
                  <td className="font-medium">
                    {e.name}
                    {e.hasOpening && (
                      <span className="text-[12px] text-muted mr-2">
                        (متسجل قبل كده)
                      </span>
                    )}
                  </td>
                  <td>
                    <input
                      name={`held_${e.id}`}
                      aria-label={`مستحق لـ${e.name}`}
                      value={held[e.id] ?? ""}
                      onChange={(ev) =>
                        setHeld((s) => ({ ...s, [e.id]: ev.target.value }))
                      }
                      disabled={e.hasOpening}
                      readOnly={reviewing}
                      inputMode="decimal"
                      placeholder="0.00"
                      className="field num !py-1"
                      dir="ltr"
                    />
                  </td>
                  <td>
                    <input
                      name={`owed_${e.id}`}
                      aria-label={`سلفة على ${e.name}`}
                      value={owed[e.id] ?? ""}
                      onChange={(ev) =>
                        setOwed((s) => ({ ...s, [e.id]: ev.target.value }))
                      }
                      disabled={e.hasOpening}
                      readOnly={reviewing}
                      inputMode="decimal"
                      placeholder="0.00"
                      className="field num !py-1"
                      dir="ltr"
                    />
                  </td>
                  <td className="money">
                    {net !== 0n && (
                      <span className={net > 0n ? "pos" : "neg"}>
                        {formatEGP(net)}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/*
        المراجعة الإجبارية قبل الحفظ.

        وقت المراجعة الخانات بتبقى readOnly مش disabled — الخانة الـ
        disabled مابتتبعتش مع الفورم أصلاً، فالسيرفر كان بيستلم التاريخ
        بس ويرد «مفيش أي رصيد متسجل» والأرقام قدام الواحد على الشاشة.
      */}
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
            <span className="num">{lines.length}</span> موظف ليهم رصيد
          </span>
        </div>
      ) : (
        <div className="card p-4 border-negative grid gap-3">
          <h3 className="text-[15px] font-bold">راجع الأرقام دي كويس</h3>

          <table className="tbl">
            <thead>
              <tr>
                <th>الموظف</th>
                <th>مستحق له</th>
                <th>عليه</th>
                <th>الصافي</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((l) => (
                <tr key={l.employee.id}>
                  <td className="font-medium">{l.employee.name}</td>
                  <td className="money">{formatEGP(l.held)}</td>
                  <td className="money">{formatEGP(l.owed)}</td>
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
                <td className="money">{formatEGP(totals.held)}</td>
                <td className="money">{formatEGP(totals.owed)}</td>
                <td className="money">{formatEGP(totals.net)}</td>
              </tr>
            </tfoot>
          </table>

          <p className="text-[13px]">
            إجمالي المستحق للعمال:{" "}
            <span className="num font-bold pos">{formatEGP(totals.held)}</span>
            {" · "}
            إجمالي السلف القايمة:{" "}
            <span className="num font-bold neg">{formatEGP(totals.owed)}</span>
          </p>

          <p className="text-[13px] neg font-medium">
            لازم الأرقام دي تكون اتراجعت وتوقّعت على ورق قبل ما تحفظها. لو دخلت
            غلط، النظام هيبقى غلط من أول يوم ومحدش هيكتشف غير بعد شهور.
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
