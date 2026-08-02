import Link from "next/link";
import { ScreenIntro } from "@/components/screen-intro";
import { requireUser } from "@/lib/supabase/server";
import { Money } from "@/components/money";
import { loadAllComponents, loadBalances } from "@/lib/employees";
import { loadSettings, settingBig } from "@/lib/settings";
import { referenceSalary } from "@/lib/ledger";
import { formatDate } from "@/lib/dates";

export const dynamic = "force-dynamic";

export default async function EmployeesPage(props: {
  searchParams: Promise<{ show?: string; q?: string }>;
}) {
  const { show, q } = await props.searchParams;
  const showArchived = show === "archived";
  const query = (q ?? "").trim();

  const { supabase, isEditor } = await requireUser();
  const settings = await loadSettings(supabase);
  const workingDays = settingBig(settings, "standard_working_days");

  let employeeQuery = supabase
    .from("employees")
    .select("id, name, job_title, phone, start_date, end_date, is_active")
    .eq("is_active", !showArchived)
    .order("name");

  // البحث في الاسم والوظيفة. % و _ ليهم معنى خاص في ilike فبنهرّبهم،
  // وإلا واحد بيدوّر على «٪» يرجعله كل الموظفين.
  if (query) {
    const safe = query.replace(/[%_\\]/g, (c) => "\\" + c);
    employeeQuery = employeeQuery.or(
      `name.ilike.%${safe}%,job_title.ilike.%${safe}%`,
    );
  }

  const [{ data: employees }, components, balances] = await Promise.all([
    employeeQuery,
    loadAllComponents(supabase),
    loadBalances(supabase),
  ]);

  const rows = employees ?? [];

  return (
    <div className="grid gap-3">
      <ScreenIntro
        title="الموظفين"
        what="كل عمال المصنع هنا، وقدام كل واحد رصيده الحالي: بالأخضر يعني ليه مرتب مستحق، وبالأحمر يعني عليه سلفة."
        steps={[
          "دوس على اسم أي عامل تشوف ملفه وحركاته وكشف حسابه.",
          "«+ موظف جديد» لإضافة عامل — وبعد ما تحفظه تحدّد مكوّنات مرتبه.",
          "العامل اللي مشي ماتمسحوش: أرشفه، عشان تاريخه وكشف حسابه يفضلوا موجودين.",
        ]}
      />
      <form className="flex gap-2 items-end flex-wrap">
        {showArchived && <input type="hidden" name="show" value="archived" />}
        <div className="flex-1 min-w-48">
          <label className="label" htmlFor="q">
            دوّر على عامل
          </label>
          <input
            id="q"
            name="q"
            defaultValue={query}
            placeholder="بالاسم أو الوظيفة"
            className="field"
          />
        </div>
        <button className="btn text-[14px]" type="submit">
          بحث
        </button>
        {query && (
          <Link
            href={showArchived ? "/employees?show=archived" : "/employees"}
            className="btn text-[14px]"
          >
            إلغاء البحث
          </Link>
        )}
      </form>

      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h1 className="text-lg font-bold">
          {showArchived ? "الموظفين المؤرشفين" : "الموظفين"}
          <span className="text-muted font-normal text-[14px] mr-2">
            ({rows.length})
          </span>
        </h1>
        <div className="flex gap-2">
          <Link
            href={showArchived ? "/employees" : "/employees?show=archived"}
            className="btn text-[14px]"
          >
            {showArchived ? "النشطين" : "المؤرشفين"}
          </Link>
          {isEditor && (
            <Link href="/employees/new" className="btn btn-primary text-[14px]">
              + موظف جديد
            </Link>
          )}
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="card p-6 text-center text-muted text-[14px]">
          {query
            ? `مفيش نتيجة لـ «${query}».`
            : showArchived
              ? "مفيش موظفين مؤرشفين."
              : "مفيش موظفين لسه."}
        </div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="tbl">
            <thead>
              <tr>
                <th>الاسم</th>
                <th className="hidden sm:table-cell">الوظيفة</th>
                <th className="hidden md:table-cell">التليفون</th>
                <th className="hidden lg:table-cell">تاريخ البداية</th>
                <th>إجمالي المرتب الشهري</th>
                <th>الرصيد</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((e) => {
                const comps = components.get(e.id) ?? [];
                const ref = referenceSalary(comps, workingDays);
                const balance = balances.get(e.id) ?? 0n;
                return (
                  <tr key={e.id}>
                    <td>
                      <Link
                        href={`/employees/${e.id}`}
                        className="font-medium hover:underline"
                      >
                        {e.name}
                      </Link>
                      {comps.length === 0 && (
                        <span className="text-[12px] neg mr-2">
                          (مفيش مرتب متسجل)
                        </span>
                      )}
                    </td>
                    <td className="hidden sm:table-cell text-muted">
                      {e.job_title ?? "—"}
                    </td>
                    <td className="hidden md:table-cell num !text-start text-muted">
                      {e.phone ?? "—"}
                    </td>
                    <td className="hidden lg:table-cell num !text-start text-muted">
                      {formatDate(e.start_date)}
                    </td>
                    <td className="money">
                      <Money value={ref} />
                    </td>
                    <td className="money">
                      <Money value={balance} signed tone />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <p className="text-[13px] text-muted">
        الرصيد <span className="pos font-medium">الموجب</span> معناه مرتب مستحق
        للعامل، و<span className="neg font-medium">السالب</span> معناه إن العامل
        عليه سلفة لسه متسددتش.
      </p>
    </div>
  );
}
