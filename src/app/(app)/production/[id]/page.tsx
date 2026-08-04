import { BtnLink } from "@/components/btn-link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { orThrow } from "@/lib/db";
import { Money } from "@/components/money";
import { toBigInt } from "@/lib/money";
import { ViewerNote } from "@/components/viewer-note";
import { loadSettings } from "@/lib/settings";
import { formatDate, todayISO, monthRange } from "@/lib/dates";
import {
  overheadPerKg,
  overheadForOrder,
  fullOrderCost,
} from "@/lib/overhead";
import { IssueForm } from "./issue-form";
import { RunForm } from "./run-form";
import { CloseButtons } from "./close-buttons";

export const dynamic = "force-dynamic";

const STAGE_LABEL: Record<string, string> = {
  film: "فيلم",
  print: "مطبعة",
  cut: "مقص",
};
const KIND_LABEL: Record<string, string> = {
  own: "إنتاج بخامتنا",
  tolling_in: "تصنيع للغير",
  tolling_out: "تصنيع عند الغير",
};

export default async function WorkOrderPage(props: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await props.params;
  const { supabase, isEditor } = await requireUser();
  const settings = await loadSettings(supabase);

  const order = orThrow(
    await supabase
      .from("work_orders")
      .select(
        "id, number, order_date, kind, status, target_kg, tolerance_percent, description, notes, tolling_rate, tolling_invoice_id, tolling_purchase_id, cancelled_reason, product_items(name), customers(id, name), suppliers(id, name)",
      )
      .eq("id", id)
      .maybeSingle(),
    "أمر التشغيل",
  );

  if (!order) notFound();

  const recipe =
    orThrow(
      await supabase
        .from("work_order_recipe")
        .select("material_id, planned_kg, material_items(name)")
        .eq("work_order_id", id)
        .order("sort_order"),
      "الخلطة",
    ) ?? [];

  const runs =
    orThrow(
      await supabase
        .from("work_order_runs")
        .select(
          "id, stage, shift, run_date, input_kg, output_kg, waste_kg, notes, machines(name), output_item_id, product_items!work_order_runs_output_item_id_fkey(name)",
        )
        .eq("work_order_id", id)
        .order("run_date")
        .order("recorded_at"),
      "التشغيلات",
    ) ?? [];

  const issues =
    orThrow(
      await supabase
        .from("stock_movements")
        .select("material_id, quantity_kg, is_voided")
        .eq("work_order_id", id)
        .eq("movement_type", "issue_to_order"),
      "الخامات المصروفة",
    ) ?? [];

  const cost = orThrow(
    await supabase
      .from("work_order_cost")
      .select("material_cost, issued_kg, finished_kg, waste_kg")
      .eq("work_order_id", id)
      .maybeSingle(),
    "تكلفة الأمر",
  );

  const machines =
    orThrow(
      await supabase
        .from("machines")
        .select("id, name, stage")
        .eq("is_active", true)
        .order("sort_order"),
      "المكن",
    ) ?? [];

  const items =
    orThrow(
      await supabase
        .from("product_items")
        .select("id, name, category")
        .eq("is_active", true)
        .neq("category", "مصنعية")
        .order("sort_order"),
      "الأصناف",
    ) ?? [];

  // اللي اتصرف فعلاً لكل خامة (الملغي مش داخل)
  const issuedBy = new Map<string, number>();
  for (const m of issues) {
    if (m.is_voided || !m.material_id) continue;
    issuedBy.set(
      m.material_id,
      (issuedBy.get(m.material_id) ?? 0) + -Number(m.quantity_kg),
    );
  }

  const recipeLines = recipe.map((r) => ({
    materialId: r.material_id,
    name: r.material_items?.name ?? "خامة",
    plannedKg: Number(r.planned_kg),
    issuedKg: Number(issuedBy.get(r.material_id) ?? 0),
  }));

  const target = Number(order.target_kg);
  const finished = Number(cost?.finished_kg ?? 0);
  const totalWaste = Number(cost?.waste_kg ?? 0);
  const issuedKg = Number(cost?.issued_kg ?? 0);
  const materialCost = toBigInt(cost?.material_cost ?? 0);

  const tolerance = Number(order.tolerance_percent);
  const low = target * (1 - tolerance / 100);
  const high = target * (1 + tolerance / 100);
  const outsideTolerance = finished > 0 && (finished < low || finished > high);

  const maxWaste = Number(settings.max_waste_percent ?? "7");
  const wastePercent = issuedKg > 0 ? (totalWaste * 100) / issuedKg : 0;

  // نصيب الأمر من مصاريف الشهر اللي اتعمل فيه — بيتحسب على كيلوهات
  // نفس الشهر عشان القسمة تبقى على نفس الفترة اللي المصاريف بتاعتها
  const orderMonth = monthRange(
    Number(order.order_date.slice(0, 4)),
    Number(order.order_date.slice(5, 7)),
  );
  const monthCut =
    orThrow(
      await supabase
        .from("work_order_runs")
        .select("output_kg")
        .eq("stage", "cut")
        .gte("run_date", orderMonth.start)
        .lte("run_date", orderMonth.end),
      "تشغيلات الشهر",
    ) ?? [];

  const overhead = overheadPerKg(
    toBigInt(settings.monthly_overhead ?? "0"),
    monthCut.reduce((s, r) => s + Number(r.output_kg ?? 0), 0),
  );
  const overheadShare = overheadForOrder(overhead.perKg, finished);
  const fullCost = fullOrderCost(materialCost, overheadShare);

  // المصنعية: الأمر ده شغل بمقابل، والمقابل = التام × سعر الكيلو.
  // بيتحاسب في فاتورة عادية، والفاتورة بتترابط بالأمر عشان مايتحاسبش
  // مرتين.
  const isTolling = order.kind !== "own" && order.tolling_rate !== null;
  const tollingAmount =
    isTolling && finished > 0
      ? BigInt(Math.round(Number(order.tolling_rate) * finished))
      : 0n;

  let tollingItemId = "";
  if (isTolling && !order.tolling_invoice_id && order.kind === "tolling_in") {
    const { data: svc } = await supabase
      .from("product_items")
      .select("id")
      .eq("category", "مصنعية")
      .eq("is_active", true)
      .limit(1)
      .maybeSingle();
    tollingItemId = svc?.id ?? "";
  }

  const isOpen = order.status === "open";
  const party = order.customers ?? order.suppliers;

  return (
    <div className="grid gap-3">
      <div className="flex items-center gap-2 flex-wrap">
        <BtnLink href="/production" className="text-[14px]">
          رجوع
        </BtnLink>
        <h1 className="text-lg font-bold">
          أمر تشغيل رقم <span className="num">{order.number}</span>
        </h1>
        {order.status === "done" && (
          <span className="text-[12px] border border-line rounded px-1.5 py-0.5">
            خلص
          </span>
        )}
        {order.status === "cancelled" && (
          <span className="text-[12px] neg border border-negative/50 rounded px-1.5 py-0.5">
            ملغي
          </span>
        )}
        {order.kind !== "own" && (
          <span className="text-[12px] text-gold border border-gold/50 rounded px-1.5 py-0.5">
            {KIND_LABEL[order.kind]}
          </span>
        )}
        {isEditor && isOpen && (
          <div className="ms-auto">
            <CloseButtons id={id} />
          </div>
        )}
      </div>

      {order.status === "cancelled" && order.cancelled_reason && (
        <p className="card p-3 text-[13px] neg">
          الأمر ملغي: {order.cancelled_reason} — الخامات اللي اتصرفت
          والتشغيلات اللي اتسجلت بتفضل مكانها في المخزن.
        </p>
      )}

      {/* ملخص الأمر */}
      <section className="card p-4">
        <dl className="grid gap-x-8 gap-y-2 sm:grid-cols-3 text-[14px]">
          <div>
            <dt className="text-muted text-[13px]">الصنف</dt>
            <dd className="font-semibold">{order.product_items?.name}</dd>
          </div>
          <div>
            <dt className="text-muted text-[13px]">المطلوب</dt>
            <dd className="num font-semibold">{target} كيلو</dd>
          </div>
          <div>
            <dt className="text-muted text-[13px]">لحساب</dt>
            <dd>{party?.name ?? "المخزن"}</dd>
          </div>
          {order.description && (
            <div className="sm:col-span-3">
              <dt className="text-muted text-[13px]">المواصفات</dt>
              <dd>{order.description}</dd>
            </div>
          )}
          <div>
            <dt className="text-muted text-[13px]">التاريخ</dt>
            <dd className="num">{formatDate(order.order_date)}</dd>
          </div>
          <div>
            <dt className="text-muted text-[13px]">التفاوت المتفق عليه</dt>
            <dd className="num">
              {tolerance}٪ ({Math.round(low)} — {Math.round(high)} كيلو)
            </dd>
          </div>
          {order.tolling_rate !== null && (
            <div>
              <dt className="text-muted text-[13px]">مصنعية الكيلو</dt>
              <dd>
                <Money value={toBigInt(order.tolling_rate)} />
              </dd>
            </div>
          )}
        </dl>
      </section>

      {/*
        التكلفة الكاملة = خامات + نصيب الأمر من مصاريف الشهر. الحساب
        مكتوب بالأرقام عشان اللي بيبص عليه يعرف الرقم جه منين ويقدر
        يقول «ده مش مظبوط» بدل ما يصدّقه على عماه.
      */}
      {finished > 0 && (
        <section className="card p-4 grid gap-2">
          <h2 className="text-[14px] font-semibold">التكلفة الكاملة</h2>

          {overhead.reason === "ok" ? (
            <>
              <div className="grid gap-1 text-[14px]">
                <div className="flex justify-between gap-3 max-w-md">
                  <span className="text-muted">خامات اتصرفت</span>
                  <Money value={materialCost} />
                </div>
                <div className="flex justify-between gap-3 max-w-md">
                  <span className="text-muted">
                    نصيبه من مصاريف الشهر ({finished} كيلو ×{" "}
                    <Money value={overhead.perKg!} />)
                  </span>
                  <Money value={overheadShare!} />
                </div>
                <div className="flex justify-between gap-3 max-w-md border-t border-line pt-1 font-semibold">
                  <span>الإجمالي</span>
                  <Money value={fullCost!} />
                </div>
                <div className="flex justify-between gap-3 max-w-md">
                  <span className="text-muted">تكلفة كيلو التام</span>
                  <Money
                    value={BigInt(Math.round(Number(fullCost!) / finished))}
                  />
                </div>
              </div>
              <p className="text-[12px] text-muted leading-relaxed">
                نصيب المصاريف رقم تقديري: مصاريف الشهر مقسومة على كل
                الكيلوهات اللي طلعت تام فيه. مش قياس فعلي لكهربا الأمر ده.
              </p>
            </>
          ) : (
            <>
              <div className="flex justify-between gap-3 max-w-md text-[14px]">
                <span className="text-muted">خامات اتصرفت</span>
                <Money value={materialCost} />
              </div>
              <p className="text-[13px] text-muted leading-relaxed">
                {overhead.reason === "no_overhead"
                  ? "ده الخامات بس — المرتبات والكهربا والإيجار مش داخلين. حط مصاريف الشهر في الإعدادات عشان تشوف التكلفة الكاملة."
                  : "لسه مفيش تام طلع في الشهر ده، فمفيش كيلوهات المصاريف تتوزّع عليها."}
              </p>
              {overhead.reason === "no_overhead" && (
                <BtnLink href="/settings" className="w-fit text-[13px]">
                  حط مصاريف الشهر
                </BtnLink>
              )}
            </>
          )}
        </section>
      )}

      {isTolling && (
        <section className="card p-4 grid gap-2">
          <h2 className="text-[14px] font-semibold">
            {order.kind === "tolling_in"
              ? "المصنعية المستحقة لك"
              : "المصنعية المستحقة عليك"}
          </h2>

          {finished === 0 ? (
            <p className="text-[13px] text-muted">
              لسه مفيش تام طالع من الأمر، فمفيش مصنعية تتحاسب. سجّل تشغيلة
              المقص الأول.
            </p>
          ) : (
            <>
              <p className="text-[14px]">
                <span className="num">{finished}</span> كيلو ×{" "}
                <Money value={toBigInt(order.tolling_rate)} /> ={" "}
                <strong>
                  <Money value={tollingAmount} />
                </strong>
              </p>

              {order.kind === "tolling_in" ? (
                order.tolling_invoice_id ? (
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[13px] pos">
                      اتحاسب عليه بفاتورة.
                    </span>
                    <BtnLink href={`/invoices/${order.tolling_invoice_id}`} className="text-[13px]">
                      افتح الفاتورة
                    </BtnLink>
                  </div>
                ) : isEditor && tollingItemId && order.customers?.id ? (
                  <BtnLink variant="primary" href={`/invoices/new?customer=${order.customers.id}&item=${tollingItemId}&qty=${finished}&price=${(Number(order.tolling_rate) / 100).toFixed(2)}&desc=${encodeURIComponent(`مصنعية أمر رقم ${order.number}`)}&order=${order.id}`} className="w-fit text-[14px]">
                    اعمل فاتورة المصنعية
                  </BtnLink>
                ) : (
                  <p className="text-[13px] text-muted">
                    {!order.customers?.id
                      ? "الأمر مالوش عميل محدد، فمينفعش تتعمل له فاتورة."
                      : "لسه ماتحاسبش عليه."}
                  </p>
                )
              ) : order.tolling_purchase_id ? (
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[13px] pos">اتحاسب بفاتورة شراء.</span>
                  <BtnLink href={`/purchases/${order.tolling_purchase_id}`} className="text-[13px]">
                    افتح الفاتورة
                  </BtnLink>
                </div>
              ) : (
                <p className="text-[13px] text-muted">
                  ده شغل عند مورد — سجّله فاتورة شراء عليه ببند «مصنعية تصنيع
                  عند الغير».
                </p>
              )}
            </>
          )}
        </section>
      )}

      {/* الأرقام */}
      <div className="grid gap-3 sm:grid-cols-4">
        <section className="card p-3">
          <h2 className="text-[13px] font-semibold text-muted mb-1">
            خامات اتصرفت
          </h2>
          <div className="num !text-[20px] font-semibold">{issuedKg} كيلو</div>
        </section>
        <section className="card p-3">
          <h2 className="text-[13px] font-semibold text-muted mb-1">
            تكلفة الخامات
          </h2>
          <Money value={materialCost} className="!text-[20px] font-semibold" />
        </section>
        <section className="card p-3">
          <h2 className="text-[13px] font-semibold text-muted mb-1">
            تام طالع
          </h2>
          <div className="num !text-[20px] font-semibold">{finished} كيلو</div>
          {outsideTolerance && (
            <p className="text-[12px] text-gold mt-1">بره التفاوت المتفق عليه</p>
          )}
        </section>
        <section className="card p-3">
          <h2 className="text-[13px] font-semibold text-muted mb-1">الهالك</h2>
          <div className="num !text-[20px] font-semibold">{totalWaste} كيلو</div>
          {issuedKg > 0 && (
            <p
              className={`text-[12px] mt-1 ${wastePercent > maxWaste ? "neg" : "text-muted"}`}
            >
              <span className="num">{wastePercent.toFixed(1)}٪</span>
              {wastePercent > maxWaste ? ` — فوق الـ${maxWaste}٪` : ""}
            </p>
          )}
        </section>
      </div>

      {/* الخلطة والصرف */}
      <section className="card overflow-hidden">
        <h2 className="text-[13px] font-semibold text-muted px-3 py-2 border-b border-line">
          الخلطة والصرف
        </h2>
        <div className="p-4">
          {recipeLines.length === 0 ? (
            <p className="text-center text-muted text-[14px] py-2">
              مفيش خلطة متكتبة على الأمر ده.
            </p>
          ) : isEditor && isOpen ? (
            <IssueForm orderId={id} today={todayISO()} recipe={recipeLines} />
          ) : (
            <div className="overflow-x-auto">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>الخامة</th>
                    <th className="w-28">في الخلطة</th>
                    <th className="w-28">اتصرف</th>
                  </tr>
                </thead>
                <tbody>
                  {recipeLines.map((r) => (
                    <tr key={r.materialId}>
                      <td>{r.name}</td>
                      <td className="num">{r.plannedKg}</td>
                      <td className="num">{r.issuedKg}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!isEditor && <ViewerNote what="صرف الخامات" />}
            </div>
          )}
        </div>
      </section>

      {/* التشغيلات */}
      <section className="card overflow-hidden">
        <h2 className="text-[13px] font-semibold text-muted px-3 py-2 border-b border-line">
          التشغيلات
        </h2>
        {runs.length === 0 ? (
          <p className="p-4 text-center text-muted text-[14px]">
            مفيش تشغيلات لسه.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead>
                <tr>
                  <th className="w-28">التاريخ</th>
                  <th className="w-20">المرحلة</th>
                  <th>الماكينة</th>
                  <th className="w-16">وردية</th>
                  <th>الطالع</th>
                  <th className="w-20">داخل</th>
                  <th className="w-20">طالع</th>
                  <th className="w-20">هالك</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((r) => (
                  <tr key={r.id}>
                    <td className="num !text-start">{formatDate(r.run_date)}</td>
                    <td className="text-[13px]">{STAGE_LABEL[r.stage]}</td>
                    <td className="text-[13px]">{r.machines?.name ?? "—"}</td>
                    <td className="text-[13px]">
                      {r.shift === "night" ? "ليل" : "صبح"}
                    </td>
                    <td className="text-[13px]">
                      {r.product_items?.name ?? "—"}
                    </td>
                    <td className="num">{Number(r.input_kg) || "—"}</td>
                    <td className="num font-medium">{Number(r.output_kg)}</td>
                    <td className="num">{Number(r.waste_kg) || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {isEditor && isOpen && (
        <section className="card overflow-hidden">
          <h2 className="text-[13px] font-semibold text-muted px-3 py-2 border-b border-line">
            سجّل تشغيلة
          </h2>
          <div className="p-4">
            <RunForm
              orderId={id}
              today={todayISO()}
              machines={machines}
              items={items}
            />
          </div>
        </section>
      )}

      {order.notes && (
        <p className="text-[13px] text-muted">{order.notes}</p>
      )}
    </div>
  );
}
