import { BtnLink } from "@/components/btn-link";
import { requireUser } from "@/lib/supabase/server";
import { orThrow } from "@/lib/db";
import { loadSettings } from "@/lib/settings";
import { ViewerNote } from "@/components/viewer-note";
import { ScreenIntro } from "@/components/screen-intro";
import { WorkOrderForm } from "../work-order-form";
import { todayISO } from "@/lib/dates";

export const dynamic = "force-dynamic";

export default async function NewWorkOrderPage() {
  const { supabase, isEditor } = await requireUser();
  const settings = await loadSettings(supabase);

  // المصنعية مش صنف بيتصنّع — هي بند بيتحط على الفاتورة بس
  const products =
    orThrow(
      await supabase
        .from("product_items")
        .select("id, name, category")
        .eq("is_active", true)
        .neq("category", "مصنعية")
        .order("sort_order"),
      "الأصناف",
    ) ?? [];

  const materials =
    orThrow(
      await supabase
        .from("material_items")
        .select("id, name, category")
        .eq("is_active", true)
        .neq("category", "خدمة")
        .order("sort_order"),
      "الخامات",
    ) ?? [];

  const customers =
    orThrow(
      await supabase
        .from("customers")
        .select("id, name")
        .eq("is_active", true)
        .order("name"),
      "العملاء",
    ) ?? [];

  const suppliers =
    orThrow(
      await supabase
        .from("suppliers")
        .select("id, name")
        .eq("is_active", true)
        .order("name"),
      "الموردين",
    ) ?? [];

  return (
    <div className="grid gap-3">
      <ScreenIntro
        title="أمر تشغيل جديد"
        what="بتحدد المطلوب والكمية والخلطة، والأمر ده هو اللي بيتدّي للفني يشتغل بيه."
        steps={[
          "اختار النوع: إنتاج بخامتنا، ولا تصنيع للغير بخامته، ولا تصنيع عند الغير.",
          "حدّد الصنف المطلوب والكمية والمواصفات للفني.",
          "اكتب الخلطة — الخامات اللي هيسحبها والنسبة بتبان قدامك.",
        ]}
        warning="الخامات مش بتتخصم دلوقتي. بتتخصم لما تصرفها على الأمر بعد ما يفتح."
      />

      <div className="flex items-center gap-2">
        <BtnLink href="/production" className="text-[14px]">
          رجوع
        </BtnLink>
        <h1 className="text-lg font-bold">أمر تشغيل جديد</h1>
      </div>

      {!isEditor ? (
        <div className="card">
          <ViewerNote what="فتح أمر تشغيل" />
        </div>
      ) : (
        <WorkOrderForm
          products={products}
          materials={materials}
          customers={customers}
          suppliers={suppliers}
          today={todayISO()}
          defaultTolerance={settings.delivery_tolerance_percent ?? "10"}
        />
      )}
    </div>
  );
}
