import { requireUser } from "@/lib/supabase/server";
import { toCSV, csvResponse, csvMoney } from "@/lib/csv";
import { monthLabel } from "@/lib/dates";

export const dynamic = "force-dynamic";

/** ملخص مرتبات الشهر كـ CSV */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const now = new Date();
  const year = Number(url.searchParams.get("year")) || now.getFullYear();
  const month = Number(url.searchParams.get("month")) || now.getMonth() + 1;

  // requireUser بتعمل redirect لو مفيش جلسة — والقراءة متاحة لأي عضو
  const { supabase } = await requireUser();

  const { data: run } = await supabase
    .from("payroll_runs")
    .select("id, status")
    .eq("year", year)
    .eq("month", month)
    .maybeSingle();

  if (run?.status !== "finalized") {
    return new Response("الشهر ده لسه ما اتقفلش", {
      status: 409,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  const { data: slips, error } = await supabase
    .from("payslips")
    .select(
      "gross_earned, overtime_amount, absence_deduction, net_earned, balance_before, balance_after, days_present, days_absent_excused, days_absent_unexcused, employees(name, job_title)",
    )
    .eq("payroll_run_id", run.id);

  if (error) {
    return new Response(`فشل التحميل: ${error.message}`, {
      status: 500,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  const rows = [...(slips ?? [])]
    .sort((a, b) =>
      (a.employees?.name ?? "").localeCompare(b.employees?.name ?? "", "ar"),
    )
    .map((s) => [
      s.employees?.name ?? "",
      s.employees?.job_title ?? "",
      Number(s.days_present).toFixed(2),
      s.days_absent_excused,
      s.days_absent_unexcused,
      csvMoney(s.gross_earned),
      csvMoney(s.overtime_amount),
      csvMoney(s.absence_deduction),
      csvMoney(s.net_earned),
      csvMoney(s.balance_before),
      csvMoney(s.balance_after),
    ]);

  const csv = toCSV(
    [
      "الاسم",
      "الوظيفة",
      "أيام الحضور",
      "غياب بإذن",
      "غياب بدون إذن",
      "إجمالي المستحق",
      "إضافي",
      "خصم الغياب",
      "صافي المرتب",
      "الرصيد قبل",
      "الرصيد بعد",
    ],
    rows,
  );

  return csvResponse(`مرتبات ${monthLabel(year, month)}.csv`, csv);
}
