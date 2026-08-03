"use client";

import { useActionState, useState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { createCustomer, updateCustomer, type FormState } from "./actions";

export interface CustomerData {
  id: string;
  name: string;
  phone: string | null;
  address: string | null;
  is_vat: boolean;
  tax_number: string | null;
  notes: string | null;
}

export function CustomerForm({
  mode,
  customer,
}: {
  mode: "create" | "edit";
  customer?: CustomerData;
}) {
  const [state, formAction] = useActionState<FormState, FormData>(
    mode === "create" ? createCustomer : updateCustomer,
    {},
  );
  const [isVat, setIsVat] = useState(customer?.is_vat ?? false);

  return (
    <form action={formAction} className="grid gap-3">
      {mode === "edit" && (
        <input type="hidden" name="id" value={customer!.id} />
      )}

      <div>
        <label className="label" htmlFor="name">
          اسم العميل
        </label>
        <input
          id="name"
          name="name"
          defaultValue={customer?.name ?? ""}
          required
          autoFocus={mode === "create"}
          className="field"
          placeholder="وسيط أو صاحب محل"
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="phone">
            التليفون
          </label>
          <input
            id="phone"
            name="phone"
            defaultValue={customer?.phone ?? ""}
            className="field num !text-start"
            dir="ltr"
          />
        </div>
        <div>
          <label className="label" htmlFor="address">
            العنوان
          </label>
          <input
            id="address"
            name="address"
            defaultValue={customer?.address ?? ""}
            className="field"
          />
        </div>
      </div>

      <div className="card p-3 bg-surface">
        <label className="flex items-start gap-2 cursor-pointer">
          <input
            type="checkbox"
            name="is_vat"
            checked={isVat}
            onChange={(e) => setIsVat(e.target.checked)}
            className="mt-1"
          />
          <span>
            <span className="font-medium text-[14px]">
              العميل ده بياخد فاتورة بضريبة
            </span>
            <span className="block text-[12px] text-muted mt-0.5">
              لو مقفولة، فاتورته بتطلع من غير ضريبة خالص.
            </span>
          </span>
        </label>

        {isVat && (
          <div className="mt-3">
            <label className="label" htmlFor="tax_number">
              رقم التسجيل الضريبي
            </label>
            <input
              id="tax_number"
              name="tax_number"
              defaultValue={customer?.tax_number ?? ""}
              className="field num !text-start"
              dir="ltr"
              required
            />
            <p className="text-[12px] text-muted mt-1">بيتطبع على فاتورته.</p>
          </div>
        )}
      </div>

      <div>
        <label className="label" htmlFor="notes">
          ملاحظات
        </label>
        <textarea
          id="notes"
          name="notes"
          defaultValue={customer?.notes ?? ""}
          rows={2}
          className="field"
        />
      </div>

      {state.error && (
        <p role="alert" className="text-[13px] neg">
          {state.error}
        </p>
      )}
      {state.ok && (
        <p role="status" className="text-[13px] pos">
          {state.ok}
        </p>
      )}

      <div>
        <SubmitButton>
          {mode === "create" ? "حفظ العميل" : "حفظ التعديلات"}
        </SubmitButton>
      </div>
    </form>
  );
}
