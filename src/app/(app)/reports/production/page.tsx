import Link from "next/link";
import { requireUser } from "@/lib/supabase/server";
import { orThrow } from "@/lib/db";
import { loadSettings } from "@/lib/settings";
import { PrintButton } from "@/components/print-button";
import { PrintHeader } from "@/components/print-header";
import { ScreenIntro } from "@/components/screen-intro";
import { docRef } from "@/lib/doc-ref";
import { monthLabel, monthRange } from "@/lib/dates";
import { MONTH_NAMES } from "@/lib/settings";

export const dynamic = "force-dynamic";

const STAGE_LABEL: Record<string, string> = {
  film: "فيلم",
  print: "طباعة",
  cut: "مقص",
};

const kg = (n: number) => n.toLocaleString("ar-EG", { maximumFractionDigits: 3 });

/** نسبة الهالك من إجمالي اللي خرج من المرحلة (تام + هالك) */
function wastePercent(output: number, waste: number): number | null {
  const base = output + waste;
  return base > 0 ? (waste * 100) / base : null;
}

function PercentCell({ value, max }: { value: number | null; max: number }) {
  if (value === null) return <td className="num text-muted">—</td>;
  return (
    <td className={`num ${value > max ? "neg font-semibold" : ""}`}>
      {value.toFixed(1)}٪
    </td>
  );
}

export default async function ProductionReport(props: {
  searchParams: Promise<{ year?: string; month?: string }>;
}) {
  const sp = await props.searchParams;
  const now = new Date();
  const year = Number(sp.year) || now.getFullYear();
  const month = Number(sp.month) || now.getMonth() + 1;

  const { supabase } = await requireUser();
  const settings = await loadSettings(supabase);
  const maxWaste = Number(settings.max_waste_percent ?? "7");
  const { start, end } = monthRange(year, month);

  const runs =
    orThrow(
      await supabase
        .from("work_order_runs")
        .select(
          "id, stage, shift, run_date, output_kg, waste_kg, machines(name), work_orders(number)",
        )
        .gte("run_date", start)
        .lte("run_date", end)
        .order("run_date"),
      "التشغيلات",
    ) ?? [];

  type Tally = { output: number; waste: number; runs: number };
  const blank = (): Tally => ({ output: 0, waste: 0, runs: 0 });
  const add = (t: Tally, out: number, w: number) => {
    t.output += out;
    t.waste += w;
    t.runs += 1;
  };

  const byMachine = new Map<string, Tally>();
  const byShift = new Map<string, Tally>();
  const byStage = new Map<string, Tally>();
  const total = blank();

  for (const r of runs) {
    const out = Number(r.output_kg ?? 0);
    const w = Number(r.waste_kg ?? 0);
    const machine = r.machines?.name ?? "من غير ماكينة";
    const shift = r.shift === "night" ? "ليل" : "نهار";
    const stage = STAGE_LABEL[r.stage] ?? r.stage;

    for (const [map, key] of [
      [byMachine, machine],
      [byShift, shift],
      [byStage, stage],
    ] as const) {
      const t = map.get(key) ?? blank();
      add(t, out, w);
      map.set(key, t);
    }
    add(total, out, w);
  }

  // التام بيتحسب من المقص بس — البكر الطالع من الفيلم لسه هيتقص،
  // فجمع المرحلتين بيعدّ نفس الكيلو مرتين
  const finished = runs
    .filter((r) => r.stage === "cut")
    .reduce((s, r) => s + Number(r.output_kg ?? 0), 0);

  const rows = (map: Map<string, Tally>) =>
    [...map.entries()].sort((a, b) => b[1].output - a[1].output);

  const section = (title: string, map: Map<string, Tally>, col: string) => (
    <section className="card overflow-hidden break-inside-avoid">
      <h2 className="text-[13px] font-semibold text-muted px-3 py-2 border-b border-line">
        {title}
      </h2>
      <div className="overflow-x-auto">
        <table className="tbl">
          <thead>
            <tr>
              <th>{col}</th>
              <th className="w-20">تشغيلات</th>
              <th className="w-28">الطالع</th>
              <th className="w-28">الهالك</th>
              <th className="w-24">نسبته</th>
            </tr>
          </thead>
          <tbody>
            {rows(map).map(([name, t]) => (
              <tr key={name}>
                <td className="font-medium text-[14px]">{name}</td>
                <td className="num">{t.runs}</td>
                <td className="num">{kg(t.output)}</td>
                <td className="num">{kg(t.waste)}</td>
                <PercentCell value={wastePercent(t.output, t.waste)} max={maxWaste} />
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );

  const years = [year - 1, year, year + 1];
  const totalPercent = wastePercent(total.output, total.waste);

  return (
    <div className="grid gap-3">
      <ScreenIntro
        title="تقرير الإنتاج"
        what="الطالع والهالك في الشهر، مقسّمين على الماكينات والورديات والمراحل. ده اللي بيوريك أنهي ماكينة بتهلّك أكتر من غيرها وأنهي وردية."
        warning={`النسبة اللي بالأحمر معناها الهالك عدّى ${maxWaste}٪ — الحد اللي انت ضابطه في الإعدادات. رقم واحد عالي ممكن يكون خامة وحشة، بس لو نفس الماكينة عالية كل شهر يبقى في حاجة في المكنة نفسها أو في اللي بيشغّلها.`}
      />

      <div className="no-print flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <Link href="/reports" className="btn text-[14px]">
            رجوع
          </Link>
          <h1 className="text-lg font-bold">إنتاج {monthLabel(year, month)}</h1>
        </div>
        <div className="flex gap-2">
          <Link
            href={`/reports/production/export?year=${year}&month=${month}`}
            className="btn text-[14px]"
            prefetch={false}
          >
            تصدير Excel
          </Link>
          <PrintButton label="طباعة / حفظ PDF" />
        </div>
      </div>

      <form className="no-print card p-3 flex items-end gap-2 flex-wrap">
        <div>
          <label className="label" htmlFor="month">
            الشهر
          </label>
          <select
            id="month"
            name="month"
            defaultValue={month}
            className="field !w-auto"
          >
            {MONTH_NAMES.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="year">
            السنة
          </label>
          <select
            id="year"
            name="year"
            defaultValue={year}
            className="field !w-auto"
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
        <button className="btn btn-primary text-[14px]" type="submit">
          اعرض
        </button>
      </form>

      <PrintHeader
        title={`تقرير الإنتاج — ${monthLabel(year, month)}`}
        settings={settings}
        docRef={docRef("production", year, month)}
      />

      {runs.length === 0 ? (
        <div className="card p-6 text-center text-muted text-[14px]">
          مفيش أي تشغيلة متسجلة في {monthLabel(year, month)}.
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <section className="card p-4">
              <h2 className="text-[13px] font-semibold text-muted mb-1">
                التام (من المقص)
              </h2>
              <p className="text-[24px] font-bold num">{kg(finished)}</p>
              <p className="text-[12px] text-muted">كيلو</p>
            </section>
            <section className="card p-4">
              <h2 className="text-[13px] font-semibold text-muted mb-1">
                إجمالي الهالك
              </h2>
              <p className="text-[24px] font-bold num">{kg(total.waste)}</p>
              <p className="text-[12px] text-muted">كيلو من كل المراحل</p>
            </section>
            <section className="card p-4">
              <h2 className="text-[13px] font-semibold text-muted mb-1">
                نسبة الهالك
              </h2>
              <p
                className={`text-[24px] font-bold num ${
                  totalPercent !== null && totalPercent > maxWaste ? "neg" : ""
                }`}
              >
                {totalPercent === null ? "—" : `${totalPercent.toFixed(1)}٪`}
              </p>
              <p className="text-[12px] text-muted">المسموح {maxWaste}٪</p>
            </section>
          </div>

          {section("بالماكينة", byMachine, "الماكينة")}
          {section("بالوردية", byShift, "الوردية")}
          {section("بالمرحلة", byStage, "المرحلة")}
        </>
      )}

      <p className="text-[13px] text-muted no-print">
        «الطالع» هنا مجموع كل المراحل، فالكيلو اللي عدّى على الفيلم وبعدين على
        المقص بيتعدّ في الاتنين. الرقم اللي بيتباع هو «التام من المقص» فوق.
      </p>
    </div>
  );
}
