"use client";

import { useActionState, useMemo, useState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { createPurchase, type FormState } from "./actions";
import { formatEGP, parseEGPSafe } from "@/lib/money";
import { parseKg, lineTotal, vatAmount } from "@/lib/sales";

export interface MaterialOption {
  id: string;
  name: string;
  category: string;
}
export interface SupplierOption {
  id: string;
  name: string;
  is_vat: boolean;
}

interface Line {
  key: number;
  materialId: string;
  desc: string;
  qty: string;
  price: string;
}

const emptyLine = (key: number): Line => ({
  key,
  materialId: "",
  desc: "",
  qty: "",
  price: "",
});

export function PurchaseForm({
  suppliers,
  materials,
  today,
  vatRate,
  defaultSupplier,
}: {
  suppliers: SupplierOption[];
  materials: MaterialOption[];
  today: string;
  vatRate: string;
  defaultSupplier?: string;
}) {
  const [state, formAction] = useActionState<FormState, FormData>(
    createPurchase,
    {},
  );
  const [supplierId, setSupplierId] = useState(defaultSupplier ?? "");
  const [kind, setKind] = useState("purchase");
  const [lines, setLines] = useState<Line[]>([emptyLine(0)]);
  const [nextKey, setNextKey] = useState(1);

  const supplier = suppliers.find((s) => s.id === supplierId);

  const set = (key: number, patch: Partial<Line>) =>
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  // معاينة بس — الحساب اللي بيتسجّل بيتعمل في السيرفر تاني
  const totals = useMemo(() => {
    let subtotal = 0n;
    const perLine = new Map<number, bigint>();
    for (const l of lines) {
      const price = parseEGPSafe(l.price);
      if (!l.qty || price === null) continue;
      try {
        const t = lineTotal(parseKg(l.qty), price);
        perLine.set(l.key, t);
        subtotal += t;
      } catch {
        // سطر لسه ناقص — مش هنعرض حاجة له
      }
    }
    const rate = supplier?.is_vat ? vatRate : "0";
    const vat = vatAmount(subtotal, rate);
    return { perLine, subtotal, vat, total: subtotal + vat };
  }, [lines, supplier, vatRate]);

  const grouped = useMemo(() => {
    const g = new Map<string, MaterialOption[]>();
    for (const it of materials) {
      const list = g.get(it.category) ?? [];
      list.push(it);
      g.set(it.category, list);
    }
    return [...g.entries()];
  }, [materials]);

  return (
    <form action={formAction} className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <label className="label" htmlFor="supplier_id">
            المورد
          </label>
          <select
            id="supplier_id"
            name="supplier_id"
            value={supplierId}
            onChange={(e) => setSupplierId(e.target.value)}
            required
            className="field"
          >
            <option value="">— اختار —</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
                {s.is_vat ? " (بضريبة)" : ""}
              </option>
            ))}
          </select>
          {supplier && (
            <p className="text-[12px] text-muted mt-1">
              {supplier.is_vat
                ? `فاتورته بتيجي بضريبة ${vatRate}%`
                : "فاتورته بتيجي من غير ضريبة"}
            </p>
          )}
        </div>

        <div>
          <label className="label" htmlFor="invoice_date">
            التاريخ
          </label>
          <input
            id="invoice_date"
            name="invoice_date"
            type="date"
            defaultValue={today}
            required
            className="field"
            dir="ltr"
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label className="label" htmlFor="kind">
            النوع
          </label>
          <select
            id="kind"
            name="kind"
            value={kind}
            onChange={(e) => setKind(e.target.value)}
            className="field"
          >
            <option value="purchase">فاتورة شراء</option>
            <option value="return">مرتجع مشتريات</option>
          </select>
          {kind === "return" && (
            <p className="text-[12px] text-muted mt-1">
              المرتجع بينقّص من اللي علينا للمورد.
            </p>
          )}
        </div>

        <div className="sm:col-span-2">
          <label className="label" htmlFor="supplier_ref">
            رقم فاتورة المورد
          </label>
          <input
            id="supplier_ref"
            name="supplier_ref"
            className="field num"
            dir="ltr"
            placeholder="اختياري"
          />
          <p className="text-[12px] text-muted mt-1">
            الرقم المكتوب على ورقة المورد — عشان لو حصل خلاف تلاقيها عنده
            بنفس الرقم.
          </p>
        </div>
      </div>

      {/*
        السطور مش <table>: على الموبايل الجدول كان بيتقص من الجنب —
        خانة السعر نصها بره الشاشة وعمود الإجمالي مش باين خالص، واللي
        بيكتب الفاتورة مايعرفش السطر بكام وهو بيكتبه. فبقى كل سطر
        كارت على التليفون وصف على الكمبيوتر، بنفس الخانات بالظبط.
      */}
      <div className="card">
        <p className="text-[13px] text-muted p-3 pb-2">
          «البيان» تكتب فيه تفاصيل الخامة — النوع أو اللون أو اسم المصنع.
          الكمية بالكيلو.
        </p>

        <div className="hidden lg:grid grid-cols-[minmax(9rem,1.3fr)_minmax(8rem,1.5fr)_6rem_7rem_7rem_2.5rem] gap-2 px-3 pb-1 text-[13px] font-semibold text-muted">
          <span>الخامة</span>
          <span>البيان</span>
          <span>كيلو</span>
          <span>سعر الكيلو</span>
          <span className="text-start">الإجمالي</span>
          <span />
        </div>

        <div className="grid gap-3 lg:gap-1 px-3 pb-3">
          {lines.map((l, i) => (
            <div
              key={l.key}
              className="grid grid-cols-2 gap-2 rounded-md border border-line p-3 lg:border-0 lg:p-0 lg:grid-cols-[minmax(9rem,1.3fr)_minmax(8rem,1.5fr)_6rem_7rem_7rem_2.5rem] lg:items-center"
            >
              <div className="col-span-2 lg:col-span-1">
                <label className="label lg:sr-only" htmlFor={`material_${l.key}`}>
                  الخامة
                </label>
                <select
                  id={`material_${l.key}`}
                  name={`material_${l.key}`}
                    aria-label={`الخامة — سطر ${i + 1}`}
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

              <div className="col-span-2 lg:col-span-1">
                <label className="label lg:sr-only" htmlFor={`desc_${l.key}`}>
                  البيان
                </label>
                <input
                  id={`desc_${l.key}`}
                  name={`desc_${l.key}`}
                    aria-label={`البيان — سطر ${i + 1}`}
                  value={l.desc}
                  onChange={(e) => set(l.key, { desc: e.target.value })}
                  placeholder="نوع أو لون الخامة"
                  className="field !py-1"
                />
              </div>

              <div>
                <label className="label lg:sr-only" htmlFor={`qty_${l.key}`}>
                  كيلو
                </label>
                <input
                  id={`qty_${l.key}`}
                  name={`qty_${l.key}`}
                    aria-label={`الكمية بالكيلو — سطر ${i + 1}`}
                  value={l.qty}
                  onChange={(e) => set(l.key, { qty: e.target.value })}
                  inputMode="decimal"
                  className="field num !py-1"
                  dir="ltr"
                />
              </div>

              <div>
                <label className="label lg:sr-only" htmlFor={`price_${l.key}`}>
                  سعر الكيلو
                </label>
                <input
                  id={`price_${l.key}`}
                  name={`price_${l.key}`}
                    aria-label={`سعر الكيلو — سطر ${i + 1}`}
                  value={l.price}
                  onChange={(e) => set(l.key, { price: e.target.value })}
                  inputMode="decimal"
                  className="field num !py-1"
                  dir="ltr"
                />
              </div>

              <div className="flex items-baseline gap-2 lg:block">
                <span className="label !mb-0 lg:sr-only">الإجمالي</span>
                <span className="num font-semibold">
                  {totals.perLine.has(l.key)
                    ? formatEGP(totals.perLine.get(l.key)!)
                    : "—"}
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

        <div className="p-3 border-t border-line">
          <button
            type="button"
            onClick={() => {
              setLines((ls) => [...ls, emptyLine(nextKey)]);
              setNextKey((k) => k + 1);
            }}
            className="btn text-[14px]"
          >
            + سطر جديد
          </button>
        </div>
      </div>

      <div className="card p-4 grid gap-1 max-w-sm ms-auto text-[15px]">
        <div className="flex justify-between gap-4">
          <span className="text-muted">الإجمالي قبل الضريبة</span>
          <span className="num font-medium">{formatEGP(totals.subtotal)}</span>
        </div>
        {supplier?.is_vat && (
          <div className="flex justify-between gap-4">
            <span className="text-muted">ضريبة {vatRate}%</span>
            <span className="num font-medium">{formatEGP(totals.vat)}</span>
          </div>
        )}
        <div className="flex justify-between gap-4 border-t border-line pt-1 mt-1">
          <span className="font-semibold">الإجمالي</span>
          <span className="num font-bold text-[17px]">
            {formatEGP(totals.total)}
          </span>
        </div>
      </div>

      <div>
        <label className="label" htmlFor="notes">
          ملاحظات على الفاتورة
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
        <SubmitButton pendingText="جاري الحفظ…">
          {kind === "return" ? "احفظ المرتجع" : "احفظ الفاتورة"}
        </SubmitButton>
      </div>
    </form>
  );
}
