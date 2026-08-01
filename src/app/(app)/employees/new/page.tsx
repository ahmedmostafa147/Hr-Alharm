import Link from "next/link";
import { EmployeeForm } from "../employee-form";
import { todayISO } from "@/lib/dates";

export default function NewEmployeePage() {
  return (
    <div className="grid gap-3 max-w-xl">
      <div className="flex items-center gap-2">
        <Link href="/employees" className="btn text-[14px]">
          رجوع
        </Link>
        <h1 className="text-lg font-bold">موظف جديد</h1>
      </div>

      <div className="card p-4">
        <EmployeeForm mode="create" defaultStartDate={todayISO()} />
      </div>

      <p className="text-[13px] text-muted">
        بعد ما تحفظ هتقدر تحدد مكوّنات المرتب (أساسي، بدل وجبة، بدل
        انتقالات…) من صفحة الموظف.
      </p>
    </div>
  );
}
