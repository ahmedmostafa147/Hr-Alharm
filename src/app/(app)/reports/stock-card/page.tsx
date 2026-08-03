import { BtnLink } from "@/components/btn-link";
import { requireUser } from "@/lib/supabase/server";
import { orThrow } from "@/lib/db";
import { loadSettings } from "@/lib/settings";
import { PrintButton } from "@/components/print-button";
import { PrintHeader } from "@/components/print-header";
import { ScreenIntro } from "@/components/screen-intro";
import { docRef } from "@/lib/doc-ref";
import { monthLabel, monthRange, formatDate } from "@/lib/dates";
import { MONTH_NAMES } from "@/lib/settings";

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

const kg = (n: number) => n.toLocaleString("ar-EG", { maximumFractionDigits: 3 });

export default async function StockCardReport(props: {
  searchParams: Promise<{
    item?: string;
    year?: string;
    month?: string;
    show?: string;
  }>;
}) {
  const sp = await props.searchParams;
  const now = new Date();
  const year = Number(sp.year) || now.getFullYear();
  const month = Number(sp.month) || now.getMonth() + 1;
  const isThirdParty = sp.show === "third_party";
  const itemId = sp.item ?? "";

  const { supabase } = await requireUser();
  const settings = await loadSettings(supabase);
  const { start, end } = monthRange(year, month);

  const [materials, products] = await Promise.all([
    supabase
      .from("material_items")
      .select("id, name")
      .eq("is_active", true)
      .order("name"),
    supabase
      .from("product_items")
      .select("id, name")
      .eq("is_active", true)
      .order("name"),
  ]);

  const materialList = orThrow(materials, "الخامات") ?? [];
  const productList = orThrow(products, "المنتجات") ?? [];
  const isMaterial = materialList.some((m) => m.id === itemId);
  const itemName =
    materialList.find((m) => m.id === itemId)?.name ??
    productList.find((p) => p.id === itemId)?.name ??
    "";

  // الرصيد قبل الفترة عشان الكشف يبدأ من رقم صح مش من صفر
  let openingKg = 0;
  let moves: {
    id: string;
    movement_date: string;
    movement_type: string;
    quantity_kg: number;
    description: string | null;
    is_voided: boolean;
    orderNumber: number | null;
  }[] = [];

  if (itemId) {
    const column = isMaterial ? "material_id" : "product_item_id";

    const [beforeRes, periodRes] = await Promise.all([
      supabase
        .from("stock_movements")
        .select("quantity_kg")
        .eq(column, itemId)
        .eq("is_third_party", isThirdParty)
        .eq("is_voided", false)
        .lt("movement_date", start),
      supabase
        .from("stock_movements")
        .select(
          "id, movement_date, movement_type, quantity_kg, description, is_voided, work_orders(number)",
        )
        .eq(column, itemId)
        .eq("is_third_party", isThirdParty)
        .gte("movement_date", start)
        .lte("movement_date", end)
        .order("movement_date")
        .order("recorded_at"),
    ]);

    openingKg = (orThrow(beforeRes, "الرصيد السابق") ?? []).reduce(
      (s, m) => s + Number(m.quantity_kg),
      0,
    );

    moves = (orThrow(periodRes, "حركات الفترة") ?? []).map((m) => ({
      id: m.id,
      movement_date: m.movement_date,
      movement_type: m.movement_type,
      quantity_kg: Number(m.quantity_kg),
      description: m.description,
      is_voided: m.is_voided,
      orderNumber: m.work_orders?.number ?? null,
    }));
  }

  // الرصيد الجاري بيتحسب على الحركات غير الملغية بس، والملغية بتفضل
  // ظاهرة مشطوبة عشان يبان إن في حاجة اتلغت مش إن في سطر ناقص
  const withBalance = moves.reduce<((typeof moves)[number] & { balance: number })[]>(
    (acc, m) => {
      const prev = acc.length > 0 ? acc[acc.length - 1].balance : openingKg;
      acc.push({ ...m, balance: m.is_voided ? prev : prev + m.quantity_kg });
      return acc;
    },
    [],
  );

  const running =
    withBalance.length > 0
      ? withBalance[withBalance.length - 1].balance
      : openingKg;

  const totalIn = moves
    .filter((m) => !m.is_voided && m.quantity_kg > 0)
    .reduce((s, m) => s + m.quantity_kg, 0);
  const totalOut = moves
    .filter((m) => !m.is_voided && m.quantity_kg < 0)
    .reduce((s, m) => s + m.quantity_kg, 0);

  const years = [year - 1, year, year + 1];

  return (
    <div className="grid gap-3">
      <ScreenIntro
        title="كشف حركة صنف"
        what="كل حركة على صنف واحد في الشهر، بالرصيد بعد كل حركة. بيجاوب على «الخامة دي راحت فين؟» و«الرصيد ده جه منين؟»."
        warning="الرصيد الجاري بيتحسب على الحركات غير الملغية بس. الحركة الملغية بتفضل ظاهرة مشطوبة عشان يبان إن حصل إلغاء — مش عشان تتحسب."
      />

      <div className="no-print flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <BtnLink href="/reports" className="text-[14px]">
            رجوع
          </BtnLink>
          <h1 className="text-lg font-bold">
            {itemName ? `كشف ${itemName}` : "كشف حركة صنف"}
          </h1>
        </div>
        {itemId && <PrintButton label="طباعة / حفظ PDF" />}
      </div>

      <form className="no-print card p-3 flex items-end gap-2 flex-wrap">
        <div className="min-w-52">
          <label className="label" htmlFor="item">
            الصنف
          </label>
          <select id="item" name="item" defaultValue={itemId} className="field">
            <option value="">— اختار صنف —</option>
            <optgroup label="الخامات">
              {materialList.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </optgroup>
            <optgroup label="المنتجات والبكر والهالك">
              {productList.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </optgroup>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="month">
            الشهر
          </label>
          <select
            id="month"
            name="month"
            defaultValue={month}
            className="field !w-auto"
          >
            {MONTH_NAMES.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="year">
            السنة
          </label>
          <select
            id="year"
            name="year"
            defaultValue={year}
            className="field !w-auto"
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
        <label className="flex items-center gap-1.5 text-[14px] pb-2">
          <input
            type="checkbox"
            name="show"
            value="third_party"
            defaultChecked={isThirdParty}
          />
          بضاعة الغير
        </label>
        <button className="btn btn-primary text-[14px]" type="submit">
          اعرض
        </button>
      </form>

      {!itemId ? (
        <div className="card p-6 text-center text-muted text-[14px]">
          اختار صنف من فوق عشان تشوف كشف حركته.
        </div>
      ) : (
        <>
          <PrintHeader
            title={`كشف حركة ${itemName} — ${monthLabel(year, month)}`}
            settings={settings}
            docRef={docRef("stock_card", itemId, year, month)}
          />

          <div className="grid gap-3 sm:grid-cols-4">
            <section className="card p-3">
              <h2 className="text-[12px] text-muted mb-0.5">رصيد أول المدة</h2>
              <p className="text-[20px] font-bold num">{kg(openingKg)}</p>
            </section>
            <section className="card p-3">
              <h2 className="text-[12px] text-muted mb-0.5">داخل</h2>
              <p className="text-[20px] font-bold num pos">{kg(totalIn)}</p>
            </section>
            <section className="card p-3">
              <h2 className="text-[12px] text-muted mb-0.5">خارج</h2>
              <p className="text-[20px] font-bold num neg">{kg(totalOut)}</p>
            </section>
            <section className="card p-3">
              <h2 className="text-[12px] text-muted mb-0.5">رصيد آخر المدة</h2>
              <p
                className={`text-[20px] font-bold num ${running < 0 ? "neg" : ""}`}
              >
                {kg(running)}
              </p>
            </section>
          </div>

          {running < 0 && (
            <p className="card p-3 text-[13px] neg">
              الرصيد سالب — يعني في حاجة خرجت من غير ما يتسجّل إنها دخلت.
              اعمل جرد يظبّط الرقم.
            </p>
          )}

          <section className="card overflow-hidden">
            <h2 className="text-[13px] font-semibold text-muted px-3 py-2 border-b border-line">
              حركات {monthLabel(year, month)}
            </h2>
            {withBalance.length === 0 ? (
              <p className="p-4 text-center text-muted text-[14px]">
                مفيش أي حركة على الصنف ده في الشهر ده.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="tbl">
                  <thead>
                    <tr>
                      <th className="w-28">التاريخ</th>
                      <th className="w-32">النوع</th>
                      <th>البيان</th>
                      <th className="w-24">كيلو</th>
                      <th className="w-28">الرصيد</th>
                    </tr>
                  </thead>
                  <tbody>
                    {withBalance.map((m) => (
                      <tr key={m.id} className={m.is_voided ? "voided" : ""}>
                        <td className="num !text-start">
                          {formatDate(m.movement_date)}
                        </td>
                        <td className="text-[13px]">
                          {MOVE_LABEL[m.movement_type] ?? m.movement_type}
                        </td>
                        <td className="text-[13px] text-muted">
                          {m.description ?? "—"}
                          {m.orderNumber !== null && (
                            <span className="text-[12px]"> (أمر {m.orderNumber})</span>
                          )}
                        </td>
                        <td className={`num ${m.quantity_kg < 0 ? "neg" : "pos"}`}>
                          {m.quantity_kg > 0 ? `+${kg(m.quantity_kg)}` : kg(m.quantity_kg)}
                        </td>
                        <td className="num">
                          {m.is_voided ? "—" : kg(m.balance)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
