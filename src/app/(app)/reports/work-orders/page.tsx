import Link from "next/link";
import { BtnLink } from "@/components/btn-link";
import { requireUser } from "@/lib/supabase/server";
import { orThrow } from "@/lib/db";
import { loadSettings } from "@/lib/settings";
import { PrintButton } from "@/components/print-button";
import { PrintHeader } from "@/components/print-header";
import { ScreenIntro } from "@/components/screen-intro";
import { Money } from "@/components/money";
import { toBigInt } from "@/lib/money";
import { docRef } from "@/lib/doc-ref";
import { monthLabel, monthRange, formatDate } from "@/lib/dates";
import {
  overheadPerKg,
  overheadForOrder,
  fullOrderCost,
} from "@/lib/overhead";
import { MONTH_NAMES } from "@/lib/settings";

export const dynamic = "force-dynamic";

const KIND_LABEL: Record<string, string> = {
  own: "شغلنا",
  tolling_in: "تصنيع للغير",
  tolling_out: "تصنيع عند الغير",
};

const STATUS_LABEL: Record<string, string> = {
  open: "مفتوح",
  done: "مقفول",
  cancelled: "ملغي",
};

const kg = (n: number) => n.toLocaleString("ar-EG", { maximumFractionDigits: 3 });

export default async function WorkOrdersReport(props: {
  searchParams: Promise<{ year?: string; month?: string }>;
}) {
  const sp = await props.searchParams;
  const now = new Date();
  const year = Number(sp.year) || now.getFullYear();
  const month = Number(sp.month) || now.getMonth() + 1;

  const { supabase } = await requireUser();
  const settings = await loadSettings(supabase);
  const { start, end } = monthRange(year, month);

  const orders =
    orThrow(
      await supabase
        .from("work_orders")
        .select(
          "id, number, order_date, kind, status, target_kg, product_items(name), customers(name)",
        )
        .gte("order_date", start)
        .lte("order_date", end)
        .order("number"),
      "أوامر التشغيل",
    ) ?? [];

  const costs =
    orders.length === 0
      ? []
      : (orThrow(
          await supabase
            .from("work_order_cost")
            .select(
              "work_order_id, material_cost, issued_kg, finished_kg, waste_kg",
            )
            .in(
              "work_order_id",
              orders.map((o) => o.id),
            ),
          "تكلفة الأوامر",
        ) ?? []);

  const costOf = new Map(costs.map((c) => [c.work_order_id, c]));

  // نصيب الكيلو من مصاريف الشهر. الكيلوهات هنا من كل الأوامر اللي
  // اشتغلت في الشهر — مش أوامر الشهر ده بس — لأن المصاريف بتتدفع
  // على اللي خرج من المصنع فعلاً في الشهر.
  const monthRuns =
    orThrow(
      await supabase
        .from("work_order_runs")
        .select("output_kg")
        .eq("stage", "cut")
        .gte("run_date", start)
        .lte("run_date", end),
      "تشغيلات الشهر",
    ) ?? [];

  const monthKg = monthRuns.reduce((s, r) => s + Number(r.output_kg ?? 0), 0);
  const overhead = overheadPerKg(
    toBigInt(settings.monthly_overhead ?? "0"),
    monthKg,
  );

  const rows = orders.map((o) => {
    const c = costOf.get(o.id);
    const materialCost = toBigInt(c?.material_cost ?? 0);
    const finished = Number(c?.finished_kg ?? 0);
    const issued = Number(c?.issued_kg ?? 0);
    const waste = Number(c?.waste_kg ?? 0);
    return {
      ...o,
      materialCost,
      issued,
      finished,
      waste,
      // تكلفة الكيلو التام = كل تكلفة الخامات ÷ اللي طلع تام فعلاً.
      // الهالك داخل في الرقم ده لأنه اتدفع فيه خامة زيه زي التام.
      perKg:
        finished > 0
          ? BigInt(Math.round(Number(materialCost) / finished))
          : null,
      overheadShare: overheadForOrder(overhead.perKg, finished),
      fullCost: fullOrderCost(
        materialCost,
        overheadForOrder(overhead.perKg, finished),
      ),
    };
  });

  const totals = rows.reduce(
    (s, r) => ({
      cost: s.cost + r.materialCost,
      issued: s.issued + r.issued,
      finished: s.finished + r.finished,
      waste: s.waste + r.waste,
      overhead: s.overhead + (r.overheadShare ?? 0n),
    }),
    { cost: 0n, issued: 0, finished: 0, waste: 0, overhead: 0n },
  );

  const years = [year - 1, year, year + 1];

  return (
    <div className="grid gap-3">
      <ScreenIntro
        title="تكلفة أوامر التشغيل"
        what="كل أمر تشغيل في الشهر: صرف كام كيلو خامة وبكام، وطلع منه كام تام، وتكلفة الكيلو التام."
        warning="نصيب المصاريف رقم تقديري مبني على قسمة بسيطة — مش قياس فعلي. اقرا السطر اللي تحت وشوف الأرقام جاية منين قبل ما تبني عليها تسعيرة."
      />

      <div className="no-print flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <BtnLink href="/reports" className="text-[14px]">
            رجوع
          </BtnLink>
          <h1 className="text-lg font-bold">
            أوامر {monthLabel(year, month)}
          </h1>
        </div>
        <PrintButton label="طباعة / حفظ PDF" />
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

      {/*
        الحساب مكتوب بالأرقام على الشاشة عشان صاحب المصنع يقدر يراجعه
        بنفسه. لو الرقم ظهر من غير ما حد يعرف جه منين، محدش هيصدّقه
        ومحدش هيقدر يصلّحه.
      */}
      <section className="card p-4 grid gap-2">
        <h2 className="text-[14px] font-semibold">
          نصيب الكيلو من مصاريف الشهر
        </h2>

        {overhead.reason === "no_overhead" ? (
          <>
            <p className="text-[13px] text-muted">
              مصاريف الشهر مش متحطّة، فالجدول بيوري تكلفة الخامات بس.
              التكلفة دي <strong>مش التكلفة الحقيقية</strong> — المرتبات
              والكهربا والإيجار مش داخلين فيها.
            </p>
            <BtnLink href="/settings" className="w-fit text-[13px]">
              حط مصاريف الشهر
            </BtnLink>
          </>
        ) : overhead.reason === "no_production" ? (
          <p className="text-[13px] text-muted">
            مفيش تام طلع في {monthLabel(year, month)}، فمفيش كيلوهات
            المصاريف تتوزّع عليها.
          </p>
        ) : (
          <>
            <p className="text-[14px] leading-relaxed">
              مصاريف الشهر <Money value={overhead.monthlyOverhead} /> ÷{" "}
              <span className="num">{kg(overhead.monthlyKg)}</span> كيلو تام ={" "}
              <strong>
                <Money value={overhead.perKg!} />
              </strong>{" "}
              على كل كيلو.
            </p>
            <p className="text-[13px] text-muted leading-relaxed">
              كل أمر بياخد نصيبه بقد اللي طلع منه تام. القسمة دي تقريبية عن
              قصد: كل كيلو بيتحمّل نفس النصيب سواء طلع من ماكينة بتاكل كهربا
              كتير ولا قليل. لو الرقم ده باين غلط، غيّر مصاريف الشهر من
              الإعدادات وشوف الفرق.
            </p>
          </>
        )}
      </section>

      <PrintHeader
        title={`تكلفة أوامر التشغيل — ${monthLabel(year, month)}`}
        settings={settings}
        docRef={docRef("work_orders", year, month)}
      />

      {rows.length === 0 ? (
        <div className="card p-6 text-center text-muted text-[14px]">
          مفيش أوامر تشغيل مفتوحة في {monthLabel(year, month)}.
        </div>
      ) : (
        <section className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead>
                <tr>
                  <th className="w-16">رقم</th>
                  <th className="w-24">التاريخ</th>
                  <th>الصنف والعميل</th>
                  <th className="w-24">الحالة</th>
                  <th className="w-24">مصروف</th>
                  <th className="w-28">تكلفة الخامات</th>
                  <th className="w-24">تام</th>
                  <th className="w-24">هالك</th>
                  <th className="w-28">نصيبه من المصاريف</th>
                  <th className="w-28">التكلفة الكاملة</th>
                  <th className="w-28">تكلفة كيلو التام</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="num !text-start">
                      <Link
                        href={`/production/${r.id}`}
                        className="text-accent hover:underline"
                      >
                        {r.number}
                      </Link>
                    </td>
                    <td className="num !text-start text-[13px]">
                      {formatDate(r.order_date)}
                    </td>
                    <td className="text-[14px]">
                      {r.product_items?.name ?? "—"}
                      <span className="block text-[12px] text-muted">
                        {r.customers?.name ?? KIND_LABEL[r.kind] ?? ""}
                      </span>
                    </td>
                    <td className="text-[13px]">
                      {STATUS_LABEL[r.status] ?? r.status}
                    </td>
                    <td className="num">{kg(r.issued)}</td>
                    <td className="money">
                      <Money value={r.materialCost} />
                    </td>
                    <td className="num">{kg(r.finished)}</td>
                    <td className="num">{kg(r.waste)}</td>
                    <td className="money">
                      {r.overheadShare === null ? (
                        <span className="text-muted">—</span>
                      ) : (
                        <Money value={r.overheadShare} />
                      )}
                    </td>
                    <td className="money font-semibold">
                      {r.fullCost === null ? (
                        <span className="text-muted">—</span>
                      ) : (
                        <Money value={r.fullCost} />
                      )}
                    </td>
                    <td className="money">
                      {r.perKg === null ? (
                        <span className="text-muted">—</span>
                      ) : (
                        <Money value={r.perKg} />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="font-semibold">
                  <td colSpan={4}>الإجمالي</td>
                  <td className="num">{kg(totals.issued)}</td>
                  <td className="money">
                    <Money value={totals.cost} />
                  </td>
                  <td className="num">{kg(totals.finished)}</td>
                  <td className="num">{kg(totals.waste)}</td>
                  <td className="money">
                    {overhead.perKg === null ? (
                      <span className="text-muted">—</span>
                    ) : (
                      <Money value={totals.overhead} />
                    )}
                  </td>
                  <td className="money font-semibold">
                    {overhead.perKg === null ? (
                      <span className="text-muted">—</span>
                    ) : (
                      <Money value={totals.cost + totals.overhead} />
                    )}
                  </td>
                  <td className="money">
                    {totals.finished > 0 ? (
                      <Money
                        value={BigInt(
                          Math.round(Number(totals.cost) / totals.finished),
                        )}
                      />
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
      )}

      <p className="text-[13px] text-muted no-print">
        الأمر اللي لسه مفتوح أرقامه ناقصة — لسه بيتصرف عليه وبيتسجّل عليه
        تشغيلات. تكلفة الكيلو بتبقى نهائية بعد ما الأمر يتقفل.
      </p>
    </div>
  );
}
