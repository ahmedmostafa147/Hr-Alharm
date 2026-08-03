"use server";

import { revalidatePath } from "next/cache";
import { requireUser, VIEWER_BLOCKED } from "@/lib/supabase/server";
import { parseEGP, MoneyError } from "@/lib/money";
import { parseKgSafe } from "@/lib/sales";
import type { TablesInsert } from "@/lib/supabase/database.types";

export interface StockOpeningState {
  error?: string;
  ok?: string;
}

/**
 * الأرصدة الافتتاحية للمخزن.
 *
 * ده اللي في الحوش فعلاً يوم ما النظام بيبدأ. من غيره المخزن بيبدأ
 * من صفر وفي الحوش أطنان — فأول صرف بيطلّع الرصيد سالب، والتكلفة
 * بتتحسب على خامة «مش موجودة»، وأول جرد بيبقى كله فروق.
 *
 * تكلفة الكيلو بتتسجّل على الحركة، والـ view بتاع متوسط التكلفة
 * بيحسبها مع فواتير الشراء — من غيرها أول صرف بيتحسب ببلاش.
 *
 * الحفظ بيرفض أي صنف ليه رصيد افتتاحي مسجّل قبل كده، زي أرصدة
 * العمال والعملاء بالظبط — عشان الرقم مايتضاعفش لو الصفحة اتبعتت
 * مرتين.
 */
export async function saveStockOpenings(
  _prev: StockOpeningState,
  fd: FormData,
): Promise<StockOpeningState> {
  const { supabase, user, isEditor } = await requireUser();
  if (!isEditor) return { error: VIEWER_BLOCKED };

  const entryDate = String(fd.get("entry_date") ?? "");
  if (!entryDate) return { error: "تاريخ الأرصدة الافتتاحية مطلوب" };

  const isThirdParty = String(fd.get("is_third_party") ?? "") === "yes";

  // material_<id> و product_<id> — الاتنين كمية بالكيلو
  const wanted: {
    kind: "material" | "product";
    id: string;
    kg: number;
    unitCost: bigint | null;
  }[] = [];

  for (const [key] of fd.entries()) {
    const m = /^(material|product)_kg_(.+)$/.exec(key);
    if (!m) continue;

    const kind = m[1] as "material" | "product";
    const id = m[2];
    const kgRaw = String(fd.get(key) ?? "").trim();
    if (!kgRaw) continue;

    const kg = parseKgSafe(kgRaw);
    if (kg === null) return { error: `كمية غير صالحة: ${kgRaw}` };
    if (kg < 0n) return { error: "الرصيد الافتتاحي ماينفعش يكون بالسالب" };
    if (kg === 0n) continue;

    // التكلفة للخامات بس. المنتجات التامة تكلفتها بتطلع من أوامر
    // التشغيل، ومفيش أمر تشغيل لبضاعة كانت موجودة قبل النظام.
    let unitCost: bigint | null = null;
    if (kind === "material" && !isThirdParty) {
      const costRaw = String(fd.get(`material_cost_${id}`) ?? "").trim();
      if (costRaw) {
        try {
          unitCost = parseEGP(costRaw);
        } catch (e) {
          return {
            error:
              e instanceof MoneyError
                ? `تكلفة الكيلو: ${e.message}`
                : "تكلفة غير صالحة",
          };
        }
        if (unitCost < 0n) return { error: "التكلفة ماينفعش تكون بالسالب" };
      }
    }

    wanted.push({ kind, id, kg: Number(kg) / 1000, unitCost });
  }

  if (wanted.length === 0) return { error: "مفيش أي رصيد متكتوب" };

  // لو الفحص ده وقع وكمّلنا، الرصيد بيتسجّل تاني والكمية بتتضاعف
  const { data: already, error: alreadyErr } = await supabase
    .from("stock_movements")
    .select("material_id, product_item_id")
    .eq("movement_type", "opening")
    .eq("is_voided", false)
    .eq("is_third_party", isThirdParty);

  if (alreadyErr)
    return { error: `ماقدرش يتأكد من الأرصدة القديمة: ${alreadyErr.message}` };

  const done = new Set(
    (already ?? []).map((a) => a.material_id ?? a.product_item_id),
  );
  const clash = wanted.filter((w) => done.has(w.id));
  if (clash.length > 0) {
    return {
      error: `في ${clash.length} صنف ليهم رصيد افتتاحي مسجّل قبل كده. شيلهم من الشاشة دي — لو الرقم غلط، الغي الحركة القديمة من المخزن الأول.`,
    };
  }

  type Move = TablesInsert<"stock_movements">;
  const moves: Move[] = wanted.map((w) => ({
    material_id: w.kind === "material" ? w.id : null,
    product_item_id: w.kind === "product" ? w.id : null,
    movement_type: "opening",
    quantity_kg: w.kg,
    unit_cost: w.unitCost === null ? null : Number(w.unitCost),
    is_third_party: isThirdParty,
    movement_date: entryDate,
    description: isThirdParty
      ? "رصيد افتتاحي — بضاعة الغير"
      : "رصيد افتتاحي",
    recorded_by: user.email ?? "",
  }));

  const { error } = await supabase.from("stock_movements").insert(moves);
  if (error) return { error: `ما اتسجلش: ${error.message}` };

  revalidatePath("/setup/stock");
  revalidatePath("/stock");
  revalidatePath("/");
  return { ok: `اتسجل رصيد افتتاحي لـ${moves.length} صنف.` };
}
