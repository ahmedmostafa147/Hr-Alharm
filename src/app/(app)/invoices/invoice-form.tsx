"use client";

import { useActionState, useMemo, useState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { createInvoice, type FormState } from "./actions";
import { formatEGP, parseEGPSafe } from "@/lib/money";
import { parseKg, lineTotal, vatAmount } from "@/lib/sales";

export interface ItemOption {
  id: string;
  name: string;
  category: string;
}
export interface CustomerOption {
  id: string;
  name: string;
  is_vat: boolean;
}

interface Line {
  key: number;
  itemId: string;
  desc: string;
  size: string;
  qty: string;
  price: string;
}

const emptyLine = (key: number): Line => ({
  key,
  itemId: "",
  desc: "",
  size: "",
  qty: "",
  price: "",
});

export function InvoiceForm({
  customers,
  items,
  today,
  vatRate,
  defaultCustomer,
  defaultLine,
  workOrderId,
}: {
  customers: CustomerOption[];
  items: ItemOption[];
  today: string;
  vatRate: string;
  defaultCustomer?: string;
  /** سطر جاهز — بييجي من أمر تشغيل بمصنعية عشان مايتكتبش بالإيد */
  defaultLine?: { itemId: string; desc: string; qty: string; price: string };
  /** الأمر اللي الفاتورة دي بتحاسب عليه — بيتربط بيها بعد الحفظ */
  workOrderId?: string;
}) {
  const [state, formAction] = useActionState<FormState, FormData>(
    createInvoice,
    {},
  );
  const [customerId, setCustomerId] = useState(defaultCustomer ?? "");
  const [kind, setKind] = useState("sale");
  const [lines, setLines] = useState<Line[]>(() =>
    defaultLine
      ? [
          {
            ...emptyLine(0),
            itemId: defaultLine.itemId,
            desc: defaultLine.desc,
            qty: defaultLine.qty,
            price: defaultLine.price,
          },
        ]
      : [emptyLine(0)],
  );
  const [nextKey, setNextKey] = useState(1);

  const customer = customers.find((c) => c.id === customerId);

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
    const rate = customer?.is_vat ? vatRate : "0";
    const vat = vatAmount(subtotal, rate);
    return { perLine, subtotal, vat, total: subtotal + vat };
  }, [lines, customer, vatRate]);

  const grouped = useMemo(() => {
    const g = new Map<string, ItemOption[]>();
    for (const it of items) {
      const list = g.get(it.category) ?? [];
      list.push(it);
      g.set(it.category, list);
    }
    return [...g.entries()];
  }, [items]);

  return (
    <form action={formAction} className="grid gap-4">
      {workOrderId && (
        <input type="hidden" name="work_order_id" value={workOrderId} />
      )}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <label className="label" htmlFor="customer_id">
            العميل
          </label>
          <select
            id="customer_id"
            name="customer_id"
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
            required
            className="field"
          >
            <option value="">— اختار —</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.is_vat ? " (بضريبة)" : ""}
              </option>
            ))}
          </select>
          {customer && (
            <p className="text-[12px] text-muted mt-1">
              {customer.is_vat
                ? `فاتورته بتطلع بضريبة ${vatRate}%`
                : "فاتورته بتطلع من غير ضريبة"}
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

      <div>
        <label className="label" htmlFor="kind">
          النوع
        </label>
        <select
          id="kind"
          name="kind"
          value={kind}
          onChange={(e) => setKind(e.target.value)}
          className="field !w-auto"
        >
          <option value="sale">فاتورة بيع</option>
          <option value="return">مرتجع مبيعات</option>
        </select>
        {kind === "return" && (
          <p className="text-[12px] text-muted mt-1">
            المرتجع بينقّص من اللي على العميل.
          </p>
        )}
      </div>

      <div className="card overflow-x-auto">
        <table className="tbl">
          <caption className="caption-top text-start text-[13px] text-muted p-3 pb-1">
            «البيان» تكتب فيه اسم الطباعة أو المحل الرايحة له — زي «صيدلية
            العزبي». الكمية بالكيلو.
          </caption>
          <thead>
            <tr>
              <th className="min-w-40">الصنف</th>
              <th className="min-w-32">البيان</th>
              <th className="w-24">المقاس</th>
              <th className="w-24">كيلو</th>
              <th className="w-28">سعر الكيلو</th>
              <th className="w-28">الإجمالي</th>
              <th className="w-10"></th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l, i) => (
              <tr key={l.key}>
                <td>
                  <select
                    name={`item_${l.key}`}
                    aria-label={`الصنف — سطر ${i + 1}`}
                    value={l.itemId}
                    onChange={(e) => set(l.key, { itemId: e.target.value })}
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
                </td>
                <td>
                  <input
                    name={`desc_${l.key}`}
                    aria-label={`البيان — سطر ${i + 1}`}
                    value={l.desc}
                    onChange={(e) => set(l.key, { desc: e.target.value })}
                    placeholder="صيدلية العزبي"
                    className="field !py-1"
                  />
                </td>
                <td>
                  <input
                    name={`size_${l.key}`}
                    aria-label={`المقاس — سطر ${i + 1}`}
                    value={l.size}
                    onChange={(e) => set(l.key, { size: e.target.value })}
                    className="field !py-1"
                  />
                </td>
                <td>
                  <input
                    name={`qty_${l.key}`}
                    aria-label={`الكمية بالكيلو — سطر ${i + 1}`}
                    value={l.qty}
                    onChange={(e) => set(l.key, { qty: e.target.value })}
                    inputMode="decimal"
                    className="field num !py-1"
                    dir="ltr"
                  />
                </td>
                <td>
                  <input
                    name={`price_${l.key}`}
                    aria-label={`سعر الكيلو — سطر ${i + 1}`}
                    value={l.price}
                    onChange={(e) => set(l.key, { price: e.target.value })}
                    inputMode="decimal"
                    className="field num !py-1"
                    dir="ltr"
                  />
                </td>
                <td className="money text-muted">
                  {totals.perLine.has(l.key)
                    ? formatEGP(totals.perLine.get(l.key)!)
                    : "—"}
                </td>
                <td>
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
                </td>
              </tr>
            ))}
          </tbody>
        </table>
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
        {customer?.is_vat && (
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

      {/*
        تحذير المخزن: بيعرض الأرقام ويسيبه يوافق ويكمّل.
        الرصيد الدفتري ممكن يكون متأخر عن الفعلي (إنتاج لسه ما اتسجلش)،
        والمصنع ما ينفعش يقف عن البيع عشان ورقة متأخرة.
      */}
      {state.stockWarning && state.stockWarning.length > 0 && (
        <div
          role="alert"
          className="card p-4 border-gold grid gap-2 bg-surface"
        >
          <p className="text-[15px] font-bold">
            المخزن مافيهوش الكمية دي على الورق
          </p>
          <table className="tbl">
            <thead>
              <tr>
                <th>الصنف</th>
                <th className="w-28">في المخزن</th>
                <th className="w-28">المطلوب</th>
              </tr>
            </thead>
            <tbody>
              {state.stockWarning.map((w) => (
                <tr key={w.itemName}>
                  <td>{w.itemName}</td>
                  <td className="num">{w.available}</td>
                  <td className="num font-semibold">{w.needed}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-[13px] text-muted">
            ده تحذير مش منع. غالبًا في إنتاج اتعمل ولسه ما اتسجلش، أو جرد لسه
            ما اتعملش. لو انت متأكد إن البضاعة موجودة فعلاً، كمّل — والفرق
            هيبان في الجرد.
          </p>
          <input type="hidden" name="confirm_stock" value="yes" />
          <div>
            <SubmitButton className="btn btn-danger" pendingText="جاري الحفظ…">
              أنا متأكد، احفظ الفاتورة
            </SubmitButton>
          </div>
        </div>
      )}

      <div>
        <SubmitButton pendingText="جاري الحفظ…">
          {kind === "return" ? "احفظ المرتجع" : "احفظ الفاتورة"}
        </SubmitButton>
      </div>
    </form>
  );
}
