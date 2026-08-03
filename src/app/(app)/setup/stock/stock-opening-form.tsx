"use client";

import { useActionState, useState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { saveStockOpenings, type StockOpeningState } from "../stock-actions";

export interface OpeningItem {
  id: string;
  name: string;
  category: string;
  kind: "material" | "product";
  hasOpening: boolean;
}

export function StockOpeningForm({
  today,
  isThirdParty,
  materials,
  products,
}: {
  today: string;
  isThirdParty: boolean;
  materials: OpeningItem[];
  products: OpeningItem[];
}) {
  const [state, formAction] = useActionState<StockOpeningState, FormData>(
    saveStockOpenings,
    {},
  );
  const [filled, setFilled] = useState<Record<string, string>>({});

  const count = Object.values(filled).filter((v) => v.trim()).length;

  const table = (
    title: string,
    rows: OpeningItem[],
    withCost: boolean,
    hint: string,
  ) => {
    const open = rows.filter((r) => !r.hasOpening);
    const locked = rows.filter((r) => r.hasOpening);
    if (rows.length === 0) return null;

    return (
      <section className="card overflow-hidden">
        <div className="px-3 py-2 border-b border-line">
          <h2 className="text-[13px] font-semibold text-muted">{title}</h2>
          <p className="text-[12px] text-muted mt-0.5">{hint}</p>
        </div>

        {open.length === 0 ? (
          <p className="p-4 text-center text-muted text-[14px]">
            كل الأصناف دي ليها رصيد مسجّل.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead>
                <tr>
                  <th>الصنف</th>
                  <th className="w-32">الكمية (كيلو)</th>
                  {withCost && <th className="w-36">تكلفة الكيلو</th>}
                </tr>
              </thead>
              <tbody>
                {open.map((r) => (
                  <tr key={r.id}>
                    <td className="font-medium text-[14px]">
                      {r.name}
                      {r.category && (
                        <span className="block text-[12px] text-muted">
                          {r.category}
                        </span>
                      )}
                    </td>
                    <td>
                      <input
                        name={`${r.kind}_kg_${r.id}`}
                        value={filled[r.id] ?? ""}
                        onChange={(e) =>
                          setFilled((f) => ({ ...f, [r.id]: e.target.value }))
                        }
                        inputMode="decimal"
                        placeholder="—"
                        aria-label={`كمية ${r.name}`}
                        className="field !w-28 num"
                        dir="ltr"
                      />
                    </td>
                    {withCost && (
                      <td>
                        <input
                          name={`material_cost_${r.id}`}
                          inputMode="decimal"
                          placeholder="بالجنيه"
                          aria-label={`تكلفة كيلو ${r.name}`}
                          className="field !w-32 num"
                          dir="ltr"
                        />
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {locked.length > 0 && (
          <p className="px-3 py-2 text-[12px] text-muted border-t border-line">
            {locked.length} صنف ليهم رصيد مسجّل قبل كده ومش ظاهرين هنا:{" "}
            {locked
              .slice(0, 6)
              .map((l) => l.name)
              .join("، ")}
            {locked.length > 6 && ` و${locked.length - 6} غيرهم`}.
          </p>
        )}
      </section>
    );
  };

  return (
    <form action={formAction} className="grid gap-3">
      <input
        type="hidden"
        name="is_third_party"
        value={isThirdParty ? "yes" : "no"}
      />

      <div className="card p-4 grid gap-3">
        <div>
          <label className="label" htmlFor="entry_date">
            تاريخ الأرصدة
          </label>
          <input
            id="entry_date"
            name="entry_date"
            type="date"
            defaultValue={today}
            required
            className="field !w-auto"
            dir="ltr"
          />
          <p className="text-[12px] text-muted mt-1">
            اليوم اللي الأرقام دي كانت صح فيه — يعني يوم الجرد الفعلي، مش
            بالضرورة النهاردة.
          </p>
        </div>
      </div>

      {table(
        "الخامات",
        materials,
        !isThirdParty,
        isThirdParty
          ? "خامات الغير: كمية بس — مالهاش تكلفة عندك."
          : "تكلفة الكيلو بتتحسب مع فواتير الشراء في متوسط التكلفة. سيبها فاضية لو مش عارفها، بس ساعتها أول صرف من الخامة دي هيتحسب ببلاش.",
      )}

      {table(
        "المنتجات والبكر والهالك",
        products,
        false,
        "كمية بس. تكلفة المنتج التام بتطلع من أمر التشغيل، ومفيش أمر لبضاعة كانت موجودة قبل النظام.",
      )}

      {state.error && <p className="neg text-[14px]">{state.error}</p>}
      {state.ok && <p className="pos text-[14px]">{state.ok}</p>}

      <div className="flex items-center gap-3 flex-wrap">
        <SubmitButton className="btn btn-primary">
          احفظ الأرصدة الافتتاحية
        </SubmitButton>
        <span className="text-[13px] text-muted">
          {count === 0
            ? "الأصناف اللي هتسيبها فاضية مش هيتسجّلهم رصيد."
            : `${count} صنف متكتوب لهم رصيد.`}
        </span>
      </div>
    </form>
  );
}
