import Link from "next/link";
import { requireUser } from "@/lib/supabase/server";
import { BigMoney, Money } from "@/components/money";
import { toBigInt } from "@/lib/money";
import { loadSettings, settingBig } from "@/lib/settings";
import { referenceSalary, type SalaryComponent } from "@/lib/ledger";

export const dynamic = "force-dynamic";

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export default async function Dashboard() {
  const { supabase, isEditor } = await requireUser();
  const settings = await loadSettings(supabase);
  const standardWorkingDays = settingBig(settings, "standard_working_days");

  const [balancesRes, attendanceRes, componentsRes, openingRes] =
    await Promise.all([
      supabase.from("employee_balances").select("id, name, balance, is_active"),
      supabase
        .from("attendance")
        .select("employee_id, status")
        .eq("date", today()),
      supabase
        .from("employee_salary_components")
        .select(
          "employee_id, amount, salary_component_types(accrual, is_basic, counts_toward_advance_cap, is_active)",
        ),
      supabase
        .from("ledger_entries")
        .select("id", { count: "exact", head: true })
        .eq("entry_type", "opening_balance"),
    ]);

  const balances = (balancesRes.data ?? []).filter((b) => b.is_active);

  // موجب = فلوس عمال محتجزة في المصنع | سالب = سلف لسه متسددتش
  let held = 0n;
  let owed = 0n;
  for (const b of balances) {
    const v = toBigInt(b.balance ?? 0);
    if (v > 0n) held += v;
    else owed += -v;
  }

  const presentToday = (attendanceRes.data ?? []).filter(
    (a) => a.status === "present",
  ).length;

  // مرتب الشهر التقديري = مجموع إجمالي مرتبات العمال النشطين
  const byEmployee = new Map<string, SalaryComponent[]>();
  for (const row of componentsRes.data ?? []) {
    const type = row.salary_component_types as unknown as {
      accrual: "monthly" | "per_attended_day";
      is_basic: boolean;
      counts_toward_advance_cap: boolean;
      is_active: boolean;
    } | null;
    if (!type?.is_active) continue;
    const list = byEmployee.get(row.employee_id) ?? [];
    list.push({
      name: "",
      amount: toBigInt(row.amount),
      accrual: type.accrual,
      isBasic: type.is_basic,
      countsTowardAdvanceCap: true,
    });
    byEmployee.set(row.employee_id, list);
  }

  const activeIds = new Set(balances.map((b) => b.id));
  let estimatedPayroll = 0n;
  for (const [id, comps] of byEmployee) {
    if (activeIds.has(id)) {
      estimatedPayroll += referenceSalary(comps, standardWorkingDays);
    }
  }

  const openingDone = (openingRes.count ?? 0) > 0;
  const topDebtors = [...balances]
    .filter((b) => toBigInt(b.balance ?? 0) < 0n)
    .sort((a, b) =>
      toBigInt(a.balance ?? 0) < toBigInt(b.balance ?? 0) ? -1 : 1,
    )
    .slice(0, 5);

  return (
    <div className="grid gap-4">
      {!openingDone && (
        <div className="card p-3 border-negative">
          <p className="text-[14px] font-semibold neg mb-1">
            الأرصدة الافتتاحية لسه ما اتدخلتش
          </p>
          <p className="text-[13px] text-muted mb-2">
            لو المصنع ماسك فلوس لعمال أو عليهم سلف قبل ما تستخدم النظام، لازم
            تدخلها الأول — من غيرها كل الأرصدة هتبدأ من صفر وهتبقى غلط.
          </p>
          <Link href="/setup" className="btn btn-primary text-[13px]">
            إدخال الأرصدة الافتتاحية
          </Link>
        </div>
      )}

      {/* الرقم اللي لازم يتشاف كل يوم */}
      <section className="card p-4">
        <h2 className="text-[13px] font-semibold text-muted mb-1">
          إجمالي فلوس العمال المحتجزة في المصنع
        </h2>
        <BigMoney value={held} tone />
        <p className="text-[13px] text-muted mt-1.5">
          دي مسؤولية مالية حقيقية على المصنع — لو العمال طلبوها مرة واحدة لازم
          تكون موجودة.
        </p>
      </section>

      <div className="grid gap-3 sm:grid-cols-3">
        <section className="card p-3">
          <h2 className="text-[13px] font-semibold text-muted mb-1">
            إجمالي السلف المستحقة
          </h2>
          <Money value={owed} className="!text-[22px] font-semibold neg" />
        </section>

        <section className="card p-3">
          <h2 className="text-[13px] font-semibold text-muted mb-1">
            الحاضرين النهاردة
          </h2>
          <div className="num !text-[22px] font-semibold">
            {presentToday} / {balances.length}
          </div>
        </section>

        <section className="card p-3">
          <h2 className="text-[13px] font-semibold text-muted mb-1">
            مرتب الشهر التقديري
          </h2>
          <Money
            value={estimatedPayroll}
            className="!text-[22px] font-semibold"
          />
        </section>
      </div>

      {topDebtors.length > 0 && (
        <section className="card overflow-hidden">
          <h2 className="text-[13px] font-semibold text-muted px-3 py-2 border-b border-line">
            أكبر السلف القايمة
          </h2>
          <table className="tbl">
            <tbody>
              {topDebtors.map((b) => (
                <tr key={b.id}>
                  <td>
                    <Link
                      href={`/employees/${b.id}`}
                      className="hover:underline"
                    >
                      {b.name}
                    </Link>
                  </td>
                  <td className="money w-32">
                    <Money value={toBigInt(b.balance ?? 0)} signed tone />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {balances.length === 0 && (
        <div className="card p-4 text-center">
          <p className="text-[14px] text-muted mb-3">
            مفيش موظفين لسه. ابدأ بإضافة العمال.
          </p>
          {isEditor && (
            <Link href="/employees/new" className="btn btn-primary">
              إضافة موظف
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
