"use client";

import { useActionState, useMemo, useState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { createWorkOrder, type FormState } from "./actions";
import { parseKgSafe } from "@/lib/sales";

export interface Option {
  id: string;
  name: string;
  category: string;
}
export interface PartyOption {
  id: string;
  name: string;
}

interface Line {
  key: number;
  materialId: string;
  kg: string;
}

const emptyLine = (key: number): Line => ({ key, materialId: "", kg: "" });

export function WorkOrderForm({
  products,
  materials,
  customers,
  suppliers,
  today,
  defaultTolerance,
}: {
  products: Option[];
  materials: Option[];
  customers: PartyOption[];
  suppliers: PartyOption[];
  today: string;
  defaultTolerance: string;
}) {
  const [state, formAction] = useActionState<FormState, FormData>(
    createWorkOrder,
    {},
  );
  const [kind, setKind] = useState("own");
  const [targetKg, setTargetKg] = useState("");
  const [lines, setLines] = useState<Line[]>([emptyLine(0)]);
  const [nextKey, setNextKey] = useState(1);

  const set = (key: number, patch: Partial<Line>) =>
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  // مجموع الخلطة والنسب — الفني بيقرا النسبة أسرع من الكمية
  const mix = useMemo(() => {
    let total = 0n;
    const each = new Map<number, bigint>();
    for (const l of lines) {
      const kg = parseKgSafe(l.kg);
      if (kg === null) continue;
      each.set(l.key, kg);
      total += kg;
    }
    return { each, total };
  }, [lines]);

  const target = parseKgSafe(targetKg);
  const mixDiffers =
    target !== null && mix.total > 0n && mix.total !== target;

  const grouped = useMemo(() => {
    const g = new Map<string, Option[]>();
    for (const it of materials) {
      const list = g.get(it.category) ?? [];
      list.push(it);
      g.set(it.category, list);
    }
    return [...g.entries()];
  }, [materials]);

  const groupedProducts = useMemo(() => {
    const g = new Map<string, Option[]>();
    for (const it of products) {
      const list = g.get(it.category) ?? [];
      list.push(it);
      g.set(it.category, list);
    }
    return [...g.entries()];
  }, [products]);

  const pct = (v: bigint) =>
    mix.total === 0n ? "" : ((Number(v) * 100) / Number(mix.total)).toFixed(1);

  return (
    <form action={formAction} className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label className="label" htmlFor="kind">
            نوع الأمر
          </label>
          <select
            id="kind"
            name="kind"
            value={kind}
            onChange={(e) => setKind(e.target.value)}
            className="field"
          >
            <option value="own">إنتاج بخامتنا</option>
            <option value="tolling_in">تصنيع للغير (بخامته وناخد مصنعية)</option>
            <option value="tolling_out">تصنيع عند الغير (وندفع مصنعية)</option>
          </select>
        </div>

        <div>
          <label className="label" htmlFor="order_date">
            التاريخ
          </label>
          <input
            id="order_date"
            name="order_date"
            type="date"
            defaultValue={today}
            required
            className="field"
            dir="ltr"
          />
        </div>

        <div>
          <label className="label" htmlFor="target_kg">
            الكمية المطلوبة (كيلو)
          </label>
          <input
            id="target_kg"
            name="target_kg"
            value={targetKg}
            onChange={(e) => setTargetKg(e.target.value)}
            inputMode="decimal"
            required
            className="field num"
            dir="ltr"
          />
        </div>
      </div>

      {kind !== "tolling_out" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="customer_id">
              العميل {kind === "tolling_in" ? "" : "(اختياري)"}
            </label>
            <select
              id="customer_id"
              name="customer_id"
              className="field"
              required={kind === "tolling_in"}
            >
              <option value="">
                {kind === "tolling_in" ? "— اختار —" : "— إنتاج للمخزن —"}
              </option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            {kind === "own" && (
              <p className="text-[12px] text-muted mt-1">
                سيبها فاضية لو الإنتاج للمخزن مش لعميل معيّن.
              </p>
            )}
          </div>
          {kind === "tolling_in" && (
            <div>
              <label className="label" htmlFor="tolling_rate">
                مصنعية الكيلو (جنيه)
              </label>
              <input
                id="tolling_rate"
                name="tolling_rate"
                inputMode="decimal"
                required
                className="field num"
                dir="ltr"
              />
            </div>
          )}
        </div>
      )}

      {kind === "tolling_out" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="tolling_supplier_id">
              المورد اللي هيعمل الشغل
            </label>
            <select
              id="tolling_supplier_id"
              name="tolling_supplier_id"
              className="field"
              required
            >
              <option value="">— اختار —</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="tolling_rate_out">
              مصنعية الكيلو اللي هتدفعها (جنيه)
            </label>
            <input
              id="tolling_rate_out"
              name="tolling_rate"
              inputMode="decimal"
              required
              className="field num"
              dir="ltr"
            />
          </div>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <label className="label" htmlFor="product_item_id">
            الصنف المطلوب
          </label>
          <select
            id="product_item_id"
            name="product_item_id"
            required
            className="field"
          >
            <option value="">— اختار —</option>
            {groupedProducts.map(([cat, list]) => (
              <optgroup key={cat} label={cat}>
                {list.map((it) => (
                  <option key={it.id} value={it.id}>
                    {it.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="tolerance_percent">
            التفاوت المتفق عليه %
          </label>
          <input
            id="tolerance_percent"
            name="tolerance_percent"
            defaultValue={defaultTolerance}
            inputMode="decimal"
            className="field num"
            dir="ltr"
          />
          <p className="text-[12px] text-muted mt-1">
            الزيادة أو النقص المسموح بيه في التسليم.
          </p>
        </div>
      </div>

      <div>
        <label className="label" htmlFor="description">
          المواصفات للفني
        </label>
        <input
          id="description"
          name="description"
          placeholder="المقاس واسم الطباعة وأي كلام تاني"
          className="field"
        />
      </div>

      {/* الخلطة */}
      <div className="card">
        <p className="text-[13px] text-muted p-3 pb-2">
          الخلطة: الخامات اللي الفني هيسحبها للأمر ده. بتتكتب كل مرة لأنها
          بتختلف من طلبية للتانية.
        </p>

        <div className="hidden lg:grid grid-cols-[1fr_8rem_5rem_2.5rem] gap-2 px-3 pb-1 text-[13px] font-semibold text-muted">
          <span>الخامة</span>
          <span>كيلو</span>
          <span>النسبة</span>
          <span />
        </div>

        <div className="grid gap-3 lg:gap-1 px-3 pb-3">
          {lines.map((l) => (
            <div
              key={l.key}
              className="grid grid-cols-2 gap-2 rounded-md border border-line p-3 lg:border-0 lg:p-0 lg:grid-cols-[1fr_8rem_5rem_2.5rem] lg:items-center"
            >
              <div className="col-span-2 lg:col-span-1">
                <label className="label lg:sr-only" htmlFor={`material_${l.key}`}>
                  الخامة
                </label>
                <select
                  id={`material_${l.key}`}
                  name={`material_${l.key}`}
                  value={l.materialId}
                  onChange={(e) => set(l.key, { materialId: e.target.value })}
                  className="field !py-1"
                >
                  <option value="">— اختار —</option>
                  {grouped.map(([cat, list]) => (
                    <optgroup key={cat} label={cat}>
                      {list.map((it) => (
                        <option key={it.id} value={it.id}>
                          {it.name}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>

              <div>
                <label className="label lg:sr-only" htmlFor={`kg_${l.key}`}>
                  كيلو
                </label>
                <input
                  id={`kg_${l.key}`}
                  name={`kg_${l.key}`}
                  value={l.kg}
                  onChange={(e) => set(l.key, { kg: e.target.value })}
                  inputMode="decimal"
                  className="field num !py-1"
                  dir="ltr"
                />
              </div>

              <div className="flex items-baseline gap-2 lg:block">
                <span className="label !mb-0 lg:sr-only">النسبة</span>
                <span className="num text-muted">
                  {mix.each.has(l.key) ? `${pct(mix.each.get(l.key)!)}٪` : "—"}
                </span>
              </div>

              <div className="justify-self-end">
                {lines.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setLines((ls) => ls.filter((x) => x.key !== l.key))
                    }
                    className="btn !px-2 !py-0.5 text-[13px]"
                    aria-label="شيل السطر"
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="p-3 border-t border-line flex items-center gap-3 flex-wrap">
          <button
            type="button"
            onClick={() => {
              setLines((ls) => [...ls, emptyLine(nextKey)]);
              setNextKey((k) => k + 1);
            }}
            className="btn text-[14px]"
          >
            + خامة
          </button>
          <span className="text-[13px] text-muted">
            مجموع الخلطة:{" "}
            <span className="num font-semibold">
              {mix.total === 0n ? "—" : `${Number(mix.total) / 1000} كيلو`}
            </span>
          </span>
        </div>
      </div>

      {mixDiffers && (
        <p className="text-[13px] card p-3 border-gold">
          مجموع الخلطة{" "}
          <span className="num">{Number(mix.total) / 1000}</span> كيلو والمطلوب{" "}
          <span className="num">{Number(target) / 1000}</span> كيلو. ده مش غلط
          بالضرورة — الفرق بيغطي الهالك عادةً — بس خد بالك.
        </p>
      )}

      <div>
        <label className="label" htmlFor="notes">
          ملاحظات
        </label>
        <input id="notes" name="notes" className="field" />
      </div>

      {state.error && (
        <p
          role="alert"
          className="text-[13px] neg bg-[#fef2f2] border border-[#fecaca] rounded-md px-3 py-2"
        >
          {state.error}
        </p>
      )}

      <div>
        <SubmitButton pendingText="جاري الحفظ…">افتح أمر التشغيل</SubmitButton>
      </div>
    </form>
  );
}
