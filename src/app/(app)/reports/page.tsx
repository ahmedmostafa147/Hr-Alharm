import Link from "next/link";
import { ScreenIntro } from "@/components/screen-intro";
import { requireUser } from "@/lib/supabase/server";
import { Money } from "@/components/money";
import { toBigInt } from "@/lib/money";
import { monthLabel, formatDateTime } from "@/lib/dates";

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const { supabase } = await requireUser();

  const [{ data: employees }, { data: runs }] = await Promise.all([
    supabase
      .from("employee_balances")
      .select("id, name, balance, is_active")
      .order("name"),
    supabase
      .from("payroll_runs")
      .select("id, month, year, status, finalized_at")
      .eq("status", "finalized")
      .order("year", { ascending: false })
      .order("month", { ascending: false })
      .limit(12),
  ]);

  const active = (employees ?? []).filter((e) => e.is_active);

  return (
    <div className="grid gap-4">
      <ScreenIntro
        title="التقارير"
        what="من هنا بتطبع الورق اللي بتديه للعمال أو بتحتفظ بيه: قسايم المرتب وملخص الشهر والغياب، وتقارير التشغيل والمخزن."
        steps={[
          "اختار الشهر اللي عايزه.",
          "دوس «طباعة» — الصفحة بتتظبط لمقاس A4 لوحدها، وتقدر تحفظها PDF.",
        ]}
      />
      <h1 className="text-lg font-bold">التقارير</h1>

      <section className="card p-4">
        <h2 className="text-[14px] font-semibold mb-2">العمال والمرتبات</h2>
        <div className="flex gap-2 flex-wrap">
          <Link href="/reports/payslips" className="btn text-[14px]">
            قسايم الشهر (طباعة الكل)
          </Link>
          <Link href="/reports/absence" className="btn text-[14px]">
            تقرير الغياب
          </Link>
        </div>
      </section>

      <section className="card p-4">
        <h2 className="text-[14px] font-semibold mb-1">التشغيل والمخزن</h2>
        <p className="text-[13px] text-muted mb-2">
          الأرقام دي بتطلع من التشغيلات وحركات المخزن اللي اتسجلت — مش
          بتتكتب بالإيد في أي مكان.
        </p>
        <div className="flex gap-2 flex-wrap">
          <Link href="/reports/production" className="btn text-[14px]">
            تقرير الإنتاج والهالك
          </Link>
          <Link href="/reports/stock-card" className="btn text-[14px]">
            كشف حركة صنف
          </Link>
          <Link href="/reports/work-orders" className="btn text-[14px]">
            تكلفة أوامر التشغيل
          </Link>
        </div>
      </section>

      <section className="card overflow-hidden">
        <h2 className="text-[13px] font-semibold text-muted px-3 py-2 border-b border-line">
          كشوف حساب العمال
        </h2>
        {active.length === 0 ? (
          <p className="p-4 text-center text-muted text-[14px]">
            مفيش موظفين نشطين.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead>
                <tr>
                  <th>الموظف</th>
                  <th>الرصيد</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {active.map((e) => (
                  <tr key={e.id}>
                    <td className="font-medium">{e.name}</td>
                    <td className="money">
                      <Money value={toBigInt(e.balance ?? 0)} signed tone />
                    </td>
                    <td className="w-32">
                      <Link
                        href={`/employees/${e.id}/statement`}
                        className="btn !px-2 !py-0.5 text-[13px]"
                      >
                        كشف حساب
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card overflow-hidden">
        <h2 className="text-[13px] font-semibold text-muted px-3 py-2 border-b border-line">
          الشهور المقفولة
        </h2>
        {(runs ?? []).length === 0 ? (
          <p className="p-4 text-center text-muted text-[14px]">
            مفيش شهور مقفولة لسه.
          </p>
        ) : (
          <table className="tbl">
            <tbody>
              {(runs ?? []).map((r) => (
                <tr key={r.id}>
                  <td className="font-medium">{monthLabel(r.year, r.month)}</td>
                  <td className="text-[13px] text-muted">
                    اتقفل {formatDateTime(r.finalized_at)}
                  </td>
                  <td className="w-56">
                    <div className="flex gap-2">
                      <Link
                        href={`/payroll?year=${r.year}&month=${r.month}`}
                        className="btn !px-2 !py-0.5 text-[13px]"
                      >
                        القسايم
                      </Link>
                      <Link
                        href={`/reports/monthly?year=${r.year}&month=${r.month}`}
                        className="btn !px-2 !py-0.5 text-[13px]"
                      >
                        الملخص الشهري
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
