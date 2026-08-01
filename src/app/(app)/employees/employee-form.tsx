"use client";

import { useActionState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { createEmployee, updateEmployee, type FormState } from "./actions";

interface Employee {
  id: string;
  name: string;
  phone: string | null;
  national_id: string | null;
  job_title: string | null;
  start_date: string;
}

export function EmployeeForm({
  mode,
  employee,
  defaultStartDate,
}: {
  mode: "create" | "edit";
  employee?: Employee;
  defaultStartDate?: string;
}) {
  const action = mode === "create" ? createEmployee : updateEmployee;
  const [state, formAction] = useActionState<FormState, FormData>(action, {});

  return (
    <form action={formAction} className="grid gap-3">
      {employee && <input type="hidden" name="id" value={employee.id} />}

      <div>
        <label className="label" htmlFor="name">
          الاسم *
        </label>
        <input
          id="name"
          name="name"
          required
          defaultValue={employee?.name ?? ""}
          className="field"
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="job_title">
            الوظيفة
          </label>
          <input
            id="job_title"
            name="job_title"
            defaultValue={employee?.job_title ?? ""}
            className="field"
          />
        </div>
        <div>
          <label className="label" htmlFor="start_date">
            تاريخ بداية العمل *
          </label>
          <input
            id="start_date"
            name="start_date"
            type="date"
            required
            defaultValue={employee?.start_date ?? defaultStartDate}
            className="field"
            dir="ltr"
          />
        </div>
        <div>
          <label className="label" htmlFor="phone">
            التليفون
          </label>
          <input
            id="phone"
            name="phone"
            inputMode="tel"
            defaultValue={employee?.phone ?? ""}
            className="field"
            dir="ltr"
          />
        </div>
        <div>
          <label className="label" htmlFor="national_id">
            الرقم القومي
          </label>
          <input
            id="national_id"
            name="national_id"
            inputMode="numeric"
            defaultValue={employee?.national_id ?? ""}
            className="field"
            dir="ltr"
          />
        </div>
      </div>

      {state.error && (
        <p role="alert" className="text-[13px] neg">
          {state.error}
        </p>
      )}
      {state.ok && <p className="text-[13px] pos">اتحفظ.</p>}

      <div>
        <SubmitButton>
          {mode === "create" ? "حفظ وإضافة المرتب" : "حفظ التعديلات"}
        </SubmitButton>
      </div>
    </form>
  );
}
