import { requireUser } from "@/lib/supabase/server";
import { toCSV, csvResponse } from "@/lib/csv";
import { monthRange, monthLabel } from "@/lib/dates";

const STAGE_LABEL: Record<string, string> = {
  film: "فيلم",
  print: "طباعة",
  cut: "مقص",
};

/** تشغيلات الشهر سطر سطر — عشان يتفلتر ويتجمّع في Excel براحته */
export async function GET(req: Request) {
  const { supabase } = await requireUser();
  const url = new URL(req.url);
  const now = new Date();
  const year = Number(url.searchParams.get("year")) || now.getFullYear();
  const month = Number(url.searchParams.get("month")) || now.getMonth() + 1;
  const { start, end } = monthRange(year, month);

  const { data, error } = await supabase
    .from("work_order_runs")
    .select(
      "run_date, stage, shift, output_kg, waste_kg, machines(name), work_orders(number), product_items:output_item_id(name)",
    )
    .gte("run_date", start)
    .lte("run_date", end)
    .order("run_date");

  if (error) return new Response(error.message, { status: 500 });

  const rows = (data ?? []).map((r) => {
    const out = Number(r.output_kg ?? 0);
    const w = Number(r.waste_kg ?? 0);
    const base = out + w;
    return [
      r.run_date,
      r.work_orders?.number ?? "",
      STAGE_LABEL[r.stage] ?? r.stage,
      r.machines?.name ?? "",
      r.shift === "night" ? "ليل" : "نهار",
      r.product_items?.name ?? "",
      out,
      w,
      base > 0 ? ((w * 100) / base).toFixed(1) : "",
    ];
  });

  return csvResponse(
    `الإنتاج-${monthLabel(year, month)}.csv`,
    toCSV(
      [
        "التاريخ",
        "أمر التشغيل",
        "المرحلة",
        "الماكينة",
        "الوردية",
        "الصنف الطالع",
        "الطالع (كيلو)",
        "الهالك (كيلو)",
        "نسبة الهالك %",
      ],
      rows,
    ),
  );
}
