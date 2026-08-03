"use client";

import { useActionState, useState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { recordThirdParty, type ThirdPartyState } from "../actions";

export interface PickItem {
  id: string;
  name: string;
  kind: "material" | "product";
}

export function ReceiptForm({
  today,
  materials,
  products,
  customers,
}: {
  today: string;
  materials: PickItem[];
  products: PickItem[];
  customers: { id: string; name: string }[];
}) {
  const [state, formAction] = useActionState<ThirdPartyState, FormData>(
    recordThirdParty,
    {},
  );
  const [direction, setDirection] = useState<"in" | "out">("in");

  return (
    <form action={formAction} className="card p-4 grid gap-3">
      <div className="flex gap-3 flex-wrap">
        {(
          [
            ["in", "استلام — بضاعة داخلة عندنا"],
            ["out", "تسليم — بضاعة راجعة لصاحبها"],
          ] as const
        ).map(([value, label]) => (
          <label key={value} className="flex items-center gap-1.5 text-[14px]">
            <input
              type="radio"
              name="direction"
              value={value}
              checked={direction === value}
              onChange={() => setDirection(value)}
            />
            {label}
          </label>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="movement_date">
            التاريخ
          </label>
          <input
            id="movement_date"
            name="movement_date"
            type="date"
            defaultValue={today}
            required
            className="field"
            dir="ltr"
          />
        </div>

        <div>
          <label className="label" htmlFor="customer_id">
            صاحب البضاعة
          </label>
          <select id="customer_id" name="customer_id" className="field">
            <option value="">— من غير تحديد —</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <p className="text-[12px] text-muted mt-1">
            بيتكتب في بيان الحركة عشان تعرف البضاعة بتاعة مين.
          </p>
        </div>

        <div>
          <label className="label" htmlFor="item_id">
            الصنف
          </label>
          <select id="item_id" name="item_id" required className="field">
            <option value="">— اختار صنف —</option>
            <optgroup label="الخامات">
              {materials.map((m) => (
                <option key={m.id} value={`material:${m.id}`}>
                  {m.name}
                </option>
              ))}
            </optgroup>
            <optgroup label="المنتجات والبكر">
              {products.map((p) => (
                <option key={p.id} value={`product:${p.id}`}>
                  {p.name}
                </option>
              ))}
            </optgroup>
          </select>
        </div>

        <div>
          <label className="label" htmlFor="quantity_kg">
            الكمية (كيلو)
          </label>
          <input
            id="quantity_kg"
            name="quantity_kg"
            inputMode="decimal"
            required
            className="field num"
            dir="ltr"
          />
        </div>
      </div>

      <div>
        <label className="label" htmlFor="description">
          بيان (اختياري)
        </label>
        <input
          id="description"
          name="description"
          className="field"
          placeholder="مثلاً: بكر مصنع النور للتقطيع"
        />
      </div>

      {state.error && <p className="neg text-[14px]">{state.error}</p>}
      {state.ok && <p className="pos text-[14px]">{state.ok}</p>}

      <SubmitButton className="btn btn-primary w-fit">
        {direction === "in" ? "سجّل الاستلام" : "سجّل التسليم"}
      </SubmitButton>

      <p className="text-[13px] text-muted">
        البضاعة دي بتتعدّ في الجرد لأنها في الحوش فعلاً، بس مالهاش تكلفة
        عندك ومابتدخلش قيمة مخزونك ولا بتتباع.
      </p>
    </form>
  );
}
