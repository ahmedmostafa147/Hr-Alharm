import { BtnLink } from "@/components/btn-link";
import { requireUser } from "@/lib/supabase/server";
import { orThrow } from "@/lib/db";
import { ScreenIntro } from "@/components/screen-intro";
import { ViewerNote } from "@/components/viewer-note";
import { formatDate, todayISO } from "@/lib/dates";
import { ReceiptForm, type PickItem } from "./receipt-form";

export const dynamic = "force-dynamic";

export default async function ThirdPartyPage() {
  const { supabase, isEditor } = await requireUser();

  const [materials, products, customers, balances, moves] = await Promise.all([
    supabase
      .from("material_items")
      .select("id, name")
      .eq("is_active", true)
      .order("name"),
    supabase
      .from("product_items")
      .select("id, name")
      .eq("is_active", true)
      .neq("category", "مصنعية")
      .order("name"),
    supabase
      .from("customers")
      .select("id, name")
      .eq("is_active", true)
      .order("name"),
    supabase
      .from("stock_balances")
      .select("item_id, item_name, balance_kg")
      .eq("is_third_party", true),
    supabase
      .from("stock_movements")
      .select(
        "id, movement_type, quantity_kg, movement_date, description, is_voided, material_items(name), product_items(name)",
      )
      .eq("is_third_party", true)
      .in("movement_type", ["third_party_in", "third_party_out"])
      .order("movement_date", { ascending: false })
      .order("recorded_at", { ascending: false })
      .limit(30),
  ]);

  const materialList: PickItem[] = (
    orThrow(materials, "الخامات") ?? []
  ).map((m) => ({ id: m.id, name: m.name, kind: "material" }));

  const productList: PickItem[] = (
    orThrow(products, "المنتجات") ?? []
  ).map((p) => ({ id: p.id, name: p.name, kind: "product" }));

  const held = (orThrow(balances, "أرصدة بضاعة الغير") ?? []).filter(
    (b) => Number(b.balance_kg ?? 0) !== 0,
  );
  const history = orThrow(moves, "حركات بضاعة الغير") ?? [];

  return (
    <div className="grid gap-3">
      <ScreenIntro
        title="بضاعة الغير"
        what="زميل بيجيب بكر أو خامة عشان تصنّعها له، وبترجع له بعد ما تخلص. من هنا بتسجّل الاستلام والتسليم."
        warning="البضاعة دي أمانة عندك — بتتعدّ في الجرد لأنها في الحوش فعلاً، بس مالهاش تكلفة عندك ومابتدخلش قيمة مخزونك ولا بتتباع. لو اتخلطت ببضاعتك، الجرد والتكلفة الاتنين يطلعوا غلط."
      />

      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h1 className="text-lg font-bold">بضاعة الغير</h1>
        <div className="flex gap-2">
          <BtnLink href="/stock?show=third_party" className="text-[14px]">
            أرصدتها
          </BtnLink>
          <BtnLink href="/stock" className="text-[14px]">
            المخزن
          </BtnLink>
        </div>
      </div>

      {isEditor ? (
        <ReceiptForm
          today={todayISO()}
          materials={materialList}
          products={productList}
          customers={orThrow(customers, "العملاء") ?? []}
        />
      ) : (
        <div className="card">
          <ViewerNote what="تسجيل استلام وتسليم بضاعة الغير" />
        </div>
      )}

      <section className="card overflow-hidden">
        <h2 className="text-[13px] font-semibold text-muted px-3 py-2 border-b border-line">
          اللي عندك دلوقتي
        </h2>
        {held.length === 0 ? (
          <p className="p-4 text-center text-muted text-[14px]">
            مفيش بضاعة غير عندك دلوقتي.
          </p>
        ) : (
          <table className="tbl">
            <tbody>
              {held.map((b) => {
                const v = Number(b.balance_kg ?? 0);
                return (
                  <tr key={b.item_id}>
                    <td className="font-medium text-[14px]">{b.item_name}</td>
                    <td className={`num w-32 ${v < 0 ? "neg" : ""}`}>
                      {v} كيلو
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      <section className="card overflow-hidden">
        <h2 className="text-[13px] font-semibold text-muted px-3 py-2 border-b border-line">
          آخر الاستلامات والتسليمات
        </h2>
        {history.length === 0 ? (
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
                  <th className="w-24">الحركة</th>
                  <th>البيان</th>
                  <th className="w-24">كيلو</th>
                </tr>
              </thead>
              <tbody>
                {history.map((m) => {
                  const v = Number(m.quantity_kg);
                  return (
                    <tr key={m.id} className={m.is_voided ? "voided" : ""}>
                      <td className="num !text-start">
                        {formatDate(m.movement_date)}
                      </td>
                      <td className="text-[14px]">
                        {m.material_items?.name ?? m.product_items?.name ?? "—"}
                      </td>
                      <td className="text-[13px]">
                        {m.movement_type === "third_party_in"
                          ? "استلام"
                          : "تسليم"}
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
    </div>
  );
}
