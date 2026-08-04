"use client";

import { useActionState, useMemo, useState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { recordEntry, type FormState } from "./actions";
import { formatEGP, parseEGPSafe } from "@/lib/money";
import { checkAdvanceCap } from "@/lib/ledger";

export interface EmployeeOption {
  id: string;
  name: string;
  balance: string;
  referenceSalary: string;
}

const TYPES = [
  { value: "cash_out", label: "صرف / سلفة", hint: "أي فلوس اتسلمت للعامل" },
  { value: "other_deduction", label: "خصم", hint: "خصم متفرق" },
  { value: "bonus", label: "مكافأة", hint: "مكافأة لموظف واحد" },
] as const;

export function TransactionForm({
  employees,
  capPercent,
  today,
}: {
  employees: EmployeeOption[];
  capPercent: string;
  today: string;
}) {
  const [state, formAction] = useActionState<FormState, FormData>(
    recordEntry,
    {},
  );

  const [employeeId, setEmployeeId] = useState("");
  const [type, setType] = useState<string>("cash_out");
  const [amount, setAmount] = useState("");
  const [acknowledged, setAcknowledged] = useState(false);

  const selected = employees.find((e) => e.id === employeeId);

  // التحذير بيتحسب فوري وأنت بتكتب — مش بعد ما تبعت
  const capCheck = useMemo(() => {
    if (!selected || type !== "cash_out") return null;
    const requested = parseEGPSafe(amount);
    if (requested === null || requested <= 0n) return null;

    return checkAdvanceCap({
      requested,
      currentBalance: BigInt(selected.balance),
      referenceSalary: BigInt(selected.referenceSalary),
      capPercent: BigInt(capPercent),
    });
  }, [selected, type, amount, capPercent]);

  const blocked = capCheck?.exceedsCap === true && !acknowledged;

  return (
    <form action={formAction} className="grid gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="employee_id">
            الموظف *
          </label>
          <select
            id="employee_id"
            name="employee_id"
            required
            value={employeeId}
            onChange={(e) => {
              setEmployeeId(e.target.value);
              setAcknowledged(false);
            }}
            className="field"
          >
            <option value="">— اختار —</option>
            {employees.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </select>
          {selected && (
            <p className="text-[12px] text-muted mt-1">
              الرصيد الحالي:{" "}
              <span
                className={`num ${
                  BigInt(selected.balance) > 0n
                    ? "pos"
                    : BigInt(selected.balance) < 0n
                      ? "neg"
                      : ""
                }`}
              >
                {formatEGP(BigInt(selected.balance))}
              </span>
            </p>
          )}
        </div>

        <div>
          <label className="label" htmlFor="entry_type">
            نوع الحركة *
          </label>
          <select
            id="entry_type"
            name="entry_type"
            required
            value={type}
            onChange={(e) => {
              setType(e.target.value);
              setAcknowledged(false);
            }}
            className="field"
          >
            {TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
          <p className="text-[12px] text-muted mt-1">
            {TYPES.find((t) => t.value === type)?.hint}
          </p>
        </div>

        <div>
          <label className="label" htmlFor="amount">
            المبلغ *
          </label>
          <input
            id="amount"
            name="amount"
            inputMode="decimal"
            required
            value={amount}
            onChange={(e) => {
              setAmount(e.target.value);
              setAcknowledged(false);
            }}
            placeholder="0.00"
            className="field num"
            dir="ltr"
          />
          <p className="text-[12px] text-muted mt-1">
            اكتب مبلغ موجب دايمًا — النظام بيحدد الإشارة حسب النوع.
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

      <div>
        <label className="label" htmlFor="description">
          البيان
        </label>
        <input
          id="description"
          name="description"
          placeholder="سلفة شهر أغسطس"
          className="field"
        />
      </div>

      {/* تحذير السقف — تحذيري مش مانع */}
      {capCheck && (
        <div
          className={`card p-3 text-[13px] ${
            capCheck.exceedsCap ? "border-negative" : ""
          }`}
        >
          {capCheck.fromOwnBalance > 0n && (
            <p className="mb-1">
              <span className="pos font-medium">
                {formatEGP(capCheck.fromOwnBalance)}
              </span>{" "}
              من دول فلوس العامل نفسه اللي سايبها في المصنع —{" "}
              <span className="font-medium">مش سلفة ومش خاضعة للسقف</span>.
            </p>
          )}

          {capCheck.exceedsCap ? (
            <>
              <p className="neg font-semibold mb-1">تجاوز سقف السلفة</p>
              <p className="mb-2">
                الجزء اللي هيبقى سلفة فعلية:{" "}
                <span className="num neg font-medium">
                  {formatEGP(capCheck.cappedPortion)}
                </span>{" "}
                — والسقف ({capPercent}%):{" "}
                <span className="num font-medium">
                  {formatEGP(capCheck.cap)}
                </span>
              </p>
              {/*
                الخانة بتبعت قيمتها للسيرفر (name + value) — قبل كده
                كانت state في المتصفح بس، فالموافقة كانت بتضيع مع
                الصفحة ومفيش أثر إن حد وافق.
              */}
              <label className="flex items-center gap-2 font-medium">
                <input
                  type="checkbox"
                  name="confirm_cap"
                  value="yes"
                  checked={acknowledged}
                  onChange={(e) => setAcknowledged(e.target.checked)}
                />
                عارف وعايز أكمّل — وسجّل إني وافقت
              </label>
              <p className="text-[12px] text-muted mt-1">
                الموافقة بتتسجل على الحركة نفسها بأرقامها، وبتظهر في كشف
                حساب العامل.
              </p>
            </>
          ) : (
            capCheck.cappedPortion > 0n && (
              <p className="text-muted">
                الجزء اللي هيبقى سلفة:{" "}
                <span className="num">{formatEGP(capCheck.cappedPortion)}</span>{" "}
                — تحت السقف ({formatEGP(capCheck.cap)}).
              </p>
            )
          )}
        </div>
      )}

      {/*
        تحذير السيرفر: بيظهر لو الأرقام اللي في المتصفح كانت قديمة
        والرصيد اتغيّر. أرقامه هي المعتمدة لأنها اتحسبت من الداتابيز.
      */}
      {state.capWarning && (
        <div role="alert" className="card p-3 text-[13px] border-negative">
          <p className="neg font-semibold mb-1">
            السلفة دي عدّت السقف — راجع الأرقام دي
          </p>
          <p className="mb-2">
            الجزء اللي هيبقى سلفة فعلية:{" "}
            <span className="num neg font-medium">
              {formatEGP(BigInt(state.capWarning.cappedPortion))}
            </span>{" "}
            — والسقف ({state.capWarning.capPercent}%):{" "}
            <span className="num font-medium">
              {formatEGP(BigInt(state.capWarning.cap))}
            </span>
          </p>
          <p className="text-muted">
            علّم «عارف وعايز أكمّل» فوق وابعت تاني.
          </p>
        </div>
      )}

      {state.error && (
        <p role="alert" className="text-[13px] neg">
          {state.error}
        </p>
      )}
      {state.ok && <p className="text-[13px] pos">{state.ok}</p>}

      <div>
        <SubmitButton disabled={blocked} className="btn btn-primary">
          تسجيل الحركة
        </SubmitButton>
        {blocked && (
          <span className="text-[12px] neg mr-3">
            علّم على «عارف وعايز أكمّل» عشان تسجّل.
          </span>
        )}
      </div>
    </form>
  );
}
