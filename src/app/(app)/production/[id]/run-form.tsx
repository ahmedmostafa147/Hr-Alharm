"use client";

import { useActionState, useMemo, useState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { recordRun, type FormState } from "../actions";
import { parseKgSafe } from "@/lib/sales";

export interface MachineOption {
  id: string;
  name: string;
  stage: string;
}
export interface ItemOption {
  id: string;
  name: string;
  category: string;
}

const STAGE_LABEL: Record<string, string> = {
  film: "فيلم",
  print: "مطبعة",
  cut: "مقص",
};

export function RunForm({
  orderId,
  today,
  machines,
  items,
}: {
  orderId: string;
  today: string;
  machines: MachineOption[];
  items: ItemOption[];
}) {
  const [state, formAction] = useActionState<FormState, FormData>(
    recordRun,
    {},
  );
  const [stage, setStage] = useState("film");
  const [inputKg, setInputKg] = useState("");
  const [outputKg, setOutputKg] = useState("");
  const [wasteKg, setWasteKg] = useState("");

  const stageMachines = machines.filter((m) => m.stage === stage);

  const grouped = useMemo(() => {
    const g = new Map<string, ItemOption[]>();
    for (const it of items) {
      const list = g.get(it.category) ?? [];
      list.push(it);
      g.set(it.category, list);
    }
    return [...g.entries()];
  }, [items]);

  // نسبة الهالك قدامه وهو بيكتب، قبل ما يحفظ
  const wastePercent = useMemo(() => {
    const w = parseKgSafe(wasteKg);
    if (w === null || w === 0n) return null;
    const i = parseKgSafe(inputKg);
    const o = parseKgSafe(outputKg);
    const base = i ?? (o === null ? null : o + w);
    if (base === null || base === 0n) return null;
    return ((Number(w) * 100) / Number(base)).toFixed(1);
  }, [inputKg, outputKg, wasteKg]);

  return (
    <form action={formAction} className="grid gap-3">
      <input type="hidden" name="work_order_id" value={orderId} />

      <div className="grid gap-3 sm:grid-cols-4">
        <div>
          <label className="label" htmlFor="stage">
            المرحلة
          </label>
          <select
            id="stage"
            name="stage"
            value={stage}
            onChange={(e) => setStage(e.target.value)}
            className="field"
          >
            <option value="film">فيلم</option>
            <option value="print">مطبعة</option>
            <option value="cut">مقص</option>
          </select>
        </div>

        <div>
          <label className="label" htmlFor="machine_id">
            الماكينة
          </label>
          <select id="machine_id" name="machine_id" className="field">
            <option value="">— مش محدد —</option>
            {stageMachines.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="label" htmlFor="shift">
            الوردية
          </label>
          <select id="shift" name="shift" className="field">
            <option value="day">صبح</option>
            <option value="night">ليل</option>
          </select>
        </div>

        <div>
          <label className="label" htmlFor="run_date">
            التاريخ
          </label>
          <input
            id="run_date"
            name="run_date"
            type="date"
            defaultValue={today}
            required
            className="field"
            dir="ltr"
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="input_item_id">
            الداخل من مرحلة قبلها
          </label>
          <select id="input_item_id" name="input_item_id" className="field">
            <option value="">
              {stage === "film" ? "— خامات (اتصرفت فوق) —" : "— اختار —"}
            </option>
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
          {stage === "film" && (
            <p className="text-[12px] text-muted mt-1">
              الفيلم بياخد خامات مش بكر — سيبها فاضية.
            </p>
          )}
        </div>
        <div>
          <label className="label" htmlFor="input_kg">
            كمية الداخل (كيلو)
          </label>
          <input
            id="input_kg"
            name="input_kg"
            value={inputKg}
            onChange={(e) => setInputKg(e.target.value)}
            inputMode="decimal"
            className="field num"
            dir="ltr"
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label className="label" htmlFor="output_item_id">
            الطالع من المرحلة
          </label>
          <select
            id="output_item_id"
            name="output_item_id"
            required
            className="field"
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
          <label className="label" htmlFor="output_kg">
            كمية الطالع (كيلو)
          </label>
          <input
            id="output_kg"
            name="output_kg"
            value={outputKg}
            onChange={(e) => setOutputKg(e.target.value)}
            inputMode="decimal"
            required
            className="field num"
            dir="ltr"
          />
        </div>
        <div>
          <label className="label" htmlFor="waste_kg">
            الهالك (كيلو)
          </label>
          <input
            id="waste_kg"
            name="waste_kg"
            value={wasteKg}
            onChange={(e) => setWasteKg(e.target.value)}
            inputMode="decimal"
            className="field num"
            dir="ltr"
          />
          {wastePercent && (
            <p className="text-[12px] text-muted mt-1">
              <span className="num">{wastePercent}٪</span> من الداخل
            </p>
          )}
        </div>
      </div>

      <div>
        <label className="label" htmlFor="run_notes">
          ملاحظات
        </label>
        <input id="run_notes" name="notes" className="field" />
      </div>

      {state.error && (
        <p role="alert" className="text-[13px] neg">
          {state.error}
        </p>
      )}
      {state.ok && <p className="text-[13px] pos">{state.ok}</p>}

      {state.wasteWarning && (
        <div role="alert" className="card p-4 border-gold grid gap-2 bg-surface">
          <p className="text-[15px] font-bold">
            الهالك <span className="num">{state.wasteWarning.percent}٪</span> —
            أعلى من المسموح
          </p>
          <p className="text-[13px] text-muted">
            المفروض ما يتعداش{" "}
            <span className="num">{state.wasteWarning.max}٪</span>. الهالك
            بيختلف حسب المكن والكهرباء، فده تحذير مش منع — بس راجع الرقم قبل ما
            تحفظ، ولو صح كمّل.
          </p>
          <input type="hidden" name="confirm_waste" value="yes" />
          <div>
            <SubmitButton className="btn btn-danger" pendingText="جاري الحفظ…">
              الرقم صح، سجّل التشغيلة
            </SubmitButton>
          </div>
        </div>
      )}

      <div>
        <SubmitButton pendingText="جاري الحفظ…">
          سجّل تشغيلة {STAGE_LABEL[stage]}
        </SubmitButton>
      </div>
    </form>
  );
}
