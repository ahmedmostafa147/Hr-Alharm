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

  revalidatePath("/invoices");
  revalidatePath(`/customers/${customerId}`);
  revalidatePath("/customers");
  redirect(`/invoices/${invoice.id}`);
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

  revalidatePath(`/invoices/${id}`);
  revalidatePath("/invoices");
  revalidatePath("/customers");
  return { ok: "الفاتورة اتلغت واتشالت من حساب العميل." };
}
