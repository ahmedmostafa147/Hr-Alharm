"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser, VIEWER_BLOCKED } from "@/lib/supabase/server";
import { parseEGP, MoneyError } from "@/lib/money";
import { parseKg, formatKg } from "@/lib/sales";
import { loadSettings } from "@/lib/settings";
import type { TablesInsert } from "@/lib/supabase/database.types";

export interface FormState {
  error?: string;
  ok?: string;
  /** تحذير برصيد المخزن — بيتعرض بالأرقام والمستخدم يوافق ويكمّل */
  stockWarning?: { itemName: string; available: string; needed: string }[];
  /** تحذير الهالك لما يعدّي النسبة المسموحة */
  wasteWarning?: { percent: string; max: string };
}

const KG = 1000n;
const kgToNumber = (k: bigint) => Number(k) / 1000;

/**
 * فتح أمر تشغيل.
 *
 * الأمر ده هو الورقة اللي بتتدّي للفني: إيه المطلوب، وبكام كيلو،
 * والخلطة اللي يسحب بيها من الخامات. الخلطة بتتكتب بالإيد كل مرة
 * لأنها بتختلف من طلبية للتانية.
 */
export async function createWorkOrder(
  _prev: FormState,
  fd: FormData,
): Promise<FormState> {
  const { supabase, user, isEditor } = await requireUser();
  if (!isEditor) return { error: VIEWER_BLOCKED };

  const kind = String(fd.get("kind") ?? "own");
  const orderDate = String(fd.get("order_date") ?? "");
  const productItemId = String(fd.get("product_item_id") ?? "");
  const description = String(fd.get("description") ?? "").trim() || null;
  const notes = String(fd.get("notes") ?? "").trim() || null;
  const customerId = String(fd.get("customer_id") ?? "") || null;
  const supplierId = String(fd.get("tolling_supplier_id") ?? "") || null;

  if (!["own", "tolling_in", "tolling_out"].includes(kind))
    return { error: "نوع الأمر غير معروف" };
  if (!orderDate) return { error: "التاريخ مطلوب" };
  if (!productItemId) return { error: "اختار الصنف المطلوب" };

  let targetKg: bigint;
  try {
    targetKg = parseKg(String(fd.get("target_kg") ?? ""));
  } catch (e) {
    return { error: e instanceof MoneyError ? e.message : "كمية غير صالحة" };
  }

  const settings = await loadSettings(supabase);
  const toleranceRaw = String(fd.get("tolerance_percent") ?? "").trim();
  const tolerance = toleranceRaw || (settings.delivery_tolerance_percent ?? "10");
  if (!/^\d+(\.\d+)?$/.test(tolerance) || Number(tolerance) > 100)
    return { error: "نسبة التفاوت لازم تكون رقم من ٠ لـ١٠٠" };

  // التصنيع بمصنعية لازم يكون ليه سعر كيلو وطرف — من غيرهم مش هينفع
  // يتحاسب عليه لا لينا ولا علينا
  let tollingRate: bigint | null = null;
  if (kind !== "own") {
    try {
      tollingRate = parseEGP(String(fd.get("tolling_rate") ?? ""));
    } catch (e) {
      return {
        error:
          e instanceof MoneyError
            ? `مصنعية الكيلو: ${e.message}`
            : "مصنعية الكيلو غير صالحة",
      };
    }
    if (kind === "tolling_in" && !customerId)
      return { error: "التصنيع للغير لازم تحدد العميل اللي هتاخد منه المصنعية" };
    if (kind === "tolling_out" && !supplierId)
      return { error: "التصنيع عند الغير لازم تحدد المورد اللي هتدفع له" };
  }

  // الخلطة: material_N + kg_N
  const indices = new Set<string>();
  for (const [key] of fd.entries()) {
    const m = /^material_(\d+)$/.exec(key);
    if (m) indices.add(m[1]);
  }

  const recipe: { material_id: string; planned_kg: number; sort_order: number }[] =
    [];
  let sort = 0;
  const seen = new Set<string>();

  for (const i of [...indices].sort((a, b) => Number(a) - Number(b))) {
    const materialId = String(fd.get(`material_${i}`) ?? "").trim();
    const kgRaw = String(fd.get(`kg_${i}`) ?? "").trim();
    if (!materialId && !kgRaw) continue;
    if (!materialId) return { error: "في سطر في الخلطة من غير خامة" };
    if (!kgRaw) return { error: "في سطر في الخلطة من غير كمية" };
    if (seen.has(materialId))
      return { error: "في خامة مكرّرة في الخلطة — اجمعها في سطر واحد" };
    seen.add(materialId);

    let kg: bigint;
    try {
      kg = parseKg(kgRaw);
    } catch (e) {
      return { error: e instanceof MoneyError ? e.message : "كمية غير صالحة" };
    }
    recipe.push({
      material_id: materialId,
      planned_kg: kgToNumber(kg),
      sort_order: sort++,
    });
  }

  const { data: numRow, error: numErr } = await supabase
    .rpc("next_document_number", { p_sequence: "work_order_number_seq" })
    .single();
  if (numErr) return { error: `ماقدرش يجيب رقم الأمر: ${numErr.message}` };

  const { data: order, error: orderErr } = await supabase
    .from("work_orders")
    .insert({
      number: Number(numRow),
      order_date: orderDate,
      kind,
      customer_id: kind === "tolling_out" ? null : customerId,
      tolling_supplier_id: kind === "tolling_out" ? supplierId : null,
      tolling_rate: tollingRate === null ? null : Number(tollingRate),
      product_item_id: productItemId,
      description,
      target_kg: kgToNumber(targetKg),
      tolerance_percent: Number(tolerance),
      notes,
      created_by: user.email ?? "",
    })
    .select("id, number")
    .single();

  if (orderErr) return { error: `ماتسجلش: ${orderErr.message}` };

  if (recipe.length > 0) {
    const { error: recipeErr } = await supabase
      .from("work_order_recipe")
      .insert(recipe.map((r) => ({ ...r, work_order_id: order.id })));

    if (recipeErr) {
      // الرأس اتسجل والخلطة لأ — نشيل الرأس بدل ما يفضل أمر من غير خلطة
      await supabase.from("work_orders").delete().eq("id", order.id);
      return { error: `ماتسجلتش الخلطة: ${recipeErr.message}` };
    }
  }

  revalidatePath("/production");
  redirect(`/production/${order.id}`);
}

/**
 * صرف الخامات على الأمر.
 *
 * التكلفة بتتخزّن snapshot على الحركة نفسها بمتوسط سعر الشراء وقت
 * الصرف — عشان تكلفة أمر من ٦ شهور ما تتغيرش لما السعر يتغيّر
 * النهاردة.
 */
export async function issueMaterials(
  _prev: FormState,
  fd: FormData,
): Promise<FormState> {
  const { supabase, user, isEditor } = await requireUser();
  if (!isEditor) return { error: VIEWER_BLOCKED };

  const orderId = String(fd.get("work_order_id") ?? "");
  const issueDate = String(fd.get("issue_date") ?? "");
  if (!orderId) return { error: "الأمر غير محدد" };
  if (!issueDate) return { error: "التاريخ مطلوب" };

  const { data: order, error: orderErr } = await supabase
    .from("work_orders")
    .select("id, number, kind, status")
    .eq("id", orderId)
    .maybeSingle();
  if (orderErr) return { error: `ماقدرش يقرا الأمر: ${orderErr.message}` };
  if (!order) return { error: "الأمر مش موجود" };
  if (order.status !== "open")
    return { error: "الأمر مقفول — مينفعش تصرف عليه تاني" };

  const indices = new Set<string>();
  for (const [key] of fd.entries()) {
    const m = /^material_(\d+)$/.exec(key);
    if (m) indices.add(m[1]);
  }

  const wanted: { materialId: string; kg: bigint }[] = [];
  for (const i of [...indices].sort((a, b) => Number(a) - Number(b))) {
    const materialId = String(fd.get(`material_${i}`) ?? "").trim();
    const kgRaw = String(fd.get(`kg_${i}`) ?? "").trim();
    if (!materialId || !kgRaw) continue;
    let kg: bigint;
    try {
      kg = parseKg(kgRaw);
    } catch (e) {
      return { error: e instanceof MoneyError ? e.message : "كمية غير صالحة" };
    }
    wanted.push({ materialId, kg });
  }

  if (wanted.length === 0) return { error: "مفيش أي كمية للصرف" };

  // في التصنيع للغير الخامة بتاعة الزميل — بتتعدّ لوحدها ومش
  // بتدخل تكلفتنا
  const isThirdParty = order.kind === "tolling_in";

  // تحذير الرصيد: مش منع، لأن الدفتري ممكن يكون متأخر عن الفعلي
  const { data: stock } = await supabase
    .from("stock_balances")
    .select("item_id, item_name, balance_kg, is_third_party")
    .in("item_id", wanted.map((w) => w.materialId));

  const available = new Map<string, bigint>();
  for (const s of stock ?? []) {
    if (!s.item_id || s.is_third_party !== isThirdParty) continue;
    available.set(
      s.item_id,
      BigInt(Math.round(Number(s.balance_kg ?? 0) * 1000)),
    );
  }

  const short: NonNullable<FormState["stockWarning"]> = [];
  for (const w of wanted) {
    const have = available.get(w.materialId) ?? 0n;
    if (have < w.kg) {
      short.push({
        itemName:
          (stock ?? []).find((s) => s.item_id === w.materialId)?.item_name ??
          "خامة",
        available: formatKg(have < 0n ? 0n : have),
        needed: formatKg(w.kg),
      });
    }
  }
  if (short.length > 0 && String(fd.get("confirm_stock")) !== "yes") {
    return { stockWarning: short };
  }

  // متوسط سعر الشراء وقت الصرف — بيتخزّن على الحركة ومابيتغيرش بعدها
  const { data: costs } = await supabase
    .from("material_avg_cost")
    .select("material_id, avg_unit_cost")
    .in("material_id", wanted.map((w) => w.materialId));

  const costOf = new Map(
    (costs ?? []).map((c) => [c.material_id, c.avg_unit_cost]),
  );

  const { error } = await supabase.from("stock_movements").insert(
    wanted.map((w) => ({
      material_id: w.materialId,
      movement_type: "issue_to_order",
      quantity_kg: -kgToNumber(w.kg),
      unit_cost: isThirdParty ? null : (costOf.get(w.materialId) ?? null),
      is_third_party: isThirdParty,
      movement_date: issueDate,
      work_order_id: orderId,
      description: `صرف على أمر رقم ${order.number}`,
      recorded_by: user.email ?? "",
    })),
  );

  if (error) return { error: `ماتسجلش الصرف: ${error.message}` };

  revalidatePath(`/production/${orderId}`);
  revalidatePath("/stock");
  return { ok: `اتصرف ${wanted.length} صنف على الأمر.` };
}

/**
 * تسجيل تشغيلة: مرحلة على ماكينة في وردية.
 *
 * بتحرّك المخزن: الطالع بيدخل، والداخل (لو جاي من مرحلة قبلها)
 * بيخرج، والهالك بيدخل كصنف ليه قيمة — لأنه بيتباع أو بيتعاد
 * تصنيعه ويرجع خامة.
 */
export async function recordRun(
  _prev: FormState,
  fd: FormData,
): Promise<FormState> {
  const { supabase, user, isEditor } = await requireUser();
  if (!isEditor) return { error: VIEWER_BLOCKED };

  const orderId = String(fd.get("work_order_id") ?? "");
  const stage = String(fd.get("stage") ?? "");
  const runDate = String(fd.get("run_date") ?? "");
  const shift = String(fd.get("shift") ?? "day");
  const machineId = String(fd.get("machine_id") ?? "") || null;
  const inputItemId = String(fd.get("input_item_id") ?? "") || null;
  const outputItemId = String(fd.get("output_item_id") ?? "");
  const notes = String(fd.get("notes") ?? "").trim() || null;

  if (!orderId) return { error: "الأمر غير محدد" };
  if (!["film", "print", "cut"].includes(stage))
    return { error: "المرحلة غير معروفة" };
  if (!["day", "night"].includes(shift)) return { error: "الوردية غير معروفة" };
  if (!runDate) return { error: "التاريخ مطلوب" };
  if (!outputItemId) return { error: "اختار الصنف الطالع من المرحلة" };

  let outputKg: bigint;
  let inputKg = 0n;
  let wasteKg = 0n;
  try {
    outputKg = parseKg(String(fd.get("output_kg") ?? ""));
    const inRaw = String(fd.get("input_kg") ?? "").trim();
    if (inRaw) inputKg = parseKg(inRaw);
    const wRaw = String(fd.get("waste_kg") ?? "").trim();
    if (wRaw) wasteKg = parseKg(wRaw);
  } catch (e) {
    return { error: e instanceof MoneyError ? e.message : "كمية غير صالحة" };
  }

  if (inputItemId && inputKg === 0n)
    return { error: "لو في صنف داخل، لازم تكتب كميته" };
  if (!inputItemId && inputKg > 0n)
    return { error: "اكتب الصنف الداخل أو شيل كميته" };

  const { data: order, error: orderErr } = await supabase
    .from("work_orders")
    .select("id, number, kind, status")
    .eq("id", orderId)
    .maybeSingle();
  if (orderErr) return { error: `ماقدرش يقرا الأمر: ${orderErr.message}` };
  if (!order) return { error: "الأمر مش موجود" };
  if (order.status !== "open")
    return { error: "الأمر مقفول — مينفعش تسجّل عليه تشغيلة" };

  // الهالك بيختلف حسب المكن والكهرباء، فده تحذير مش منع
  const settings = await loadSettings(supabase);
  const maxWaste = Number(settings.max_waste_percent ?? "7");
  const base = inputKg > 0n ? inputKg : outputKg + wasteKg;
  if (wasteKg > 0n && base > 0n) {
    const percent = (Number(wasteKg) * 100) / Number(base);
    if (percent > maxWaste && String(fd.get("confirm_waste")) !== "yes") {
      return {
        wasteWarning: {
          percent: percent.toFixed(1),
          max: String(maxWaste),
        },
      };
    }
  }

  const isThirdParty = order.kind === "tolling_in";

  const { data: run, error: runErr } = await supabase
    .from("work_order_runs")
    .insert({
      work_order_id: orderId,
      stage,
      machine_id: machineId,
      shift,
      run_date: runDate,
      input_item_id: inputItemId,
      input_kg: kgToNumber(inputKg),
      output_item_id: outputItemId,
      output_kg: kgToNumber(outputKg),
      waste_kg: kgToNumber(wasteKg),
      notes,
      recorded_by: user.email ?? "",
    })
    .select("id")
    .single();

  if (runErr) return { error: `ماتسجلتش التشغيلة: ${runErr.message}` };

  type StockInsert = TablesInsert<"stock_movements">;
  const moves: StockInsert[] = [
    {
      product_item_id: outputItemId,
      movement_type: "production_in",
      quantity_kg: kgToNumber(outputKg),
      is_third_party: isThirdParty,
      movement_date: runDate,
      work_order_id: orderId,
      run_id: run.id,
      description: `إنتاج من أمر رقم ${order.number}`,
      recorded_by: user.email ?? "",
    },
  ];

  if (inputItemId && inputKg > 0n) {
    moves.push({
      product_item_id: inputItemId,
      movement_type: "production_out",
      quantity_kg: -kgToNumber(inputKg),
      is_third_party: isThirdParty,
      movement_date: runDate,
      work_order_id: orderId,
      run_id: run.id,
      description: `دخل مرحلة في أمر رقم ${order.number}`,
      recorded_by: user.email ?? "",
    });
  }

  // الهالك مش ضايع: بيتباع أو بيتعاد تصنيعه ويرجع خامة، فبيدخل
  // المخزن كصنف ليه رصيد
  if (wasteKg > 0n && !isThirdParty) {
    const { data: wasteItem } = await supabase
      .from("product_items")
      .select("id")
      .eq("category", "هالك")
      .eq("is_active", true)
      .limit(1)
      .maybeSingle();

    if (wasteItem) {
      moves.push({
        product_item_id: wasteItem.id,
        movement_type: "waste_in",
        quantity_kg: kgToNumber(wasteKg),
        movement_date: runDate,
        work_order_id: orderId,
        run_id: run.id,
        description: `هالك من أمر رقم ${order.number}`,
        recorded_by: user.email ?? "",
      });
    }
  }

  const { error: moveErr } = await supabase.from("stock_movements").insert(moves);

  // التشغيلة اتسجلت خلاص. مانرجّعهاش عشان المخزن — بنقول له يظبّط
  // من الجرد بدل ما يضيع تسجيل إنتاج حصل فعلاً.
  revalidatePath(`/production/${orderId}`);
  revalidatePath("/stock");
  return {
    ok: moveErr
      ? `التشغيلة اتسجلت — بس المخزن ما اتحركش (${moveErr.message})، ظبّطه من الجرد.`
      : "التشغيلة اتسجلت والمخزن اتحرّك.",
  };
}

/** إقفال الأمر — بيوقف الصرف والتشغيلات عليه */
export async function closeWorkOrder(
  _prev: FormState,
  fd: FormData,
): Promise<FormState> {
  const { supabase, user, isEditor } = await requireUser();
  if (!isEditor) return { error: VIEWER_BLOCKED };

  const id = String(fd.get("id") ?? "");
  if (!id) return { error: "الأمر غير محدد" };

  const { error } = await supabase
    .from("work_orders")
    .update({
      status: "done",
      closed_at: new Date().toISOString(),
      closed_by: user.email ?? "",
    })
    .eq("id", id)
    .eq("status", "open");

  if (error) return { error: `ما اتقفلش: ${error.message}` };

  revalidatePath(`/production/${id}`);
  revalidatePath("/production");
  return { ok: "الأمر اتقفل." };
}

/** إلغاء الأمر بسبب — مش مسح */
export async function cancelWorkOrder(
  _prev: FormState,
  fd: FormData,
): Promise<FormState> {
  const { supabase, isEditor } = await requireUser();
  if (!isEditor) return { error: VIEWER_BLOCKED };

  const id = String(fd.get("id") ?? "");
  const reason = String(fd.get("reason") ?? "").trim();
  if (!id) return { error: "الأمر غير محدد" };
  if (!reason) return { error: "اكتب سبب الإلغاء" };

  const { error } = await supabase
    .from("work_orders")
    .update({ status: "cancelled", cancelled_reason: reason })
    .eq("id", id)
    .neq("status", "cancelled");

  if (error) return { error: `ما اتلغاش: ${error.message}` };

  revalidatePath(`/production/${id}`);
  revalidatePath("/production");
  return {
    ok: "الأمر اتلغى. الخامات اللي اتصرفت والتشغيلات اللي اتسجلت بتفضل مكانها في المخزن.",
  };
}
