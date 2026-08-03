import { BtnLink } from "@/components/btn-link";
import { ScreenIntro } from "@/components/screen-intro";
import { ViewerNote } from "@/components/viewer-note";
import { requireUser } from "@/lib/supabase/server";
import { orThrow } from "@/lib/db";
import { todayISO } from "@/lib/dates";
import { PartyOpeningForm } from "../party-opening-form";
import { saveSupplierOpenings } from "../party-actions";

export const dynamic = "force-dynamic";

export default async function SupplierOpeningsPage() {
  const { supabase, isEditor } = await requireUser();

  const suppliers =
    orThrow(
      await supabase
        .from("suppliers")
        .select("id, name")
        .eq("is_active", true)
        .order("name"),
      "الموردين",
    ) ?? [];

  const openings =
    orThrow(
      await supabase
        .from("supplier_ledger")
        .select("supplier_id")
        .eq("entry_type", "opening_balance")
        .eq("is_voided", false),
      "الأرصدة الافتتاحية",
    ) ?? [];

  const done = new Set(openings.map((o) => o.supplier_id));
  const parties = suppliers.map((s) => ({
    id: s.id,
    name: s.name,
    hasOpening: done.has(s.id),
  }));

  return (
    <div className="grid gap-4">
      <ScreenIntro
        title="أرصدة الموردين الافتتاحية"
        what="قبل ما تبدأ تسجّل فواتير شراء، لازم تدخل اللي علينا لكل مورد النهاردة من دفترك القديم."
        steps={[
          "اطلع اللي علينا لكل مورد من دفترك.",
          "راجع الرقم معاه قبل ما تدخله.",
          "بعد المراجعة، ادخل الأرقام هنا واحفظ.",
        ]}
        warning="لو دخلت الرقم غلط، حساب المورد هيبقى غلط من أول يوم وهتدفع له ناقص أو زيادة. النظام بيرفض يسجّل رصيد افتتاحي لمورد ليه واحد مسجّل قبل كده — لو محتاج تعدّل، الغي القديم من كشف الحساب الأول."
      />

      <div className="flex items-center gap-2 flex-wrap">
        <BtnLink href="/settings" className="text-[14px]">
          رجوع
        </BtnLink>
        <h1 className="text-lg font-bold">أرصدة الموردين الافتتاحية</h1>
        <BtnLink href="/setup/customers" className="text-[14px] ms-auto">
          أرصدة العملاء
        </BtnLink>
      </div>

      <div className="card p-4 text-[14px]">
        <p className="text-muted">
          اكتب مبالغ موجبة في الخانتين — العمود هو اللي بيحدد الاتجاه. «علينا» =
          بضاعة خدناها ولسه ما دفعناش تمنها. «لينا» = فلوس دفعناها مقدّم أو
          مرتجع لسه ما اتخصمش.
        </p>
      </div>

      {parties.length === 0 ? (
        <div className="card p-6 text-center text-[14px]">
          <p className="text-muted mb-3">
            لازم تضيف الموردين الأول قبل ما تدخل أرصدتهم.
          </p>
          {isEditor && (
            <BtnLink variant="primary" href="/suppliers/new">
              إضافة مورد
            </BtnLink>
          )}
        </div>
      ) : isEditor ? (
        <PartyOpeningForm
          parties={parties}
          today={todayISO()}
          action={saveSupplierOpenings}
          labels={{
            party: "المورد",
            debit: "علينا له",
            credit: "لينا عنده",
            positive: "علينا",
            negative: "لينا",
          }}
        />
      ) : (
        <ViewerNote what="تسجيل الأرصدة الافتتاحية" />
      )}
    </div>
  );
}
