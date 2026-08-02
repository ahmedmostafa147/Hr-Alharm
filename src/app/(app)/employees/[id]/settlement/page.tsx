import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { ViewerNote } from "@/components/viewer-note";
import { orThrow } from "@/lib/db";
import { loadBalance } from "@/lib/employees";
import { todayISO } from "@/lib/dates";
import { SettlementForm } from "./settlement-form";

export const dynamic = "force-dynamic";

interface StoredItem {
  label?: string;
  amount?: number;
}

export default async function SettlementPage(props: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await props.params;
  const { supabase, isEditor } = await requireUser();

  const [{ data: employee }, balance, { data: draft }] = await Promise.all([
    supabase
      .from("employees")
      .select("id, name, is_active, end_date")
      .eq("id", id)
      .maybeSingle(),
    loadBalance(supabase, id),
    supabase
      .from("settlements")
      .select("id, last_working_day, reason, manual_items, computed_salary")
      .eq("employee_id", id)
      .eq("status", "draft")
      .maybeSingle(),
  ]);

  if (!employee) notFound();

  if (!employee.is_active) {
    return (
      <div className="grid gap-3 max-w-xl">
        <div className="flex items-center gap-2">
          <Link href={`/employees/${id}`} className="btn text-[14px]">
            رجوع
          </Link>
          <h1 className="text-lg font-bold">إنهاء الخدمة</h1>
        </div>
        <div className="card p-4 text-[14px]">
          <p className="font-semibold mb-1">{employee.name} مؤرشف بالفعل.</p>
          <p className="text-muted">
            لو خدمته اتنهت بتصفية، تقدر تشوف تفاصيلها في كشف الحساب.
          </p>
          <Link
            href={`/employees/${id}/statement`}
            className="btn btn-primary text-[14px] mt-3"
          >
            كشف الحساب
          </Link>
        </div>
      </div>
    );
  }

  const lastDay = draft?.last_working_day ?? todayISO();

  // بنعيد الحساب دايمًا وقت العرض عشان الرقم يفضل متماشي مع الحضور
  // والمكوّنات الحالية حتى لو المسوّدة قديمة
  const computed = orThrow(
    await supabase.rpc("compute_settlement_salary", {
      p_employee: id,
      p_last_day: lastDay,
    }),
    "حساب مرتب المخالصة",
  );

  const storedItems = Array.isArray(draft?.manual_items)
    ? (draft.manual_items as StoredItem[])
    : [];

  return (
    <div className="grid gap-4 max-w-3xl">
      <div className="flex items-center gap-2 flex-wrap">
        <Link href={`/employees/${id}`} className="btn text-[14px]">
          رجوع
        </Link>
        <h1 className="text-lg font-bold">إنهاء خدمة — {employee.name}</h1>
      </div>

      <div className="card p-3 text-[13px] text-muted">
        التصفية بتقفل حساب العامل على صفر بالظبط: بتقيّد مرتب الفترة والبنود
        اللي تضيفها، وبعدين بتسجّل الصرفية (أو التحصيل) اللي بتساوي الباقي. لو
        الحساب ما قفلش على صفر لأي سبب، العملية كلها بترجع وماتتسجلش.
      </div>

      {isEditor ? (
        <SettlementForm
          employeeId={id}
          employeeName={employee.name}
          balance={balance.toString()}
          computedSalary={String(computed ?? 0)}
          draftId={draft?.id ?? null}
          defaultLastDay={lastDay}
          defaultReason={draft?.reason ?? ""}
          defaultItems={storedItems.map((it) => ({
            label: String(it.label ?? ""),
            amount: (Math.abs(Number(it.amount ?? 0)) / 100).toFixed(2),
            sign: Number(it.amount ?? 0) < 0 ? ("-" as const) : ("+" as const),
          }))}
        />
      ) : (
        <ViewerNote what="تصفية العامل" />
      )}
    </div>
  );
}
