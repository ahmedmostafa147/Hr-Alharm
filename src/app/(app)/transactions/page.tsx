import Link from "next/link";
import { BtnLink } from "@/components/btn-link";
import { ScreenIntro } from "@/components/screen-intro";
import { ViewerNote } from "@/components/viewer-note";
import { requireUser } from "@/lib/supabase/server";
import { Money } from "@/components/money";
import { toBigInt } from "@/lib/money";
import { loadSettings, settingBig } from "@/lib/settings";
import { loadAllComponents, loadBalances } from "@/lib/employees";
import { referenceSalary, ENTRY_LABEL } from "@/lib/ledger";
import { formatDate, formatDateTime, todayISO } from "@/lib/dates";
import { TransactionForm, type EmployeeOption } from "./transaction-form";
import { RepaymentForm } from "./repayment-form";
import { VoidButton } from "./void-button";
import { cancelRepaymentPlan } from "./actions";

export const dynamic = "force-dynamic";

export default async function TransactionsPage() {
  const { supabase, isEditor } = await requireUser();
  const settings = await loadSettings(supabase);
  const workingDays = settingBig(settings, "standard_working_days");
  const capPercent = settingBig(settings, "advance_cap_percent");

  const [
    { data: employees },
    components,
    balances,
    { data: entries },
    { data: plans },
  ] = await Promise.all([
    supabase
      .from("employees")
      .select("id, name")
      .eq("is_active", true)
      .order("name"),
    loadAllComponents(supabase),
    loadBalances(supabase),
    supabase
      .from("ledger_entries")
      .select(
        "id, employee_id, entry_type, amount, entry_date, description, recorded_by, recorded_at, is_voided, voided_reason, cap_override, employees(name)",
      )
      .order("recorded_at", { ascending: false })
      .limit(50),
    supabase
      .from("repayment_plans")
      .select(
        "id, total_amount, monthly_amount, months, start_month, employees(name)",
      )
      .eq("status", "active")
      .order("start_month", { ascending: false }),
  ]);

  const activePlans = plans ?? [];

  const options: EmployeeOption[] = (employees ?? []).map((e) => ({
    id: e.id,
    name: e.name,
    balance: (balances.get(e.id) ?? 0n).toString(),
    referenceSalary: referenceSalary(
      components.get(e.id) ?? [],
      workingDays,
    ).toString(),
  }));

  return (
    <div className="grid gap-4">
      <ScreenIntro
        title="الحركات"
        what="كل حاجة بتزوّد أو بتنقّص حساب العامل بتتسجّل هنا: السلف، الصرفيات، المكافآت، والخصومات. الحساب الجاري لكل عامل بيتحرّك من الشاشة دي."
        steps={[
          "اختار العامل، وبعدين نوع الحركة (سلفة، مكافأة، خصم…).",
          "اكتب المبلغ والتاريخ وسبب واضح — السبب ده بيظهر في كشف حساب العامل.",
          "لو غلطت، ماتمسحش: دوس «إلغاء» جنب الحركة واكتب السبب.",
        ]}
        warning="السلفة ليها سقف بنسبة من الأجر — لو المبلغ عدّى السقف النظام هيرفضه. والحركة الملغية بتفضل ظاهرة مشطوبة في الكشف عن قصد، عشان الورق يفضل قابل للتصديق قدام العامل."
      />
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h1 className="text-lg font-bold">الحركات</h1>
        <BtnLink href="/bonuses" className="text-[14px]">
          مكافأة جماعية
        </BtnLink>
      </div>

      <section className="card p-4">
        <h2 className="text-[13px] font-semibold text-muted mb-3">
          تسجيل حركة جديدة
        </h2>
        {options.length === 0 ? (
          <p className="text-[14px] text-muted">
            مفيش موظفين نشطين.{" "}
            {isEditor && (
              <Link href="/employees/new" className="underline">
                ضيف موظف
              </Link>
            )}
          </p>
        ) : isEditor ? (
          <TransactionForm
            employees={options}
            capPercent={capPercent.toString()}
            today={todayISO()}
          />
        ) : (
          <ViewerNote what="تسجيل حركة" />
        )}
      </section>

      <section className="card p-4">
        <h2 className="text-[13px] font-semibold text-muted mb-1">
          خطط التقسيط
        </h2>
        <p className="text-[12px] text-muted mb-3">
          خطة التقسيط <span className="font-medium">مش</span> بتعمل حركة في
          الحساب — الحساب الجاري بيسدد نفسه لوحده لما المرتب يتقيد. وظيفتها إنها
          تحدد المبلغ المقترح صرفه للعامل وقت الدفع (المستحق − القسط).
        </p>

        {activePlans.length > 0 && (
          <div className="overflow-x-auto mb-4">
            <table className="tbl">
              <thead>
                <tr>
                  <th>الموظف</th>
                  <th>الإجمالي</th>
                  <th>القسط الشهري</th>
                  <th>الشهور</th>
                  <th>يبدأ من</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {activePlans.map((p) => (
                  <tr key={p.id}>
                    <td className="font-medium">{p.employees?.name ?? "—"}</td>
                    <td className="money">
                      <Money value={toBigInt(p.total_amount)} />
                    </td>
                    <td className="money">
                      <Money value={toBigInt(p.monthly_amount)} />
                    </td>
                    <td className="num">{p.months}</td>
                    <td className="num !text-start">
                      {formatDate(p.start_month)}
                    </td>
                    <td>
                      {isEditor && (
                        <form action={cancelRepaymentPlan}>
                          <input type="hidden" name="id" value={p.id} />
                          <button className="btn !px-2 !py-0.5 text-[13px]">
                            إلغاء الخطة
                          </button>
                        </form>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {options.length > 0 &&
          (isEditor ? (
            <RepaymentForm
              employees={employees ?? []}
              defaultMonth={todayISO().slice(0, 7)}
            />
          ) : (
            <ViewerNote what="خطة تقسيط" />
          ))}
      </section>

      <section className="card overflow-hidden">
        <h2 className="text-[13px] font-semibold text-muted px-3 py-2 border-b border-line">
          آخر 50 حركة
        </h2>
        {(entries ?? []).length === 0 ? (
          <p className="p-4 text-center text-muted text-[14px]">
            مفيش حركات لسه.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead>
                <tr>
                  <th>التاريخ</th>
                  <th>الموظف</th>
                  <th>النوع</th>
                  <th>البيان</th>
                  <th>المبلغ</th>
                  <th className="hidden lg:table-cell">سجّلها</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {(entries ?? []).map((e) => (
                  <tr key={e.id} className={e.is_voided ? "text-muted" : ""}>
                    <td className="num !text-start whitespace-nowrap">
                      {formatDate(e.entry_date)}
                    </td>
                    <td className="whitespace-nowrap">
                      <Link
                        href={`/employees/${e.employee_id}`}
                        className="hover:underline"
                      >
                        {e.employees?.name ?? "—"}
                      </Link>
                    </td>
                    <td className="whitespace-nowrap">
                      {ENTRY_LABEL[e.entry_type]}
                    </td>
                    <td>
                      <span className={e.is_voided ? "voided" : ""}>
                        {e.description ?? "—"}
                      </span>
                      {e.is_voided && (
                        <span className="text-[12px] neg block">
                          ملغية — {e.voided_reason}
                        </span>
                      )}
                    </td>
                    <td className="money">
                      <span className={e.is_voided ? "voided" : ""}>
                        <Money
                          value={toBigInt(e.amount)}
                          signed
                          tone={!e.is_voided}
                        />
                      </span>
                    </td>
                    <td className="hidden lg:table-cell text-[12px] text-muted whitespace-nowrap">
                      {e.recorded_by}
                      <br />
                      {formatDateTime(e.recorded_at)}
                    </td>
                    <td>
                      {isEditor && !e.is_voided && (
                        <VoidButton entryId={e.id} />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p className="text-[13px] text-muted">
        مفيش حذف في النظام. الإلغاء بيسيب الحركة ظاهرة مشطوبة بسببها وبيشيلها من
        الرصيد — عشان كشف الحساب يفضل قابل للتصديق قدام العامل.
      </p>
    </div>
  );
}
