"use client";

import { useActionState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { updateSettings, type FormState } from "./actions";
import { DAY_NAMES, type Settings } from "@/lib/settings";

function Num({
  name,
  label,
  value,
  hint,
  step = "1",
}: {
  name: string;
  label: string;
  value: string;
  hint?: string;
  step?: string;
}) {
  return (
    <div>
      <label className="label" htmlFor={name}>
        {label}
      </label>
      <input
        id={name}
        name={name}
        type="number"
        min="0"
        step={step}
        defaultValue={value}
        className="field num"
        dir="ltr"
      />
      {hint && <p className="text-[12px] text-muted mt-1">{hint}</p>}
    </div>
  );
}

export function SettingsForm({ settings }: { settings: Settings }) {
  const [state, formAction] = useActionState<FormState, FormData>(
    updateSettings,
    {},
  );

  const restDays = (settings.weekly_rest_days ?? "5")
    .split(",")
    .map((d) => d.trim());

  return (
    <form action={formAction} className="grid gap-4">
      <div>
        <label className="label" htmlFor="factory_name">
          اسم المصنع
        </label>
        <input
          id="factory_name"
          name="factory_name"
          defaultValue={settings.factory_name}
          className="field"
        />
        <p className="text-[12px] text-muted mt-1">
          بيظهر في كشوف الحساب والقسايم المطبوعة.
        </p>
      </div>

      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="text-[13px] font-semibold mb-2">
          قواعد الحساب
        </legend>

        <Num
          name="day_divisor"
          label="المرتب مقسوم على"
          value={settings.day_divisor}
          hint="قيمة اليوم = الأساسي ÷ الرقم ده"
        />
        <Num
          name="standard_shift_hours"
          label="ساعات الوردية الكاملة"
          value={settings.standard_shift_hours}
          step="0.5"
          hint="نص الوردية بيتحسب كنسبة من الرقم ده"
        />
        <Num
          name="standard_working_days"
          label="أيام العمل القياسية في الشهر"
          value={settings.standard_working_days}
          hint="بتحوّل البدلات اليومية لقيمة شهرية في حساب السقف"
        />
        <Num
          name="advance_cap_percent"
          label="سقف السلفة (%)"
          value={settings.advance_cap_percent}
          hint="تحذيري مش مانع"
        />
        <Num
          name="absence_excused_days"
          label="خصم الغياب بإذن (أيام)"
          value={settings.absence_excused_days}
          step="0.5"
        />
        <Num
          name="absence_unexcused_days"
          label="خصم الغياب بدون إذن (أيام)"
          value={settings.absence_unexcused_days}
          step="0.5"
        />
      </fieldset>

      <fieldset>
        <legend className="text-[13px] font-semibold mb-2">
          أيام الراحة الأسبوعية
        </legend>
        <input type="hidden" name="rest_days_present" value="1" />
        <div className="flex flex-wrap gap-3">
          {DAY_NAMES.map((day, i) => (
            <label key={i} className="flex items-center gap-1.5 text-[14px]">
              <input
                type="checkbox"
                name="weekly_rest_days"
                value={String(i)}
                defaultChecked={restDays.includes(String(i))}
              />
              {day}
            </label>
          ))}
        </div>
        <p className="text-[12px] text-muted mt-1">
          الأيام دي مش بتتحسب غياب في شبكة الحضور.
        </p>
      </fieldset>

      <fieldset className="grid gap-3">
        <legend className="text-[13px] font-semibold mb-2">
          حساب الإضافي
        </legend>
        <div>
          <label className="label" htmlFor="overtime_mode">
            الطريقة
          </label>
          <select
            id="overtime_mode"
            name="overtime_mode"
            defaultValue={settings.overtime_mode}
            className="field"
          >
            <option value="auto">
              تلقائي — الأساسي ÷ المقسوم ÷ ساعات الوردية
            </option>
            <option value="fixed">سعر ثابت للساعة</option>
          </select>
        </div>
        <Num
          name="overtime_fixed_rate"
          label="سعر ساعة الإضافي الثابت (بالقرش)"
          value={settings.overtime_fixed_rate}
          hint="بيتستخدم لو اخترت «سعر ثابت». 3750 = 37.50 جنيه"
        />
      </fieldset>

      {state.error && (
        <p role="alert" className="text-[13px] neg">
          {state.error}
        </p>
      )}
      {state.ok && <p className="text-[13px] pos">اتحفظ.</p>}

      <div>
        <SubmitButton>حفظ الإعدادات</SubmitButton>
      </div>
    </form>
  );
}
