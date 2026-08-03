"use server";

import { revalidatePath } from "next/cache";
import { requireUser, VIEWER_BLOCKED } from "@/lib/supabase/server";
import { parseEGP, MoneyError } from "@/lib/money";

export interface FormState {
  error?: string;
  ok?: string;
}

/**
 * الأرصدة الافتتاحية للعملاء والموردين.
 *
 * نفس خطورة أرصدة العمال بالظبط: لو الوسيط عليه ٨٠ ألف من قبل
 * النظام وما اتسجلتش، كشف حسابه هيطلع ناقص ٨٠ ألف وهو هيوقّع عليه.
 * وعشان كده الحفظ بيرفض أي طرف ليه رصيد افتتاحي مسجّل قبل كده بدل
 * ما يزوّد عليه ويضاعف الرقم.
 *
 * الدالة واحدة للاتنين لأن الجدولين متطابقين في الشكل — الفرق بس
 * في اسم الجدول وعمود الطرف. لو اتكتبوا مرتين، أي تصليح في واحدة
 * كان هيفضل ناقص في التانية.
 */
async function saveOpenings(
  fd: FormData,
  cfg: {
    table: "customer_ledger" | "supplier_ledger";
    partyColumn: "customer_id" | "supplier_id";
    word: string;
    path: string;
  },
): Promise<FormState> {
  const { supabase, user, isEditor } = await requireUser();
  if (!isEditor) return { error: VIEWER_BLOCKED };

  const entryDate = String(fd.get("entry_date") ?? "");
  if (!entryDate) return { error: "تاريخ الأرصدة الافتتاحية مطلوب" };

  const ids = new Set<string>();
  for (const [key] of fd.entries()) {
    const m = /^debit_(.+)$/.exec(key);
    if (m) ids.add(m[1]);
  }

  const rows: { partyId: string; amount: number }[] = [];

  for (const id of ids) {
    const debitRaw = String(fd.get(`debit_${id}`) ?? "").trim();
    const creditRaw = String(fd.get(`credit_${id}`) ?? "").trim();
    if (debitRaw === "" && creditRaw === "") continue;

    let debit = 0n;
    let credit = 0n;
    try {
      if (debitRaw !== "") debit = parseEGP(debitRaw);
      if (creditRaw !== "") credit = parseEGP(creditRaw);
    } catch (e) {
      return { error: e instanceof MoneyError ? e.message : "مبلغ غير صالح" };
    }
    if (debit < 0n || credit < 0n) {
      return { error: "اكتب مبالغ موجبة — العمود هو اللي بيحدد الاتجاه" };
    }

    const net = debit - credit;
    if (net === 0n) continue;

    rows.push({ partyId: id, amount: Number(net) });
  }

  if (rows.length === 0) return { error: "مفيش أي رصيد متسجل" };

  // لو الفحص ده وقع وكمّلنا، الأرصدة بتتسجل تاني والرقم بيتضاعف
  const { data: already, error: alreadyError } = await supabase
    .from(cfg.table)
    .select(cfg.partyColumn)
    .eq("entry_type", "opening_balance")
    .eq("is_voided", false)
    .in(
      cfg.partyColumn,
      rows.map((r) => r.partyId),
    );

  if (alreadyError) {
    return {
      error: `ماقدرش يتأكد إن مفيش أرصدة افتتاحية مسجلة قبل كده (${alreadyError.message}). ماتسجلش حاجة — جرّب تاني.`,
    };
  }

  if ((already ?? []).length > 0) {
    return {
      error: `فيه ${already!.length} ${cfg.word} ليهم رصيد افتتاحي مسجل بالفعل. لو عايز تعدّله، الغي الحركة القديمة من كشف الحساب الأول.`,
    };
  }

  const common = {
    entry_type: "opening_balance",
    entry_date: entryDate,
    description: "رصيد افتتاحي عند بداية استخدام النظام",
    recorded_by: user.email ?? "",
  };

  // الإدخال متفرّع لأن كل جدول عمود الطرف فيه إجباري باسمه هو،
  // فما ينفعش صف واحد يرضي الاتنين
  const { error } =
    cfg.table === "customer_ledger"
      ? await supabase
          .from("customer_ledger")
          .insert(
            rows.map((r) => ({ ...common, customer_id: r.partyId, amount: r.amount })),
          )
      : await supabase
          .from("supplier_ledger")
          .insert(
            rows.map((r) => ({ ...common, supplier_id: r.partyId, amount: r.amount })),
          );

  if (error) return { error: `ماتسجلش: ${error.message}` };

  revalidatePath(cfg.path);
  revalidatePath("/");
  return { ok: `اتسجل رصيد افتتاحي لـ${rows.length} ${cfg.word}.` };
}

export async function saveCustomerOpenings(
  _prev: FormState,
  fd: FormData,
): Promise<FormState> {
  const res = await saveOpenings(fd, {
    table: "customer_ledger",
    partyColumn: "customer_id",
    word: "عميل",
    path: "/setup/customers",
  });
  if (res.ok) revalidatePath("/customers", "layout");
  return res;
}

export async function saveSupplierOpenings(
  _prev: FormState,
  fd: FormData,
): Promise<FormState> {
  const res = await saveOpenings(fd, {
    table: "supplier_ledger",
    partyColumn: "supplier_id",
    word: "مورد",
    path: "/setup/suppliers",
  });
  if (res.ok) revalidatePath("/suppliers", "layout");
  return res;
}
