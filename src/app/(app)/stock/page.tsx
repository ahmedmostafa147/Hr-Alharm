import Link from "next/link";
import { requireUser } from "@/lib/supabase/server";
import { orThrow } from "@/lib/db";
import { ScreenIntro } from "@/components/screen-intro";
import { formatDate } from "@/lib/dates";

export const dynamic = "force-dynamic";

const MOVE_LABEL: Record<string, string> = {
  opening: "رصيد افتتاحي",
  purchase_in: "شراء",
  purchase_return_out: "مرتجع مشتريات",
  issue_to_order: "صرف على أمر",
  production_in: "إنتاج داخل",
  production_out: "دخل مرحلة",
  waste_in: "هالك",
  rework_out: "راح إعادة تصنيع",
  rework_in: "رجع من إعادة تصنيع",
  sale_out: "بيع",
  sale_return_in: "مرتجع مبيعات",
  adjustment: "تسوية جرد",
  third_party_in: "استلام بضاعة الغير",
  third_party_out: "تسليم بضاعة الغير",
};

export default async function StockPage(props: {
  searchParams: Promise<{ show?: string }>;
}) {
  const { show } = await props.searchParams;
  const showThirdParty = show === "third_party";

  const { supabase } = await requireUser();

  const balances =
    orThrow(
      await supabase
        .from("stock_balances")
        .select("item_kind, item_id, item_name, category, balance_kg, is_third_party")
        .eq("is_third_party", showThirdParty),
      "أرصدة المخزن",
    ) ?? [];

  const moves =
    orThrow(
      await supabase
        .from("stock_movements")
        .select(
          "id, movement_type, quantity_kg, movement_date, description, is_voided, is_third_party, material_items(name), product_items(name)",
        )
        .order("movement_date", { ascending: false })
        .order("recorded_at", { ascending: false })
        .limit(50),
      "حركات المخزن",
    ) ?? [];

  const materials = balances.filter((b) => b.item_kind === "material");
  const products = balances.filter((b) => b.item_kind === "product");

  const section = (title: string, rows: typeof balances) =>
    rows.length === 0 ? null : (
      <section className="card overflow-hidden">
        <h2 className="text-[13px] font-semibold text-muted px-3 py-2 border-b border-line">
          {title}
        </h2>
        <div className="overflow-x-auto">
          <table className="tbl">
            <thead>
              <tr>
                <th>الصنف</th>
                <th className="w-28">النوع</th>
                <th className="w-32">الرصيد (كيلو)</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((b) => {
                const v = Number(b.balance_kg ?? 0);
                return (
                  <tr key={`${b.item_kind}-${b.item_id}`}>
                    <td className="font-medium">{b.item_name}</td>
                    <td className="text-[13px] text-muted">{b.category}</td>
                    <td className={`num ${v < 0 ? "neg" : ""}`}>{v}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    );

  return (
    <div className="grid gap-3">
      <ScreenIntro
        title="المخزن"
        what="رصيد كل خامة وكل منتج على الورق. الرصيد = مجموع الحركات، مش رقم متكتوب بالإيد."
        warning="الورق ده لازم يطابق الفعلي. لو في فرق، يبقى إما في سرقة أو بضاعة طلعت بالغلط أو تسجيل مش مظبوط — والجرد هو اللي بيكشفه."
      />

      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h1 className="text-lg font-bold">
          {showThirdParty ? "بضاعة الغير عندنا" : "المخزن"}
        </h1>
        <div className="flex gap-2">
          <Link
            href={showThirdParty ? "/stock" : "/stock?show=third_party"}
            className="btn text-[14px]"
          >
            {showThirdParty ? "بضاعتنا" : "بضاعة الغير"}
          </Link>
          <Link href="/stock/count" className="btn text-[14px]">
            الجرد
          </Link>
          <Link href="/stock/third-party" className="btn text-[14px]">
            استلام بضاعة الغير
          </Link>
        </div>
      </div>

      {showThirdParty && (
        <p className="card p-3 text-[13px] text-muted">
          دي خامات وبكر مصانع تانية موجودين عندنا للتصنيع. بيتعدّوا في الجرد
          لأنهم فعلاً في الحوش، بس مش بيدخلوا تكلفتنا ولا قيمة مخزوننا ولا
          بيتباعوا.
        </p>
      )}

      {balances.length === 0 ? (
        <div className="card p-6 text-center text-muted text-[14px]">
          مفيش أي حركة مخزن لسه.
        </div>
      ) : (
        <>
          {section("الخامات", materials)}
          {section("المنتجات والبكر والهالك", products)}
        </>
      )}

      <section className="card overflow-hidden">
        <h2 className="text-[13px] font-semibold text-muted px-3 py-2 border-b border-line">
          آخر الحركات
        </h2>
        {moves.length === 0 ? (
          <p className="p-4 text-center text-muted text-[14px]">
            مفيش حركات لسه.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead>
                <tr>
                  <th className="w-28">التاريخ</th>
                  <th>الصنف</th>
                  <th className="w-32">النوع</th>
                  <th>البيان</th>
                  <th className="w-24">كيلو</th>
                </tr>
              </thead>
              <tbody>
                {moves.map((m) => {
                  const v = Number(m.quantity_kg);
                  return (
                    <tr key={m.id} className={m.is_voided ? "voided" : ""}>
                      <td className="num !text-start">
                        {formatDate(m.movement_date)}
                      </td>
                      <td className="text-[14px]">
                        {m.material_items?.name ?? m.product_items?.name ?? "—"}
                        {m.is_third_party && (
                          <span className="text-[12px] text-gold block">
                            بضاعة الغير
                          </span>
                        )}
                      </td>
                      <td className="text-[13px]">
                        {MOVE_LABEL[m.movement_type] ?? m.movement_type}
                      </td>
                      <td className="text-[13px] text-muted">
                        {m.description ?? "—"}
                      </td>
                      <td className={`num ${v < 0 ? "neg" : "pos"}`}>
                        {v > 0 ? `+${v}` : v}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p className="text-[13px] text-muted">
        آخر ٥٠ حركة. الحركات الملغية بتفضل ظاهرة مشطوبة ومش داخلة في الرصيد.
      </p>
    </div>
  );
}
