"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser, VIEWER_BLOCKED } from "@/lib/supabase/server";
import { parseEGP, MoneyError } from "@/lib/money";
import { parseKg, lineTotal, vatAmount } from "@/lib/sales";
import { loadSettings } from "@/lib/settings";

export interface FormState {
  error?: string;
  ok?: string;
}

interface ParsedLine {
  material_id: string;
  description: string | null;
  quantity_kg: number;
  unit_price: bigint;
  line_total: bigint;
  sort_order: number;
}

/**
 * بيحفظ فاتورة شراء كاملة: الرأس + البنود + حركة في حساب المورد.
 *
 * نفس منطق فاتورة البيع بالظبط، بس الاتجاه معكوس: فاتورة الشراء
 * بتزوّد اللي علينا للمورد، والمرتجع بينقّصه. الحسابات كلها بتتعمل
 * هنا في السيرفر — اللي في المتصفح معاينة بس.
 */
export async function createPurchase(
  _prev: FormState,
  fd: FormData,
): Promise<FormState> {
  const { supabase, user, isEditor } = await requireUser();
  if (!isEditor) return { error: VIEWER_BLOCKED };

  const supplierId = String(fd.get("supplier_id") ?? "");
  const invoiceDate = String(fd.get("invoice_date") ?? "");
  const kind = String(fd.get("kind") ?? "purchase");
  const supplierRef = String(fd.get("supplier_ref") ?? "").trim() || null;
  const notes = String(fd.get("notes") ?? "").trim() || null;

  if (!supplierId) return { error: "اختار المورد" };
  if (!invoiceDate) return { error: "التاريخ مطلوب" };
  if (kind !== "purchase" && kind !== "return")
    return { error: "نوع غير معروف" };

  // المورد بيحدد الضريبة، مش المستخدم
  const { data: supplier, error: supErr } = await supabase
    .from("suppliers")
    .select("id, name, is_vat")
    .eq("id", supplierId)
    .maybeSingle();
  if (supErr) return { error: `ماقدرش يقرا المورد: ${supErr.message}` };
  if (!supplier) return { error: "المورد مش موجود" };

  const settings = await loadSettings(supabase);
  const vatRate = supplier.is_vat ? (settings.vat_rate ?? "0") : "0";

  // البنود: material_N + desc_N + qty_N + price_N
  const indices = new Set<string>();
  for (const [key] of fd.entries()) {
    const m = /^material_(\d+)$/.exec(key);
    if (m) indices.add(m[1]);
  }

  const lines: ParsedLine[] = [];
  let sort = 0;

  for (const i of [...indices].sort((a, b) => Number(a) - Number(b))) {
    const materialId = String(fd.get(`material_${i}`) ?? "").trim();
    const qtyRaw = String(fd.get(`qty_${i}`) ?? "").trim();
    const priceRaw = String(fd.get(`price_${i}`) ?? "").trim();

    // سطر فاضي بالكامل = المستخدم ساب سطر مش مستعمله
    if (!materialId && !qtyRaw && !priceRaw) continue;
    if (!materialId) return { error: "في سطر من غير خامة" };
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
      material_id: materialId,
      description: String(fd.get(`desc_${i}`) ?? "").trim() || null,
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

  const seq =
    kind === "return" ? "purchase_return_number_seq" : "purchase_number_seq";
  const { data: numRow, error: numErr } = await supabase
    .rpc("next_document_number", { p_sequence: seq })
    .single();
  if (numErr) return { error: `ماقدرش يجيب رقم الفاتورة: ${numErr.message}` };

  const { data: purchase, error: purErr } = await supabase
    .from("purchase_invoices")
    .insert({
      kind,
      number: Number(numRow),
      supplier_id: supplierId,
      supplier_ref: supplierRef,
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

  if (purErr) return { error: `ماتسجلتش: ${purErr.message}` };

  const { error: itemsErr } = await supabase.from("purchase_items").insert(
    lines.map((l) => ({
      purchase_id: purchase.id,
      material_id: l.material_id,
      description: l.description,
      quantity_kg: l.quantity_kg,
      unit_price: Number(l.unit_price),
      line_total: Number(l.line_total),
      sort_order: l.sort_order,
    })),
  );

  if (itemsErr) {
    // الرأس اتسجل والبنود لأ — نشيل الرأس بدل ما تفضل فاتورة فاضية
    await supabase.from("purchase_invoices").delete().eq("id", purchase.id);
    return { error: `ماتسجلتش البنود: ${itemsErr.message}` };
  }

  const { error: ledgerErr } = await supabase.from("supplier_ledger").insert({
    supplier_id: supplierId,
    entry_type: kind === "return" ? "return" : "purchase",
    amount: Number(kind === "return" ? -total : total),
    entry_date: invoiceDate,
    description:
      kind === "return"
        ? `مرتجع مشتريات رقم ${purchase.number}`
        : `فاتورة شراء رقم ${purchase.number}`,
    purchase_id: purchase.id,
    recorded_by: user.email ?? "",
  });

  if (ledgerErr) {
    await supabase
      .from("purchase_items")
      .delete()
      .eq("purchase_id", purchase.id);
    await supabase.from("purchase_invoices").delete().eq("id", purchase.id);
    return { error: `ما اتقيدتش في الحساب: ${ledgerErr.message}` };
  }

  revalidatePath("/purchases");
  revalidatePath(`/suppliers/${supplierId}`);
  revalidatePath("/suppliers");
  redirect(`/purchases/${purchase.id}`);
}

/** إلغاء فاتورة شراء — بيلغي حركتها في حساب المورد كمان */
export async function voidPurchase(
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
    .from("purchase_invoices")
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
    .from("supplier_ledger")
    .update({
      is_voided: true,
      voided_reason: reason,
      voided_by: by,
      voided_at: now,
    })
    .eq("purchase_id", id)
    .eq("is_voided", false);
  if (le) return { error: `الفاتورة اتلغت بس الحركة لأ: ${le.message}` };

  revalidatePath(`/purchases/${id}`);
  revalidatePath("/purchases");
  revalidatePath("/suppliers");
  return { ok: "الفاتورة اتلغت واتشالت من حساب المورد." };
}
