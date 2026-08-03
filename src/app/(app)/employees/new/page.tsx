import { BtnLink } from "@/components/btn-link";
import { requireUser } from "@/lib/supabase/server";
import { ViewerNote } from "@/components/viewer-note";
import { EmployeeForm } from "../employee-form";
import { todayISO } from "@/lib/dates";

export default async function NewEmployeePage() {
  const { isEditor } = await requireUser();

  return (
    <div className="grid gap-3 max-w-xl">
      <div className="flex items-center gap-2">
        <BtnLink href="/employees" className="text-[14px]">
          رجوع
        </BtnLink>
        <h1 className="text-lg font-bold">موظف جديد</h1>
      </div>

      <div className="card p-4">
        {isEditor ? (
          <EmployeeForm mode="create" defaultStartDate={todayISO()} />
        ) : (
          <ViewerNote what="إضافة موظف" />
        )}
      </div>

      <p className="text-[13px] text-muted">
        بعد ما تحفظ هتقدر تحدد مكوّنات المرتب (أساسي، بدل وجبة، بدل انتقالات…)
        من صفحة الموظف.
      </p>
    </div>
  );
}
