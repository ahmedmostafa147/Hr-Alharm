import { BtnLink } from "@/components/btn-link";
import { ScreenIntro } from "@/components/screen-intro";
import { ViewerNote } from "@/components/viewer-note";
import { requireUser } from "@/lib/supabase/server";
import {
  loadComponentTypes,
  ACCRUAL_LABEL,
  ACCRUAL_UNIT,
} from "@/lib/employees";
import { toggleComponentType } from "../actions";
import { ComponentTypeForm } from "./component-type-form";

export const dynamic = "force-dynamic";

export default async function ComponentTypesPage() {
  const { supabase, isEditor } = await requireUser();

  const [active, all] = await Promise.all([
    loadComponentTypes(supabase, false),
    loadComponentTypes(supabase, true),
  ]);
  const activeIds = new Set(active.map((t) => t.id));
  const inactive = all.filter((t) => !activeIds.has(t.id));

  return (
    <div className="grid gap-4 max-w-3xl">
      <ScreenIntro
        title="مكوّنات المرتب"
        what="المرتب مش رقم واحد — هو مجموع مكوّنات (أساسي، بدل وجبة، بدل انتقال…). هنا بتحدّد المكوّنات اللي عندك في المصنع، وبعدين بتدّي لكل عامل قيمته في ملفه."
        steps={[
          "لكل مكوّن بتحدّد: بيتحسب شهري ثابت ولا بيوم الحضور؟",
          "وبتحدّد هل بيتحسب ضمن سقف السلفة ولا لأ.",
          "المكوّن اللي مابقتش بتستعمله عطّله — ماتمسحوش عشان الشهور القديمة تفضل صح.",
        ]}
      />
      <div className="flex items-center gap-2">
        <BtnLink href="/settings" className="text-[14px]">
          رجوع
        </BtnLink>
        <h1 className="text-lg font-bold">مكوّنات المرتب</h1>
      </div>

      <div className="card p-3 text-[13px] text-muted">
        <p className="mb-1">
          <span className="font-semibold text-ink">شهري ثابت</span> — بياخده
          العامل كامل بغض النظر عن أيام حضوره (والأساسي بس هو اللي بيتخصم منه
          الغياب).
        </p>
        <p>
          <span className="font-semibold text-ink">بيوم الحضور</span> — بيتحسب
          بعدد الأيام اللي حضرها فعلاً. اللي مجاش مااخدش بدل انتقالات ولا وجبة.
        </p>
      </div>

      <section className="card overflow-hidden">
        <h2 className="text-[13px] font-semibold text-muted px-3 py-2 border-b border-line">
          المكوّنات المفعّلة
        </h2>
        <div className="overflow-x-auto">
          <table className="tbl">
            <thead>
              <tr>
                <th>الاسم</th>
                <th>قاعدة الاستحقاق</th>
                <th>الوحدة</th>
                <th>الأساسي</th>
                <th>في حساب السقف</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {active.map((t) => (
                <tr key={t.id}>
                  <td className="font-medium">{t.name}</td>
                  <td className="text-muted">{ACCRUAL_LABEL[t.accrual]}</td>
                  <td className="text-muted text-[13px]">
                    {ACCRUAL_UNIT[t.accrual]}
                  </td>
                  <td>{t.isBasic ? "نعم" : "—"}</td>
                  <td>{t.countsTowardAdvanceCap ? "نعم" : "لأ"}</td>
                  <td className="w-24">
                    {isEditor && (
                      <form action={toggleComponentType}>
                        <input type="hidden" name="id" value={t.id} />
                        <input type="hidden" name="active" value="false" />
                        <button
                          className="btn !px-2 !py-0.5 text-[13px]"
                          type="submit"
                          disabled={t.isBasic}
                          title={
                            t.isBasic
                              ? "ماينفعش تعطّل الأساسي"
                              : "تعطيل المكوّن"
                          }
                        >
                          تعطيل
                        </button>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {inactive.length > 0 && (
        <section className="card overflow-hidden">
          <h2 className="text-[13px] font-semibold text-muted px-3 py-2 border-b border-line">
            معطّلة
          </h2>
          <table className="tbl">
            <tbody>
              {inactive.map((t) => (
                <tr key={t.id}>
                  <td className="text-muted">{t.name}</td>
                  <td className="text-muted">{ACCRUAL_LABEL[t.accrual]}</td>
                  <td className="w-24">
                    {isEditor && (
                      <form action={toggleComponentType}>
                        <input type="hidden" name="id" value={t.id} />
                        <input type="hidden" name="active" value="true" />
                        <button
                          className="btn !px-2 !py-0.5 text-[13px]"
                          type="submit"
                        >
                          تفعيل
                        </button>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <section className="card p-4">
        <h2 className="text-[13px] font-semibold text-muted mb-3">
          إضافة مكوّن جديد
        </h2>
        {isEditor ? (
          <ComponentTypeForm nextSortOrder={all.length + 1} />
        ) : (
          <ViewerNote what="إضافة مكوّن مرتب" />
        )}
      </section>
    </div>
  );
}
