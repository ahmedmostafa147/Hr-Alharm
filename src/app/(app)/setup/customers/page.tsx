import { BtnLink } from "@/components/btn-link";
import { ScreenIntro } from "@/components/screen-intro";
import { ViewerNote } from "@/components/viewer-note";
import { requireUser } from "@/lib/supabase/server";
import { orThrow } from "@/lib/db";
import { todayISO } from "@/lib/dates";
import { PartyOpeningForm } from "../party-opening-form";
import { saveCustomerOpenings } from "../party-actions";

export const dynamic = "force-dynamic";

export default async function CustomerOpeningsPage() {
  const { supabase, isEditor } = await requireUser();

  const customers =
    orThrow(
      await supabase
        .from("customers")
        .select("id, name")
        .eq("is_active", true)
        .order("name"),
      "العملاء",
    ) ?? [];

  const openings =
    orThrow(
      await supabase
        .from("customer_ledger")
        .select("customer_id")
        .eq("entry_type", "opening_balance")
        .eq("is_voided", false),
      "الأرصدة الافتتاحية",
    ) ?? [];

  const done = new Set(openings.map((o) => o.customer_id));
  const parties = customers.map((c) => ({
    id: c.id,
    name: c.name,
    hasOpening: done.has(c.id),
  }));

  return (
    <div className="grid gap-4">
      <ScreenIntro
        title="أرصدة العملاء الافتتاحية"
        what="قبل ما تبدأ تكتب فواتير في النظام، لازم تدخل اللي على كل عميل النهاردة من دفترك القديم. بعد كده النظام بيمشي لوحده."
        steps={[
          "اطلع اللي على كل وسيط أو محل من دفترك.",
          "راجع الرقم معاه قبل ما تدخله.",
          "بعد المراجعة، ادخل الأرقام هنا واحفظ.",
        ]}
        warning="لو دخلت الرقم غلط، كشف الحساب اللي هيتطبع للعميل هيبقى غلط وهو هيوقّع عليه. النظام بيرفض يسجّل رصيد افتتاحي لعميل ليه واحد مسجّل قبل كده — لو محتاج تعدّل، الغي القديم من كشف الحساب الأول."
      />

      <div className="flex items-center gap-2 flex-wrap">
        <BtnLink href="/settings" className="text-[14px]">
          رجوع
        </BtnLink>
        <h1 className="text-lg font-bold">أرصدة العملاء الافتتاحية</h1>
        <BtnLink href="/setup/suppliers" className="text-[14px] ms-auto">
          أرصدة الموردين
        </BtnLink>
      </div>

      <div className="card p-4 text-[14px]">
        <p className="text-muted">
          اكتب مبالغ موجبة في الخانتين — العمود هو اللي بيحدد الاتجاه. «عليه» =
          فلوس بضاعة خدها ولسه ما دفعش تمنها. «له» = فلوس دفعها مقدّم أو مرتجع
          لسه ما اتخصمش.
        </p>
      </div>

      {parties.length === 0 ? (
        <div className="card p-6 text-center text-[14px]">
          <p className="text-muted mb-3">
            لازم تضيف العملاء الأول قبل ما تدخل أرصدتهم.
          </p>
          {isEditor && (
            <BtnLink variant="primary" href="/customers/new">
              إضافة عميل
            </BtnLink>
          )}
        </div>
      ) : isEditor ? (
        <PartyOpeningForm
          parties={parties}
          today={todayISO()}
          action={saveCustomerOpenings}
          labels={{
            party: "العميل",
            debit: "عليه (مطلوب منه)",
            credit: "له (دافع زيادة)",
            positive: "عليه",
            negative: "له",
          }}
        />
      ) : (
        <ViewerNote what="تسجيل الأرصدة الافتتاحية" />
      )}
    </div>
  );
}
