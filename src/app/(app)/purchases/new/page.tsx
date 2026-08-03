import { BtnLink } from "@/components/btn-link";
import { requireUser } from "@/lib/supabase/server";
import { orThrow } from "@/lib/db";
import { loadSettings } from "@/lib/settings";
import { ViewerNote } from "@/components/viewer-note";
import { ScreenIntro } from "@/components/screen-intro";
import { PurchaseForm } from "../purchase-form";
import { todayISO } from "@/lib/dates";

export const dynamic = "force-dynamic";

export default async function NewPurchasePage(props: {
  searchParams: Promise<{ supplier?: string }>;
}) {
  const { supplier } = await props.searchParams;
  const { supabase, isEditor } = await requireUser();
  const settings = await loadSettings(supabase);

  const suppliers =
    orThrow(
      await supabase
        .from("suppliers")
        .select("id, name, is_vat")
        .eq("is_active", true)
        .order("name"),
      "الموردين",
    ) ?? [];

  const materials =
    orThrow(
      await supabase
        .from("material_items")
        .select("id, name, category")
        .eq("is_active", true)
        .order("sort_order"),
      "الخامات",
    ) ?? [];

  return (
    <div className="grid gap-3">
      <ScreenIntro
        title="فاتورة شراء جديدة"
        what="اللي اشتريته من مورد. اختار المورد، وضيف سطر لكل خامة. الكمية بالكيلو والسعر بتكتبه أنت."
        steps={[
          "اختار المورد — الضريبة بتتحدد منه لوحدها.",
          "اكتب رقم فاتورته لو مكتوب عليها، عشان تقدر تطابق معاه بعدين.",
          "لكل سطر: اختار الخامة، واكتب البيان والكمية والسعر.",
          "الإجمالي بيتحسب قدامك. لما تطمن، احفظ.",
        ]}
        warning="بمجرد ما تحفظ، الفاتورة بتتقيد على حسابك عند المورد على طول. لو غلطت، الغيها بسبب — مش بتتمسح."
      />

      <div className="flex items-center gap-2">
        <BtnLink href="/purchases" className="text-[14px]">
          رجوع
        </BtnLink>
        <h1 className="text-lg font-bold">فاتورة شراء جديدة</h1>
      </div>

      {!isEditor ? (
        <div className="card">
          <ViewerNote what="تسجيل فاتورة شراء" />
        </div>
      ) : suppliers.length === 0 ? (
        <div className="card p-6 text-center text-[14px]">
          <p className="text-muted mb-3">لازم تضيف مورد الأول.</p>
          <BtnLink variant="primary" href="/suppliers/new" className="text-[14px]">
            إضافة مورد
          </BtnLink>
        </div>
      ) : (
        <PurchaseForm
          suppliers={suppliers}
          materials={materials}
          today={todayISO()}
          vatRate={settings.vat_rate ?? "14"}
          defaultSupplier={supplier}
        />
      )}
    </div>
  );
}
