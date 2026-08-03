import Link from "next/link";
import { ScreenIntro } from "@/components/screen-intro";
import { ViewerNote } from "@/components/viewer-note";
import { requireUser } from "@/lib/supabase/server";
import { orThrow } from "@/lib/db";
import { todayISO } from "@/lib/dates";
import { StockOpeningForm, type OpeningItem } from "./stock-opening-form";

export const dynamic = "force-dynamic";

export default async function StockSetupPage(props: {
  searchParams: Promise<{ show?: string }>;
}) {
  const { show } = await props.searchParams;
  const isThirdParty = show === "third_party";

  const { supabase, isEditor } = await requireUser();

  const [materials, products, openings] = await Promise.all([
    supabase
      .from("material_items")
      .select("id, name, category")
      .eq("is_active", true)
      .order("name"),
    supabase
      .from("product_items")
      .select("id, name, category")
      .eq("is_active", true)
      .order("name"),
    supabase
      .from("stock_movements")
      .select("material_id, product_item_id")
      .eq("movement_type", "opening")
      .eq("is_voided", false)
      .eq("is_third_party", isThirdParty),
  ]);

  const done = new Set(
    orThrow(openings, "الأرصدة الافتتاحية المسجّلة")?.map(
      (o) => o.material_id ?? o.product_item_id,
    ) ?? [],
  );

  const materialRows: OpeningItem[] = (
    orThrow(materials, "الخامات") ?? []
  ).map((m) => ({
    id: m.id,
    name: m.name,
    category: m.category ?? "",
    kind: "material",
    hasOpening: done.has(m.id),
  }));

  const productRows: OpeningItem[] = (
    orThrow(products, "المنتجات") ?? []
  ).map((p) => ({
    id: p.id,
    name: p.name,
    category: p.category ?? "",
    kind: "product",
    hasOpening: done.has(p.id),
  }));

  const remaining = [...materialRows, ...productRows].filter(
    (r) => !r.hasOpening,
  ).length;

  return (
    <div className="grid gap-4">
      <ScreenIntro
        title="الرصيد الافتتاحي للمخزن"
        what="اللي في الحوش فعلاً يوم ما تبدأ تستخدم النظام: كل خامة بكام كيلو وبكام تكلفة الكيلو، وكل منتج تام أو بكر بكام كيلو."
        steps={[
          "اعمل جرد فعلي للحوش كله قبل ما تدخل أي رقم هنا.",
          "للخامات، هات تكلفة الكيلو من آخر فاتورة شراء ليها.",
          "ادخل الأرقام واحفظ — مرة واحدة بس لكل صنف.",
        ]}
        warning="من غير الخطوة دي المخزن بيبدأ من صفر وفي الحوش بضاعة. أول صرف هيطلّع الرصيد سالب، وتكلفة أوامر التشغيل هتتحسب على خامة «مش موجودة»، وأول جرد هيبقى كله فروق. والنظام بيرفض يسجّل رصيد افتتاحي لصنف ليه واحد مسجّل قبل كده — لو الرقم غلط، الغي الحركة القديمة من المخزن الأول."
      />

      <div className="flex items-center gap-2 flex-wrap">
        <Link href="/settings" className="btn text-[14px]">
          رجوع
        </Link>
        <h1 className="text-lg font-bold">
          {isThirdParty ? "رصيد افتتاحي — بضاعة الغير" : "الرصيد الافتتاحي للمخزن"}
        </h1>
        <Link
          href={isThirdParty ? "/setup/stock" : "/setup/stock?show=third_party"}
          className="btn text-[14px] ms-auto"
        >
          {isThirdParty ? "بضاعتنا" : "بضاعة الغير"}
        </Link>
      </div>

      {isThirdParty && (
        <p className="card p-3 text-[13px] text-muted">
          خامات وبكر مصانع تانية موجودين عندك للتصنيع. بيتسجلوا هنا عشان
          يتعدّوا في الجرد ويتصرفوا على أوامر التصنيع للغير — بس مالهمش
          تكلفة عندك ومابيدخلوش قيمة مخزونك.
        </p>
      )}

      {!isEditor ? (
        <ViewerNote what="تسجيل الأرصدة الافتتاحية" />
      ) : remaining === 0 ? (
        <div className="card p-6 text-center grid gap-3">
          <p className="text-[15px] font-semibold">
            كل الأصناف ليها رصيد افتتاحي مسجّل.
          </p>
          <p className="text-[13px] text-muted">
            الخطوة دي بتتعمل مرة واحدة بس. أي تعديل بعد كده بيبقى من الجرد.
          </p>
          <div className="flex gap-2 justify-center flex-wrap">
            <Link href="/stock" className="btn text-[14px]">
              المخزن
            </Link>
            <Link href="/stock/count" className="btn text-[14px]">
              الجرد
            </Link>
          </div>
        </div>
      ) : (
        <StockOpeningForm
          today={todayISO()}
          isThirdParty={isThirdParty}
          materials={materialRows}
          products={productRows}
        />
      )}
    </div>
  );
}
