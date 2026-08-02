import Link from "next/link";
import { ScreenIntro } from "@/components/screen-intro";
import { ViewerNote } from "@/components/viewer-note";
import { requireUser } from "@/lib/supabase/server";
import { todayISO } from "@/lib/dates";
import { OpeningBalancesForm } from "./opening-balances-form";

export const dynamic = "force-dynamic";

export default async function SetupPage() {
  const { supabase, isEditor } = await requireUser();

  const [{ data: employees }, { data: openings }] = await Promise.all([
    supabase
      .from("employees")
      .select("id, name")
      .eq("is_active", true)
      .order("name"),
    supabase
      .from("ledger_entries")
      .select("employee_id")
      .eq("entry_type", "opening_balance")
      .eq("is_voided", false),
  ]);

  const withOpening = new Set((openings ?? []).map((o) => o.employee_id));
  const rows = (employees ?? []).map((e) => ({
    id: e.id,
    name: e.name,
    hasOpening: withOpening.has(e.id),
  }));

  return (
    <div className="grid gap-4">
      <ScreenIntro
        title="الأرصدة الافتتاحية"
        what="قبل ما تبدأ تستخدم النظام، لازم تدخل رصيد كل عامل النهاردة: هو ليه فلوس عندك ولا عليه فلوس ليك. بعد كده النظام بيمشي لوحده."
        steps={[
          "اطلع رصيد كل عامل من دفترك القديم.",
          "اعرض الأرقام على كل عامل وخلّيه يوقّع عليها على ورق.",
          "بعد التوقيع بس، ادخل الأرقام هنا واحفظ.",
        ]}
        warning="دي أخطر خطوة في النظام كله. لو دخلت رقم غلط هنا، كل الحسابات بعد كده هتبني عليه ومحدش هيكتشف غير بعد شهور. النظام بيرفض يسجّل رصيد افتتاحي لعامل ليه واحد مسجّل قبل كده — لو محتاج تعدّل، الغي القديم من كشف الحساب الأول."
      />
      <div className="flex items-center gap-2">
        <Link href="/settings" className="btn text-[14px]">
          رجوع
        </Link>
        <h1 className="text-lg font-bold">الأرصدة الافتتاحية</h1>
      </div>

      <div className="card p-4 text-[14px]">
        <p className="font-semibold mb-2">دي أخطر خطوة في النظام كله.</p>
        <p className="text-muted mb-2">
          قبل ما تستخدم النظام، المصنع غالبًا ماسك فلوس لبعض العمال، وبعضهم
          عليهم سلف. الأرقام دي لازم تتسجل هنا مرة واحدة عشان الحسابات تبدأ صح —
          من غيرها كل الأرصدة هتبدأ من صفر والنظام هيبقى غلط من أول يوم.
        </p>
        <p className="text-muted">
          اكتب مبالغ موجبة في الخانتين — العمود هو اللي بيحدد الاتجاه. لو العامل
          ماسك ليه فلوس وعليه سلفة في نفس الوقت، اكتب الاتنين والنظام هيحسب
          الصافي.
        </p>
      </div>

      {rows.length === 0 ? (
        <div className="card p-6 text-center text-[14px]">
          <p className="text-muted mb-3">
            لازم تضيف الموظفين الأول قبل ما تدخل أرصدتهم.
          </p>
          {isEditor && (
            <Link href="/employees/new" className="btn btn-primary">
              إضافة موظف
            </Link>
          )}
        </div>
      ) : isEditor ? (
        <OpeningBalancesForm employees={rows} today={todayISO()} />
      ) : (
        <ViewerNote what="تسجيل الأرصدة الافتتاحية" />
      )}
    </div>
  );
}
