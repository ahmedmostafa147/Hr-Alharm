"use client";

import { useActionState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { Section } from "@/components/section";
import { updateSettings, type FormState } from "./actions";
import { DAY_NAMES, type Settings } from "@/lib/settings";

function Num({
  name,
  label,
  value,
  hint,
  step = "1",
  suffix,
}: {
  name: string;
  label: string;
  value: string;
  hint?: string;
  step?: string;
  /** وحدة القياس جنب الخانة — بتوفّر شرح سطر كامل */
  suffix?: string;
}) {
  return (
    <div>
      <label className="label" htmlFor={name}>
        {label}
      </label>
      <div className="flex items-center gap-2">
        <input
          id={name}
          name={name}
          type="number"
          min="0"
          step={step}
          defaultValue={value}
          className="field num !w-28"
          dir="ltr"
        />
        {suffix && (
          <span className="text-[13px] text-muted shrink-0">{suffix}</span>
        )}
      </div>
      {hint && (
        <p className="text-[12px] text-muted mt-1 leading-relaxed">{hint}</p>
      )}
    </div>
  );
}

function Txt({
  name,
  label,
  value,
  ltr = false,
}: {
  name: string;
  label: string;
  value: string;
  ltr?: boolean;
}) {
  return (
    <div>
      <label className="label" htmlFor={name}>
        {label}
      </label>
      <input
        id={name}
        name={name}
        defaultValue={value}
        className={`field ${ltr ? "num !text-start" : ""}`}
        dir={ltr ? "ltr" : undefined}
      />
    </div>
  );
}

/**
 * الشبكة على div جوّه الـ fieldset مش على الـ fieldset نفسه.
 *
 * الـ legend لما بيبقى ابن مباشر لـ grid بيتحسب خانة في الشبكة،
 * فأول حقل كان بيطلع جنب العنوان بدل ما يبقى تحته — وده اللي كان
 * مخلّي الأقسام باينة متلخبطة.
 */
function Fields({
  legend,
  cols = 2,
  children,
}: {
  legend: string;
  cols?: 1 | 2;
  children: React.ReactNode;
}) {
  return (
    <fieldset>
      <legend className="sr-only">{legend}</legend>
      <div
        className={`grid gap-4 ${cols === 2 ? "sm:grid-cols-2" : ""}`}
      >
        {children}
      </div>
    </fieldset>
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
      <Section
        title="بيانات الشركة"
        hint="بتظهر في ترويسة كشوف الحساب والقسايم والمخالصات. اللي تسيبه فاضي مش هيظهر على الورق."
      >
        <Fields legend="بيانات الشركة" cols={1}>
          <Txt
            name="factory_name"
            label="اسم الشركة"
            value={settings.factory_name}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Txt
              name="company_address"
              label="العنوان"
              value={settings.company_address}
            />
            <Txt
              name="company_phone"
              label="التليفون"
              value={settings.company_phone}
              ltr
            />
            <Txt
              name="company_cr"
              label="السجل التجاري"
              value={settings.company_cr}
              ltr
            />
            <Txt
              name="company_tax"
              label="البطاقة الضريبية"
              value={settings.company_tax}
              ltr
            />
          </div>
        </Fields>
      </Section>

      <Section
        title="قواعد حساب المرتب"
        hint="الأرقام دي هي اللي المرتب بيتحسب بيها. تغييرها بيأثر على الشهور الجاية بس."
      >
        <Fields legend="قواعد حساب المرتب">
          <Num
            name="day_divisor"
            label="المرتب مقسوم على"
            value={settings.day_divisor}
            suffix="يوم"
            hint="قيمة اليوم = الأساسي ÷ الرقم ده"
          />
          <Num
            name="standard_shift_hours"
            label="ساعات الوردية الكاملة"
            value={settings.standard_shift_hours}
            step="0.5"
            suffix="ساعة"
            hint="نص الوردية بيتحسب كنسبة من الرقم ده"
          />
          <Num
            name="standard_working_days"
            label="أيام العمل القياسية في الشهر"
            value={settings.standard_working_days}
            suffix="يوم"
            hint="بتحوّل البدلات اليومية لقيمة شهرية في حساب السقف"
          />
          <Num
            name="advance_cap_percent"
            label="سقف السلفة"
            value={settings.advance_cap_percent}
            suffix="% من إجمالي المرتب"
            hint="تحذيري مش مانع"
          />
          <Num
            name="absence_excused_days"
            label="خصم الغياب بإذن"
            value={settings.absence_excused_days}
            step="0.5"
            suffix="يوم"
          />
          <Num
            name="absence_unexcused_days"
            label="خصم الغياب بدون إذن"
            value={settings.absence_unexcused_days}
            step="0.5"
            suffix="يوم"
          />
        </Fields>
      </Section>

      <Section
        title="أيام الراحة الأسبوعية"
        hint="الأيام دي مش بتتحسب غياب في شبكة الحضور."
      >
        <fieldset>
          <legend className="sr-only">أيام الراحة الأسبوعية</legend>
          <input type="hidden" name="rest_days_present" value="1" />
          <div className="flex flex-wrap gap-x-5 gap-y-3">
            {DAY_NAMES.map((day, i) => (
              <label
                key={day}
                className="flex items-center gap-2 text-[14px] cursor-pointer"
              >
                <input
                  type="checkbox"
                  name="weekly_rest_days"
                  value={String(i)}
                  defaultChecked={restDays.includes(String(i))}
                  className="w-4 h-4"
                />
                {day}
              </label>
            ))}
          </div>
        </fieldset>
      </Section>

      <Section title="حساب الإضافي">
        <Fields legend="حساب الإضافي">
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
            label="سعر ساعة الإضافي الثابت"
            value={settings.overtime_fixed_rate}
            suffix="قرش"
            hint="بيتستخدم لو اخترت «سعر ثابت». ٣٧٥٠ = ٣٧.٥٠ جنيه"
          />
        </Fields>
      </Section>

      <Section
        title="حدود التشغيل"
        hint="الرقمين دول بيطلّعوا تحذير بس — مابيمنعوش التسجيل. الهالك بيختلف حسب المكن والخامة، والتفاوت حسب اتفاقك مع العميل."
      >
        <Fields legend="حدود التشغيل">
          <Num
            name="max_waste_percent"
            label="الهالك المسموح"
            value={settings.max_waste_percent}
            suffix="% من المصروف"
            hint="لو الهالك في تشغيلة عدّى النسبة دي، بيظهر تحذير قبل التسجيل"
          />
          <Num
            name="delivery_tolerance_percent"
            label="تفاوت التسليم"
            value={settings.delivery_tolerance_percent}
            suffix="%"
            hint="الافتراضي لأوامر التشغيل الجديدة. الناتج اللي بره الحدود بيتحذّر منه"
          />
        </Fields>
      </Section>

      <Section
        title="مصاريف الشهر"
        hint="المرتبات والكهربا والإيجار وأي مصاريف بتدفعها للمصنع كله. منها البرنامج بيحسب نصيب الكيلو الواحد."
      >
        <Fields legend="مصاريف الشهر" cols={1}>
          <Num
            name="monthly_overhead"
            label="إجمالي مصاريف الشهر غير الخامات"
            value={settings.monthly_overhead}
            suffix="قرش (١٠٠ = جنيه)"
            hint="مثال: ٦٠ ألف جنيه تتكتب ٦٠٠٠٠٠٠. سيبها صفر لو مش عارفها — البرنامج ساعتها مش هيحسب نصيب الكيلو أصلاً بدل ما يطلّع رقم من عدم."
          />
          <p className="text-[12px] text-muted leading-relaxed">
            الرقم ده بيتقسم على الكيلوهات اللي طلعت تام في الشهر، والناتج
            بيتحمّل على كل أمر تشغيل بقد اللي طلع منه. القسمة دي تقريبية عن
            قصد — الماكينة اللي بتاكل كهربا أكتر المفروض تتحمّل أكتر، بس ده
            محتاج عدّاد على كل ماكينة.
          </p>
        </Fields>
      </Section>

      {/*
       * شريط الحفظ ملزوق تحت: الصفحة بقت أطول من الشاشة، ومن غير كده
       * الواحد يعدّل حاجة فوق ويسيب الصفحة من غير ما يحفظ.
       */}
      <div className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] lg:bottom-3 z-10">
        <div className="card bg-bg px-4 py-3 flex items-center gap-3 flex-wrap shadow-sm">
          <SubmitButton>حفظ الإعدادات</SubmitButton>
          {state.error ? (
            <p role="alert" className="text-[13px] neg">
              {state.error}
            </p>
          ) : state.ok ? (
            <p className="text-[13px] pos">اتحفظ.</p>
          ) : (
            <p className="text-[13px] text-muted">
              التعديل مابيتحفظش غير لما تدوس هنا.
            </p>
          )}
        </div>
      </div>
    </form>
  );
}
