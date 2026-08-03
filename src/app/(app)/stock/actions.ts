"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser, VIEWER_BLOCKED } from "@/lib/supabase/server";
import { parseKgSafe } from "@/lib/sales";
import type { TablesInsert } from "@/lib/supabase/database.types";

export interface CountState {
  error?: string;
  ok?: string;
  /** أصناف الدفتري بتاعها اتغيّر بعد ما الجرد اتفتح */
  movedWarning?: { itemName: string; wasKg: string; nowKg: string }[];
  /** أصناف لسه ماتعدّتش وقت الترحيل */
  uncountedWarning?: { count: number };
}

const kg = (n: number) => Number(n.toFixed(3));

/**
 * فتح ورقة جرد.
 *
 * بتتصوّر أرصدة الدفتر كلها في اللحظة دي وتتخزّن في السطور. الصورة
 * دي هي اللي الفرق بيتحسب منها بعدين — مش الرصيد الحالي — عشان لو
 * حصلت حركات بعد ما العدّ ابتدا، الفرق يفضل مفهوم إنه فرق العدّ
 * مش خلط بين ده وده.
 */
export async function startStocktake(
  _prev: CountState,
  fd: FormData,
): Promise<CountState> {
  const { supabase, user, isEditor } = await requireUser();
  if (!isEditor) return { error: VIEWER_BLOCKED };

  const takenOn = String(fd.get("taken_on") ?? "");
  const kind = String(fd.get("kind") ?? "monthly");
  const notes = String(fd.get("notes") ?? "").trim() || null;

  if (!takenOn) return { error: "تاريخ الجرد مطلوب" };
  if (!["monthly", "annual"].includes(kind))
    return { error: "نوع الجرد غير معروف" };

  const { data: open } = await supabase
    .from("stocktakes")
    .select("id")
    .eq("status", "draft")
    .limit(1)
    .maybeSingle();

  if (open)
    return {
      error:
        "في ورقة جرد مفتوحة لسه. اقفلها أو امسحها الأول — جردين مفتوحين في نفس الوقت بيدوّخوا.",
    };

  const { data: balances, error: balErr } = await supabase
    .from("stock_balances")
    .select("item_kind, item_id, balance_kg, is_third_party");

  if (balErr) return { error: `ماقدرش يقرا أرصدة المخزن: ${balErr.message}` };

  const { data: take, error: takeErr } = await supabase
    .from("stocktakes")
    .insert({
      taken_on: takenOn,
      kind,
      notes,
      created_by: user.email ?? "",
    })
    .select("id")
    .single();

  if (takeErr) return { error: `ما اتفتحش: ${takeErr.message}` };

  type LineInsert = TablesInsert<"stocktake_lines">;
  const lines: LineInsert[] = (balances ?? [])
    .filter((b) => b.item_id)
    .map((b) => ({
      stocktake_id: take.id,
      material_id: b.item_kind === "material" ? b.item_id : null,
      product_item_id: b.item_kind === "product" ? b.item_id : null,
      is_third_party: b.is_third_party ?? false,
      book_kg: kg(Number(b.balance_kg ?? 0)),
      // مالتعدّش لسه — مش صفر. الصفر عدّ، والفاضي مافيش عدّ.
      counted_kg: null,
    }));

  if (lines.length > 0) {
    const { error: linesErr } = await supabase
      .from("stocktake_lines")
      .insert(lines);

    if (linesErr) {
      await supabase.from("stocktakes").delete().eq("id", take.id);
      return { error: `ماتسجلتش سطور الجرد: ${linesErr.message}` };
    }
  }

  revalidatePath("/stock/count");
  redirect(`/stock/count/${take.id}`);
}

/** حفظ العدّ الفعلي. بيتحفظ على دفعات عشان الجرد بياخد وقت. */
export async function saveCounts(
  _prev: CountState,
  fd: FormData,
): Promise<CountState> {
  const { supabase, isEditor } = await requireUser();
  if (!isEditor) return { error: VIEWER_BLOCKED };

  const takeId = String(fd.get("stocktake_id") ?? "");
  if (!takeId) return { error: "الجرد غير محدد" };

  const { data: take, error: takeErr } = await supabase
    .from("stocktakes")
    .select("id, status")
    .eq("id", takeId)
    .maybeSingle();

  if (takeErr) return { error: `ماقدرش يقرا الجرد: ${takeErr.message}` };
  if (!take) return { error: "الجرد مش موجود" };
  if (take.status !== "draft")
    return { error: "الجرد اترحّل خلاص — مينفعش يتعدّل" };

  const ids = new Set<string>();
  for (const [key] of fd.entries()) {
    const m = /^counted_(.+)$/.exec(key);
    if (m) ids.add(m[1]);
  }

  let saved = 0;
  for (const id of ids) {
    const raw = String(fd.get(`counted_${id}`) ?? "").trim();
    const note = String(fd.get(`note_${id}`) ?? "").trim() || null;

    let counted: number | null = null;
    if (raw) {
      const parsed = parseKgSafe(raw);
      if (parsed === null) return { error: `كمية غير صالحة: ${raw}` };
      if (parsed < 0n) return { error: "العدّ مايصحش يكون بالسالب" };
      counted = Number(parsed) / 1000;
    }

    const { error } = await supabase
      .from("stocktake_lines")
      .update({ counted_kg: counted, note })
      .eq("id", id)
      .eq("stocktake_id", takeId);

    if (error) return { error: `ما اتحفظش: ${error.message}` };
    saved++;
  }

  revalidatePath(`/stock/count/${takeId}`);
  return { ok: `اتحفظ ${saved} سطر.` };
}

/**
 * ترحيل الجرد: الفرق بيتحوّل حركة تسوية على المخزن.
 *
 * بيتحذّر من حاجتين قبل ما يمشي: أصناف لسه ماتعدّتش، وأصناف الدفتري
 * بتاعها اتحرّك بعد ما الجرد اتفتح (يعني الفرق اللي هيتحسب مش هيوصّل
 * الرصيد للعدّ اللي في إيدك).
 */
export async function postStocktake(
  _prev: CountState,
  fd: FormData,
): Promise<CountState> {
  const { supabase, user, isEditor } = await requireUser();
  if (!isEditor) return { error: VIEWER_BLOCKED };

  const takeId = String(fd.get("stocktake_id") ?? "");
  if (!takeId) return { error: "الجرد غير محدد" };
  const confirmed = String(fd.get("confirm") ?? "") === "yes";

  const { data: lines, error: linesErr } = await supabase
    .from("stocktake_lines")
    .select(
      "id, material_id, product_item_id, is_third_party, book_kg, counted_kg, material_items(name), product_items(name)",
    )
    .eq("stocktake_id", takeId);

  if (linesErr) return { error: `ماقدرش يقرا سطور الجرد: ${linesErr.message}` };
  if (!lines || lines.length === 0)
    return { error: "الجرد مافيهوش سطور — مفيش حاجة تترحّل" };

  if (!confirmed) {
    const uncounted = lines.filter((l) => l.counted_kg === null).length;
    if (uncounted > 0) return { uncountedWarning: { count: uncounted } };

    // الدفتري اتغيّر بعد ما الجرد اتفتح؟ يبقى في حركات اتسجلت في نص
    // العدّ، والتسوية مش هتوصّل الرصيد للرقم اللي في إيده.
    const { data: now } = await supabase
      .from("stock_balances")
      .select("item_id, item_name, balance_kg, is_third_party");

    const liveOf = new Map(
      (now ?? []).map((b) => [
        `${b.item_id}-${b.is_third_party}`,
        Number(b.balance_kg ?? 0),
      ]),
    );

    const moved: NonNullable<CountState["movedWarning"]> = [];
    for (const l of lines) {
      const itemId = l.material_id ?? l.product_item_id;
      const live = liveOf.get(`${itemId}-${l.is_third_party}`) ?? 0;
      const book = Number(l.book_kg);
      if (Math.abs(live - book) > 0.0005) {
        moved.push({
          itemName:
            l.material_items?.name ?? l.product_items?.name ?? "صنف",
          wasKg: String(book),
          nowKg: String(live),
        });
      }
    }
    if (moved.length > 0) return { movedWarning: moved };
  }

  const { data: count, error } = await supabase.rpc("post_stocktake", {
    p_stocktake_id: takeId,
    p_by: user.email ?? "",
  });

  if (error) return { error: `ما اترحّلش: ${error.message}` };

  revalidatePath(`/stock/count/${takeId}`);
  revalidatePath("/stock/count");
  revalidatePath("/stock");
  return {
    ok:
      Number(count) === 0
        ? "الجرد اترحّل — والعدّ طلع مطابق للدفتر بالظبط، مفيش أي تسوية."
        : `الجرد اترحّل و${Number(count)} صنف اتظبّط رصيدهم بحركة تسوية.`,
  };
}

export interface ThirdPartyState {
  error?: string;
  ok?: string;
}

/**
 * استلام وتسليم بضاعة الغير.
 *
 * زميل بيجيب بكر أو خامة عشان نصنّعها له، وبترجع له بعد ما تخلص.
 * البضاعة دي في الحوش فعلاً فلازم تتعدّ في الجرد، بس مالهاش تكلفة
 * عندنا ومابتدخلش قيمة مخزوننا — عشان كده is_third_party والتكلفة
 * فاضية دايمًا (والداتابيز بترفض غير كده).
 */
export async function recordThirdParty(
  _prev: ThirdPartyState,
  fd: FormData,
): Promise<ThirdPartyState> {
  const { supabase, user, isEditor } = await requireUser();
  if (!isEditor) return { error: VIEWER_BLOCKED };

  const direction = String(fd.get("direction") ?? "in");
  const movementDate = String(fd.get("movement_date") ?? "");
  const raw = String(fd.get("item_id") ?? "");
  const customerId = String(fd.get("customer_id") ?? "") || null;
  const note = String(fd.get("description") ?? "").trim();

  if (!["in", "out"].includes(direction))
    return { error: "الاتجاه غير معروف" };
  if (!movementDate) return { error: "التاريخ مطلوب" };

  const [kindRaw, itemId] = raw.split(":");
  if (!itemId || !["material", "product"].includes(kindRaw))
    return { error: "اختار الصنف" };

  const parsed = parseKgSafe(String(fd.get("quantity_kg") ?? ""));
  if (parsed === null) return { error: "كمية غير صالحة" };
  if (parsed <= 0n) return { error: "الكمية لازم تكون أكبر من صفر" };
  const qty = Number(parsed) / 1000;

  // التسليم مايزيدش عن اللي عندنا فعلاً — ده تحذير الرصيد السالب
  // بس هنا منع، لأن بضاعة الغير رصيدها السالب معناه إننا سلّمنا
  // حاجة أصلاً مادخلتش، وده غلط تسجيل مش تأخير
  if (direction === "out") {
    const { data: bal } = await supabase
      .from("stock_balances")
      .select("balance_kg")
      .eq("item_id", itemId)
      .eq("is_third_party", true)
      .maybeSingle();

    const have = Number(bal?.balance_kg ?? 0);
    if (have < qty) {
      return {
        error: `مالكش غير ${have} كيلو من الصنف ده من بضاعة الغير — مينفعش تسلّم ${qty}.`,
      };
    }
  }

  let owner = "";
  if (customerId) {
    const { data: c } = await supabase
      .from("customers")
      .select("name")
      .eq("id", customerId)
      .maybeSingle();
    if (c?.name) owner = c.name;
  }

  const label = direction === "in" ? "استلام بضاعة الغير" : "تسليم بضاعة الغير";
  const description = [label, owner, note].filter(Boolean).join(" — ");

  const { error } = await supabase.from("stock_movements").insert({
    material_id: kindRaw === "material" ? itemId : null,
    product_item_id: kindRaw === "product" ? itemId : null,
    movement_type: direction === "in" ? "third_party_in" : "third_party_out",
    quantity_kg: direction === "in" ? qty : -qty,
    unit_cost: null,
    is_third_party: true,
    movement_date: movementDate,
    description,
    recorded_by: user.email ?? "",
  });

  if (error) return { error: `ما اتسجلش: ${error.message}` };

  revalidatePath("/stock/third-party");
  revalidatePath("/stock");
  return {
    ok:
      direction === "in"
        ? `اتسجل استلام ${qty} كيلو.`
        : `اتسجل تسليم ${qty} كيلو.`,
  };
}

/** مسح ورقة جرد لسه ماترحّلتش — المترحّل مابيتمسحش */
export async function deleteStocktake(
  _prev: CountState,
  fd: FormData,
): Promise<CountState> {
  const { supabase, isEditor } = await requireUser();
  if (!isEditor) return { error: VIEWER_BLOCKED };

  const takeId = String(fd.get("stocktake_id") ?? "");
  if (!takeId) return { error: "الجرد غير محدد" };

  const { error } = await supabase
    .from("stocktakes")
    .delete()
    .eq("id", takeId)
    .eq("status", "draft");

  if (error) return { error: `ما اتمسحش: ${error.message}` };

  revalidatePath("/stock/count");
  redirect("/stock/count");
}
