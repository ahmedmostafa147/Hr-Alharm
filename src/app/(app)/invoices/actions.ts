"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser, VIEWER_BLOCKED } from "@/lib/supabase/server";
import { parseEGP, MoneyError } from "@/lib/money";
import { parseKg, formatKg, lineTotal, vatAmount } from "@/lib/sales";
import { loadSettings } from "@/lib/settings";

export interface FormState {
  error?: string;
  ok?: string;
  /**
   * تحذير رصيد المخزن. مش خطأ — الفاتورة سليمة والمستخدم ممكن
   * يكون عارف إن الرصيد الدفتري متأخر عن الفعلي. بيرجع مع الأرقام
   * عشان يشوفها ويوافق، وبعدين يبعت تاني بـ`confirm_stock`.
   */
  stockWarning?: { itemName: string; available: string; needed: string }[];
}

interface ParsedLine {
  item_id: string;
  description: string | null;
  size: string | null;
  quantity_kg: number;
  unit_price: bigint;
  line_total: bigint;
  sort_order: number;
}

/**
 * بيحفظ فاتورة كاملة: الرأس + البنود + حركة في حساب العميل.
 *
 * الحسابات كلها بتتعمل هنا في السيرفر مش في المتصفح — اللي في
 * المتصفح معاينة للمستخدم بس. لو الاتنين اختلفوا، اللي بيتسجّل هو
 * ده.
 */
export async function createInvoice(
  _prev: FormState,
  fd: FormData,
): Promise<FormState> {
  const { supabase, user, isEditor } = await requireUser();
  if (!isEditor) return { error: VIEWER_BLOCKED };

  const customerId = String(fd.get("customer_id") ?? "");
  const invoiceDate = String(fd.get("invoice_date") ?? "");
  const kind = String(fd.get("kind") ?? "sale");
  const notes = String(fd.get("notes") ?? "").trim() || null;

  if (!customerId) return { error: "اختار العميل" };
  if (!invoiceDate) return { error: "التاريخ مطلوب" };
  if (kind !== "sale" && kind !== "return") return { error: "نوع غير معروف" };

  // العميل بيحدد الضريبة، مش المستخدم
  const { data: customer, error: custErr } = await supabase
    .from("customers")
    .select("id, name, is_vat")
    .eq("id", customerId)
    .maybeSingle();
  if (custErr) return { error: `ماقدرش يقرا العميل: ${custErr.message}` };
  if (!customer) return { error: "العميل مش موجود" };

  const settings = await loadSettings(supabase);
  const vatRate = customer.is_vat ? (settings.vat_rate ?? "0") : "0";

  // البنود: item_N + desc_N + size_N + qty_N + price_N
  const indices = new Set<string>();
  for (const [key] of fd.entries()) {
    const m = /^item_(\d+)$/.exec(key);
    if (m) indices.add(m[1]);
  }

  const lines: ParsedLine[] = [];
  let sort = 0;

  for (const i of [...indices].sort((a, b) => Number(a) - Number(b))) {
    const itemId = String(fd.get(`item_${i}`) ?? "").trim();
    const qtyRaw = String(fd.get(`qty_${i}`) ?? "").trim();
    const priceRaw = String(fd.get(`price_${i}`) ?? "").trim();

    // سطر فاضي بالكامل = المستخدم ساب سطر مش مستعمله
    if (!itemId && !qtyRaw && !priceRaw) continue;
    if (!itemId) return { error: "في سطر من غير صنف" };
    if (!qtyRaw) return { error: "في سطر من غير كمية" };
    if (!priceRaw) return { error: "في سطر من غير سعر" };

    let kg: bigint;
    let price: bigint;
    try {
      kg = parseKg(qtyRaw);
      price = parseEGP(priceRaw);
    } catch (e) {
      return { error: e instanceof MoneyError ? e.message : "قيمة غير صالحة" };
    }
    if (price < 0n) return { error: "السعر ماينفعش يكون سالب" };

    lines.push({
      item_id: itemId,
      description: String(fd.get(`desc_${i}`) ?? "").trim() || null,
      size: String(fd.get(`size_${i}`) ?? "").trim() || null,
      quantity_kg: Number(kg) / 1000,
      unit_price: price,
      line_total: lineTotal(kg, price),
      sort_order: sort++,
    });
  }

  if (lines.length === 0)
    return { error: "الفاتورة لازم يكون فيها بند واحد على الأقل" };

  const subtotal = lines.reduce((s, l) => s + l.line_total, 0n);
  const vat = vatAmount(subtotal, vatRate);
  const total = subtotal + vat;

  /*
    الفاتورة بتطلع من المخزن مش من أمر الشغل — فالبيع بيخصم من رصيد
    التام. لو الرصيد مش كافي، ده تحذير مش منع: الرصيد الدفتري ممكن
    يكون متأخر عن الفعلي (إنتاج لسه ما اتسجلش، أو جرد لسه ما اتعملش)،
    والمصنع ما ينفعش يقف عن البيع عشان ورقة متأخرة. بيشوف الأرقام
    ويوافق ويكمّل، والفرق بيبان في الجرد.
  */
  // «مصنعية تصنيع للغير» بتتباع بالكيلو زي أي صنف، بس هي شغل مش
  // بضاعة — مالهاش رصيد في المخزن ولا بتتخصم منه. من غير الاستثناء
  // ده كل فاتورة مصنعية هتطلّع تحذير مخزن كاذب.
  const { data: itemRows } = await supabase
    .from("product_items")
    .select("id, category")
    .in("id", [...new Set(lines.map((l) => l.item_id))]);

  const serviceItems = new Set(
    (itemRows ?? []).filter((i) => i.category === "مصنعية").map((i) => i.id),
  );
  const stockLines = lines.filter((l) => !serviceItems.has(l.item_id));

  if (kind === "sale" && stockLines.length > 0) {
    const needed = new Map<string, bigint>();
    for (const l of stockLines) {
      const kg = BigInt(Math.round(l.quantity_kg * 1000));
      needed.set(l.item_id, (needed.get(l.item_id) ?? 0n) + kg);
    }

    const { data: stock, error: stockErr } = await supabase
      .from("stock_balances")
      .select("item_id, item_name, balance_kg, is_third_party")
      .in("item_id", [...needed.keys()]);

    // لو ماقدرناش نقرا المخزن، مانحذّرش بالغلط ومانمنعش — بنكمّل.
    // التحذير أداة مساعدة، مش شرط لصحة الفاتورة.
    if (!stockErr) {
      const available = new Map<string, bigint>();
      for (const s of stock ?? []) {
        if (s.is_third_party || !s.item_id) continue; // بضاعة الغير مش بتتباع
        available.set(
          s.item_id,
          BigInt(Math.round(Number(s.balance_kg ?? 0) * 1000)),
        );
      }

      const short: NonNullable<FormState["stockWarning"]> = [];
      for (const [itemId, want] of needed) {
        const have = available.get(itemId) ?? 0n;
        if (have < want) {
          const name =
            (stock ?? []).find((s) => s.item_id === itemId)?.item_name ?? "صنف";
          short.push({
            itemName: name,
            available: formatKg(have < 0n ? 0n : have),
            needed: formatKg(want),
          });
        }
      }

      if (short.length > 0 && String(fd.get("confirm_stock")) !== "yes") {
        return { stockWarning: short };
      }
    }
  }

  const seq =
    kind === "return" ? "sales_return_number_seq" : "invoice_number_seq";
  const { data: numRow, error: numErr } = await supabase
    .rpc("next_document_number", { p_sequence: seq })
    .single();
  if (numErr) return { error: `ماقدرش يجيب رقم الفاتورة: ${numErr.message}` };

  const { data: invoice, error: invErr } = await supabase
    .from("invoices")
    .insert({
      kind,
      number: Number(numRow),
      customer_id: customerId,
      invoice_date: invoiceDate,
      vat_rate: Number(vatRate),
      notes,
      subtotal: Number(subtotal),
      vat_amount: Number(vat),
      total: Number(total),
      created_by: user.email ?? "",
    })
    .select("id, number")
    .single();

  if (invErr) return { error: `ماتسجلتش: ${invErr.message}` };

  const { error: itemsErr } = await supabase.from("invoice_items").insert(
    lines.map((l) => ({
      invoice_id: invoice.id,
      item_id: l.item_id,
      description: l.description,
      size: l.size,
      quantity_kg: l.quantity_kg,
      unit_price: Number(l.unit_price),
      line_total: Number(l.line_total),
      sort_order: l.sort_order,
    })),
  );

  if (itemsErr) {
    // الرأس اتسجل والبنود لأ — نشيل الرأس بدل ما تفضل فاتورة فاضية
    await supabase.from("invoices").delete().eq("id", invoice.id);
    return { error: `ماتسجلتش البنود: ${itemsErr.message}` };
  }

  const { error: ledgerErr } = await supabase.from("customer_ledger").insert({
    customer_id: customerId,
    entry_type: kind === "return" ? "return" : "invoice",
    amount: Number(kind === "return" ? -total : total),
    entry_date: invoiceDate,
    description:
      kind === "return"
        ? `مرتجع رقم ${invoice.number}`
        : `فاتورة رقم ${invoice.number}`,
    invoice_id: invoice.id,
    recorded_by: user.email ?? "",
  });

  if (ledgerErr) {
    await supabase.from("invoice_items").delete().eq("invoice_id", invoice.id);
    await supabase.from("invoices").delete().eq("id", invoice.id);
    return { error: `ما اتقيدتش في الحساب: ${ledgerErr.message}` };
  }

  // البضاعة بتخرج من المخزن مع الفاتورة (والمرتجع بيرجّعها).
  // المصنعية مش بضاعة فمالهاش حركة مخزن.
  const { error: stockMoveErr } =
    stockLines.length === 0
      ? { error: null }
      : await supabase.from("stock_movements").insert(
          stockLines.map((l) => ({
            product_item_id: l.item_id,
            movement_type: kind === "return" ? "sale_return_in" : "sale_out",
            quantity_kg: kind === "return" ? l.quantity_kg : -l.quantity_kg,
            movement_date: invoiceDate,
            invoice_id: invoice.id,
            description:
              kind === "return"
                ? `مرتجع رقم ${invoice.number}`
                : `فاتورة رقم ${invoice.number}`,
            recorded_by: user.email ?? "",
          })),
        );

  // لو الفاتورة دي مصنعية أمر تشغيل، نربطها بيه عشان الأمر مايتحاسبش
  // مرتين ويبان عليه إنه اتحاسب
  const workOrderId = String(fd.get("work_order_id") ?? "");
  if (workOrderId && kind === "sale") {
    await supabase
      .from("work_orders")
      .update({ tolling_invoice_id: invoice.id })
      .eq("id", workOrderId)
      .is("tolling_invoice_id", null);
    revalidatePath(`/production/${workOrderId}`);
    revalidatePath("/production");
  }

  revalidatePath("/stock");
  revalidatePath("/invoices");
  revalidatePath(`/customers/${customerId}`);
  revalidatePath("/customers");

  // الفاتورة والحساب اتسجلوا خلاص. لو حركة المخزن بس هي اللي وقعت،
  // مانرجّعش الفاتورة — دي فلوس على العميل واتقيدت صح. بنوصّل الخبر
  // على صفحة الفاتورة بدل ما نلغي بيعة تمام.
  redirect(
    stockMoveErr
      ? `/invoices/${invoice.id}?stock=failed`
      : `/invoices/${invoice.id}`,
  );
}

/** إلغاء فاتورة — بيلغي حركتها في الحساب كمان */
export async function voidInvoice(
  _prev: FormState,
  fd: FormData,
): Promise<FormState> {
  const { supabase, user, isEditor } = await requireUser();
  if (!isEditor) return { error: VIEWER_BLOCKED };

  const id = String(fd.get("id") ?? "");
  const reason = String(fd.get("reason") ?? "").trim();
  if (!id) return { error: "الفاتورة غير محددة" };
  if (!reason) return { error: "اكتب سبب الإلغاء" };

  const now = new Date().toISOString();
  const by = user.email ?? "";

  const { error } = await supabase
    .from("invoices")
    .update({
      is_voided: true,
      voided_reason: reason,
      voided_by: by,
      voided_at: now,
    })
    .eq("id", id)
    .eq("is_voided", false);
  if (error) return { error: `ما اتلغتش: ${error.message}` };

  const { error: le } = await supabase
    .from("customer_ledger")
    .update({
      is_voided: true,
      voided_reason: reason,
      voided_by: by,
      voided_at: now,
    })
    .eq("invoice_id", id)
    .eq("is_voided", false);
  if (le) return { error: `الفاتورة اتلغت بس الحركة لأ: ${le.message}` };

  // البضاعة ترجع المخزن. الحركة بتتلغي مش بتتمسح — الدفتر append-only.
  const { error: se } = await supabase
    .from("stock_movements")
    .update({
      is_voided: true,
      voided_reason: reason,
      voided_by: by,
      voided_at: now,
    })
    .eq("invoice_id", id)
    .eq("is_voided", false);

  revalidatePath(`/invoices/${id}`);
  revalidatePath("/invoices");
  revalidatePath("/customers");
  revalidatePath("/stock");
  return {
    ok: se
      ? `الفاتورة اتلغت واتشالت من حساب العميل — بس المخزن ما اترجعش (${se.message}), ظبّطه من الجرد.`
      : "الفاتورة اتلغت، واتشالت من حساب العميل، والبضاعة رجعت المخزن.",
  };
}
