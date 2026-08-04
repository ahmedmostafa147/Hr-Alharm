import Link from "next/link";
import { BtnLink } from "@/components/btn-link";
import { notFound } from "next/navigation";
import { ViewerNote } from "@/components/viewer-note";
import { requireUser } from "@/lib/supabase/server";
import { Money } from "@/components/money";
import { LedgerTable, type LedgerRow } from "@/components/ledger-table";
import { EmployeeForm } from "../employee-form";
import { ComponentsEditor } from "../components-editor";
import { setEmployeeActive } from "../actions";
import {
  loadComponentTypes,
  loadEmployeeComponents,
  loadBalance,
} from "@/lib/employees";
import { loadSettings, settingBig } from "@/lib/settings";
import { referenceSalary, parseCapOverride } from "@/lib/ledger";
import { formatEGP, percentOf, toBigInt } from "@/lib/money";
import { formatDate } from "@/lib/dates";

export const dynamic = "force-dynamic";

export default async function EmployeePage(props: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ new?: string }>;
}) {
  // Next 16: params و searchParams بقوا Promise
  const { id } = await props.params;
  const { new: isNew } = await props.searchParams;

  const { supabase, isEditor } = await requireUser();
  const settings = await loadSettings(supabase);
  const workingDays = settingBig(settings, "standard_working_days");
  const capPercent = settingBig(settings, "advance_cap_percent");

  const [{ data: employee }, types, components, balance, { data: entries }] =
    await Promise.all([
      supabase
        .from("employees")
        .select(
          "id, name, phone, national_id, job_title, start_date, end_date, termination_reason, is_active",
        )
        .eq("id", id)
        .maybeSingle(),
      loadComponentTypes(supabase),
      loadEmployeeComponents(supabase, id),
      loadBalance(supabase, id),
      supabase
        .from("ledger_entries")
        .select(
          "id, entry_type, amount, entry_date, description, recorded_by, recorded_at, is_voided, voided_reason, cap_override",
        )
        .eq("employee_id", id)
        .order("entry_date", { ascending: false })
        .order("recorded_at", { ascending: false })
        .limit(15),
    ]);

  if (!employee) notFound();

  const reference = referenceSalary(components, workingDays);
  const cap = percentOf(reference, capPercent);

  const currentValues = Object.fromEntries(
    components.map((c) => [c.typeId, formatEGP(c.amount)]),
  );

  // آخر 15 حركة معروضة تنازلي — بنعكسها عشان الرصيد الجاري يتراكم صح،
  // من غير رصيد افتتاحي لأن دي مش الحركات من الأول
  const recent: LedgerRow[] = (entries ?? [])
    .map((e) => ({
      ...e,
      amount: toBigInt(e.amount),
      cap_override: parseCapOverride(e.cap_override),
    }))
    .reverse();

  return (
    <div className="grid gap-4">
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <BtnLink href="/employees" className="text-[14px]">
              رجوع
            </BtnLink>
            <h1 className="text-lg font-bold">{employee.name}</h1>
            {!employee.is_active && (
              <span className="text-[12px] bg-surface border border-line rounded px-2 py-0.5 text-muted">
                مؤرشف
                {employee.end_date &&
                  ` — خدمته انتهت ${formatDate(employee.end_date)}`}
              </span>
            )}
          </div>
          {employee.job_title && (
            <p className="text-[13px] text-muted mt-1">{employee.job_title}</p>
          )}
        </div>

        <div className="flex gap-2 flex-wrap">
          <BtnLink variant="primary" href={`/employees/${id}/statement`} className="text-[14px]">
            كشف حساب
          </BtnLink>
          {employee.is_active && (
            <BtnLink href={`/employees/${id}/settlement`} className="text-[14px]">
              إنهاء خدمة
            </BtnLink>
          )}
        </div>
      </div>

      {isNew && (
        <div className="card p-3 text-[14px]">
          الموظف اتسجل. دلوقتي حدد مكوّنات مرتبه تحت.
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <section className="card p-3">
          <h2 className="text-[13px] font-semibold text-muted mb-1">
            الرصيد الحالي
          </h2>
          <Money
            value={balance}
            signed
            tone
            className="!text-[26px] font-bold"
          />
          <p className="text-[12px] text-muted mt-1">
            {balance > 0n
              ? "مرتب مستحق للعامل"
              : balance < 0n
                ? "العامل عليه سلفة"
                : "الحساب متساوي"}
          </p>
        </section>

        <section className="card p-3">
          <h2 className="text-[13px] font-semibold text-muted mb-1">
            إجمالي المرتب الشهري
          </h2>
          <Money value={reference} className="!text-[22px] font-semibold" />
        </section>

        <section className="card p-3">
          <h2 className="text-[13px] font-semibold text-muted mb-1">
            سقف السلفة ({capPercent.toString()}%)
          </h2>
          <Money value={cap} className="!text-[22px] font-semibold" />
          <p className="text-[12px] text-muted mt-1">تحذيري مش مانع</p>
        </section>
      </div>

      <section className="card overflow-hidden">
        <h2 className="text-[13px] font-semibold text-muted px-3 py-2 border-b border-line">
          مكوّنات المرتب
        </h2>
        {isEditor ? (
          <ComponentsEditor
            employeeId={id}
            types={types}
            current={currentValues}
            standardWorkingDays={workingDays.toString()}
            advanceCapPercent={capPercent.toString()}
          />
        ) : (
          <ViewerNote what="تعديل مكوّنات المرتب" />
        )}
      </section>

      <section className="card overflow-hidden">
        <div className="flex items-center justify-between px-3 py-2 border-b border-line">
          <h2 className="text-[13px] font-semibold text-muted">آخر الحركات</h2>
          <Link
            href={`/employees/${id}/statement`}
            className="text-[13px] underline"
          >
            الكشف الكامل
          </Link>
        </div>
        <LedgerTable rows={recent} showRunning={false} />
      </section>

      <section className="card overflow-hidden">
        <h2 className="text-[13px] font-semibold text-muted px-3 py-2 border-b border-line">
          بيانات الموظف
        </h2>
        <div className="p-4 max-w-xl">
          {isEditor ? (
            <EmployeeForm mode="edit" employee={employee} />
          ) : (
            <ViewerNote what="تعديل بيانات الموظف" />
          )}
        </div>
      </section>

      {isEditor && (
        <section className="card p-3">
          <h2 className="text-[13px] font-semibold text-muted mb-2">الأرشفة</h2>
          <form action={setEmployeeActive} className="flex items-center gap-3">
            <input type="hidden" name="id" value={id} />
            <input
              type="hidden"
              name="active"
              value={employee.is_active ? "false" : "true"}
            />
            <button className="btn text-[14px]" type="submit">
              {employee.is_active ? "أرشفة الموظف" : "إرجاع الموظف للنشطين"}
            </button>
            <p className="text-[12px] text-muted">
              الأرشفة بتخفيه من القوايم بس بتحتفظ بكل حركاته. مفيش حذف.
            </p>
          </form>
        </section>
      )}
    </div>
  );
}
