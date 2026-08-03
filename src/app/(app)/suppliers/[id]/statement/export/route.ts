import { requireUser } from "@/lib/supabase/server";
import { toCSV, csvResponse, csvMoney } from "@/lib/csv";
import { ENTRY_LABEL } from "@/lib/sales";
import { todayISO } from "@/lib/dates";

export const dynamic = "force-dynamic";

/** كشف حساب مورد كـ CSV، بنفس فلترة الفترة اللي في الشاشة */
export async function GET(
  request: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const url = new URL(request.url);
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");

  const toDate = /^\d{4}-\d{2}-\d{2}$/.test(to ?? "") ? to! : todayISO();
  const fromDate = /^\d{4}-\d{2}-\d{2}$/.test(from ?? "") ? from! : null;

  const { supabase } = await requireUser();

  const [{ data: supplier }, { data: entries, error }] = await Promise.all([
    supabase.from("suppliers").select("name").eq("id", id).maybeSingle(),
    supabase
      .from("supplier_ledger")
      .select(
        "entry_type, amount, entry_date, description, recorded_by, is_voided, voided_reason",
      )
      .eq("supplier_id", id)
      .lte("entry_date", toDate)
      .order("entry_date")
      .order("recorded_at"),
  ]);

  if (error) {
    return new Response(`فشل التحميل: ${error.message}`, {
      status: 500,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  // الرصيد الجاري من أول السجل عشان يفضل صح حتى لو الكشف بيبدأ
  // من نص الفترة — زي الشاشة بالظبط
  let running = 0n;
  const rows: (string | number)[][] = [];

  for (const e of entries ?? []) {
    if (!e.is_voided) running += BigInt(e.amount);
    if (fromDate && e.entry_date < fromDate) continue;

    const amount = BigInt(e.amount);
    rows.push([
      e.entry_date,
      ENTRY_LABEL[e.entry_type] ?? e.entry_type,
      e.description ?? "",
      !e.is_voided && amount > 0n ? csvMoney(amount.toString()) : "",
      !e.is_voided && amount < 0n ? csvMoney((-amount).toString()) : "",
      e.is_voided ? "" : csvMoney(running.toString()),
      e.is_voided ? "ملغية" : "",
      e.voided_reason ?? "",
      e.recorded_by,
    ]);
  }

  const csv = toCSV(
    [
      "التاريخ",
      "النوع",
      "البيان",
      "علينا",
      "دفعنا",
      "الرصيد",
      "الحالة",
      "سبب الإلغاء",
      "سجّلها",
    ],
    rows,
  );

  return csvResponse(`كشف حساب ${supplier?.name ?? "مورد"}.csv`, csv);
}
