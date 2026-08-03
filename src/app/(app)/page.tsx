import Link from "next/link";
import { requireUser } from "@/lib/supabase/server";
import { orThrow } from "@/lib/db";
import { monthLabel } from "@/lib/dates";
import { BigMoney, Money } from "@/components/money";
import { toBigInt } from "@/lib/money";
import { loadSettings, settingBig, restDays } from "@/lib/settings";
import { findAttendanceGaps } from "@/lib/attendance-gaps";
import { formatDate } from "@/lib/dates";
import { referenceSalary, type SalaryComponent } from "@/lib/ledger";
import { Section, Stat } from "@/components/section";
import { BtnLink } from "@/components/btn-link";

/** عنوان قسم — بيفصل مجموعات الشاشة عن بعضها */
function Group({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="grid gap-3">
      <h2 className="text-[13px] font-semibold text-muted border-b border-line pb-1.5">
        {title}
      </h2>
      {children}
    </section>
  );
}

/** تنبيه بعنوان وشرح وأزرار — شكل واحد لكل التنبيهات */
function Alert({
  tone,
  title,
  body,
  actions,
}: {
  tone: "danger" | "warn";
  title: React.ReactNode;
  body: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div
      className={`card p-4 ${
        tone === "danger" ? "border-negative" : "border-gold/50 bg-surface"
      }`}
    >
      <p
        className={`text-[14px] font-bold mb-1 ${tone === "danger" ? "neg" : ""}`}
      >
        {title}
      </p>
      <p className="text-[13px] text-muted leading-relaxed">{body}</p>
      {actions && <div className="flex gap-2 flex-wrap mt-3">{actions}</div>}
    </div>
  );
}

export const dynamic = "force-dynamic";

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function monthStartISO(): string {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-01`;
}

export default async function Dashboard() {
  const { supabase, isEditor } = await requireUser();
  const settings = await loadSettings(supabase);
  const standardWorkingDays = settingBig(settings, "standard_working_days");

  const [balancesRes, attendanceRes, componentsRes, openingRes] =
    await Promise.all([
      supabase.from("employee_balances").select("id, name, balance, is_active"),
      // الشهر كله مش النهاردة بس: منه بنطلع الحاضرين النهاردة
      // والأيام اللي فاتت من غير تسجيل
      supabase
        .from("attendance")
        .select("employee_id, status, date")
        .gte("date", monthStartISO())
        .lte("date", today()),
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

  // الشهر اللي خلص ولسه ما اتقفلش. بنبص على الشهر اللي فات بس —
  // الشهر الحالي لسه شغال وطبيعي إنه مفتوح.
  const now = new Date();
  const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevYear = prev.getFullYear();
  const prevMonth = prev.getMonth() + 1;

  const { data: prevRun } = await supabase
    .from("payroll_runs")
    .select("status")
    .eq("year", prevYear)
    .eq("month", prevMonth)
    .maybeSingle();

  const prevMonthOpen = prevRun?.status !== "finalized";

  // المبيعات والمشتريات — الأرقام دي هي شغل المصنع اليومي دلوقتي،
  // فمينفعش الرئيسية تفضل عمال ومرتبات بس
  const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;

  const customerBalances =
    orThrow(
      await supabase
        .from("customer_balances")
        .select("id, name, balance, is_active"),
      "أرصدة العملاء",
    ) ?? [];

  const supplierBalances =
    orThrow(
      await supabase.from("supplier_balances").select("balance, is_active"),
      "أرصدة الموردين",
    ) ?? [];

  const monthInvoices =
    orThrow(
      await supabase
        .from("invoices")
        .select("kind, total")
        .eq("is_voided", false)
        .gte("invoice_date", monthStart)
        .lte("invoice_date", today()),
      "فواتير الشهر",
    ) ?? [];

  // المرتجع بينقّص من مبيعات الشهر، زي ما بينقّص من حساب العميل
  const monthSales = monthInvoices.reduce(
    (s, v) =>
      v.kind === "return" ? s - toBigInt(v.total) : s + toBigInt(v.total),
    0n,
  );

  let dueFromCustomers = 0n;
  for (const c of customerBalances) {
    if (!c.is_active) continue;
    const v = toBigInt(c.balance ?? 0);
    if (v > 0n) dueFromCustomers += v;
  }

  let dueToSuppliers = 0n;
  for (const s of supplierBalances) {
    if (!s.is_active) continue;
    const v = toBigInt(s.balance ?? 0);
    if (v > 0n) dueToSuppliers += v;
  }

  const topCustomers = customerBalances
    .filter((c) => c.is_active && toBigInt(c.balance ?? 0) > 0n)
    .sort((a, b) =>
      toBigInt(a.balance ?? 0) > toBigInt(b.balance ?? 0) ? -1 : 1,
    )
    .slice(0, 5);

  const hasSalesData = customerBalances.length > 0 || supplierBalances.length > 0;

  // التشغيل والمخزن — ده شغل الحوش نفسه، ومن غيره الرئيسية بتقول
  // فلوس بس ومابتقولش المصنع عامل إيه
  const [openOrdersRes, monthRunsRes, draftTakeRes, stockRes] =
    await Promise.all([
      supabase
        .from("work_orders")
        .select("id, number, target_kg, product_items(name), customers(name)")
        .eq("status", "open")
        .order("order_date", { ascending: true }),
      supabase
        .from("work_order_runs")
        .select("output_kg, waste_kg, stage")
        .gte("run_date", monthStart)
        .lte("run_date", today()),
      supabase
        .from("stocktakes")
        .select("id, taken_on")
        .eq("status", "draft")
        .order("taken_on", { ascending: true })
        .limit(1)
        .maybeSingle(),
      supabase
        .from("stock_balances")
        .select("item_id, item_name, balance_kg, is_third_party"),
    ]);

  const openOrders = openOrdersRes.data ?? [];
  const monthRuns = monthRunsRes.data ?? [];
  const draftTake = draftTakeRes.data;

  // التام بيتحسب من مرحلة المقص بس — البكر الطالع من الفيلم لسه
  // هيتقص، فلو جمعنا المرحلتين هنعدّ نفس الكيلو مرتين
  const monthFinishedKg = monthRuns
    .filter((r) => r.stage === "cut")
    .reduce((s, r) => s + Number(r.output_kg ?? 0), 0);
  const monthWasteKg = monthRuns.reduce(
    (s, r) => s + Number(r.waste_kg ?? 0),
    0,
  );

  // رصيد سالب معناه إن في حاجة اتصرفت من غير ما تتسجل إنها دخلت.
  // مش ممكن يكون فعلي — يبقى تسجيل ناقص، والجرد هو اللي بيظبّطه.
  const negativeStock = (stockRes.data ?? []).filter(
    (b) => Number(b.balance_kg ?? 0) < 0,
  );

  const hasFactoryData =
    openOrders.length > 0 ||
    monthRuns.length > 0 ||
    (stockRes.data ?? []).length > 0;

  // نفس خطر أرصدة العمال: عميل موجود من غير رصيد افتتاحي معناه
  // إن كشف حسابه هيطلع ناقص اللي كان عليه قبل النظام
  const custOpeningRes = await supabase
    .from("customer_ledger")
    .select("id", { count: "exact", head: true })
    .eq("entry_type", "opening_balance")
    .eq("is_voided", false);
  const supOpeningRes = await supabase
    .from("supplier_ledger")
    .select("id", { count: "exact", head: true })
    .eq("entry_type", "opening_balance")
    .eq("is_voided", false);

  const customerOpeningMissing =
    customerBalances.some((c) => c.is_active) && (custOpeningRes.count ?? 0) === 0;
  const supplierOpeningMissing =
    supplierBalances.some((s) => s.is_active) && (supOpeningRes.count ?? 0) === 0;

  const balances = (balancesRes.data ?? []).filter((b) => b.is_active);

  // موجب = مستحق للعامل | سالب = سلف عليه لسه متسددتش
  let held = 0n;
  let owed = 0n;
  for (const b of balances) {
    const v = toBigInt(b.balance ?? 0);
    if (v > 0n) held += v;
    else owed += -v;
  }

  const attendanceRows = attendanceRes.data ?? [];
  const presentToday = attendanceRows.filter(
    (a) => a.date === today() && a.status === "present",
  ).length;

  // تسجيل الحضور هو الحاجة الوحيدة اللي لازم تتعمل كل يوم، ولو يوم
  // فات مافيش طريقة تعرف مين كان موجود فيه غير الذاكرة. وإقفال
  // الشهر مالوش رجوع، فاليوم الناقص بيتحوّل مرتب ناقص.
  const gaps = findAttendanceGaps({
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    restDays: restDays(settings),
    recordedDates: new Set(attendanceRows.map((a) => a.date)),
  });
  const olderGaps = gaps.filter((d) => d !== today());

  // findAttendanceGaps بتعتبر اليوم متسجّل لو فيه أي تسجيل واحد،
  // فيوم اتسجل فيه ٣ عمال من ٢٠ مابيبانش ناقص. على الرئيسية ده مش
  // كفاية — التذكير لازم يفضل ظاهر لحد ما كل العمال يتسجلوا.
  const recordedToday = new Set(
    attendanceRows.filter((a) => a.date === today()).map((a) => a.employee_id),
  ).size;
  const isRestDay = restDays(settings).includes(new Date().getDay());
  const attendanceDue =
    balances.length > 0 && !isRestDay && recordedToday < balances.length;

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
    <div className="grid gap-6">
      {/*
        التنبيهات فوق كل حاجة، وأخطرها فوق.

        تسجيل الحضور هو الفعل الوحيد اللي لازم يتعمل **كل يوم**، وباقي
        الشاشات بتستحمل التأجيل. اليوم اللي بيفوت مفيش طريقة ترجّعه غير
        الذاكرة، وإقفال الشهر مالوش رجوع.
      */}
      {(attendanceDue ||
        (balances.length > 0 && olderGaps.length > 0) ||
        !openingDone ||
        (openingDone && prevMonthOpen) ||
        customerOpeningMissing ||
        supplierOpeningMissing) && (
        <div className="grid gap-3">
          {attendanceDue && (
            <Alert
              tone="danger"
              title={
                recordedToday === 0
                  ? "لسه ما سجلتش حضور النهاردة"
                  : "حضور النهاردة لسه ما خلصش"
              }
              body={
                <>
                  {recordedToday === 0 ? (
                    <>
                      <span className="num">{balances.length}</span> عامل لسه
                      محصلهمش تسجيل.
                    </>
                  ) : (
                    <>
                      اتسجّل <span className="num">{recordedToday}</span> من{" "}
                      <span className="num">{balances.length}</span> — فاضل{" "}
                      <span className="num">
                        {balances.length - recordedToday}
                      </span>
                      .
                    </>
                  )}{" "}
                  لو اليوم فات من غير تسجيل، مفيش طريقة تعرف مين كان موجود غير
                  إنك تفتكر.
                </>
              }
              actions={
                <BtnLink href="/attendance" variant="primary">
                  {recordedToday === 0
                    ? "سجّل حضور النهاردة"
                    : "كمّل حضور النهاردة"}
                </BtnLink>
              }
            />
          )}

          {!openingDone && (
            <Alert
              tone="danger"
              title="الأرصدة الافتتاحية لسه ما اتدخلتش"
              body="لو في مستحقات لعمال أو سلف عليهم قبل ما تستخدم النظام، لازم تدخلها الأول — من غيرها كل الأرصدة هتبدأ من صفر وهتبقى غلط."
              actions={
                <BtnLink href="/setup" variant="primary" className="text-[13px]">
                  إدخال الأرصدة الافتتاحية
                </BtnLink>
              }
            />
          )}

          {(customerOpeningMissing || supplierOpeningMissing) && (
            <Alert
              tone="danger"
              title={
                customerOpeningMissing && supplierOpeningMissing
                  ? "أرصدة العملاء والموردين الافتتاحية لسه ما اتدخلتش"
                  : customerOpeningMissing
                    ? "أرصدة العملاء الافتتاحية لسه ما اتدخلتش"
                    : "أرصدة الموردين الافتتاحية لسه ما اتدخلتش"
              }
              body="اللي كان عليهم أو علينا قبل النظام مش متسجّل، والأرصدة اللي بتشوفها بتحسب الفواتير اللي اتكتبت هنا وبس."
              actions={
                <>
                  {customerOpeningMissing && (
                    <BtnLink href="/setup/customers" variant="primary" className="text-[13px]">
                      أرصدة العملاء
                    </BtnLink>
                  )}
                  {supplierOpeningMissing && (
                    <BtnLink href="/setup/suppliers" variant="primary" className="text-[13px]">
                      أرصدة الموردين
                    </BtnLink>
                  )}
                </>
              }
            />
          )}

          {balances.length > 0 && olderGaps.length > 0 && (
            <Alert
              tone="warn"
              title={
                <>
                  <span className="num">{olderGaps.length}</span>{" "}
                  {olderGaps.length === 1 ? "يوم شغل" : "أيام شغل"} فاتت من غير
                  تسجيل حضور
                </>
              }
              body={
                <>
                  {olderGaps
                    .slice(-5)
                    .map((d) => formatDate(d))
                    .join(" · ")}
                  {olderGaps.length > 5 ? " …" : ""}
                </>
              }
              actions={olderGaps.slice(-3).map((d) => (
                <BtnLink key={d} href={`/attendance?date=${d}`} className="text-[13px]">
                  <span className="num">{formatDate(d)}</span>
                </BtnLink>
              ))}
            />
          )}

          {openingDone && prevMonthOpen && (
            <Alert
              tone="warn"
              title={`${monthLabel(prevYear, prevMonth)} خلص ولسه ما اتقفلش`}
              body="من غير إقفال، مرتبات الشهر ده ما اتقيدتش في حسابات العمال ومفيش قسايم اتطلعت."
              actions={
                <BtnLink href={`/payroll?year=${prevYear}&month=${prevMonth}`} variant="primary" className="text-[13px]">
                  افتح مرتبات {monthLabel(prevYear, prevMonth)}
                </BtnLink>
              }
            />
          )}

          {draftTake && (
            <Alert
              tone="warn"
              title="في ورقة جرد مفتوحة"
              body={`جرد بتاريخ ${formatDate(draftTake.taken_on)} لسه ماترحّلش. لحد ما يترحّل، فروق العدّ مش داخلة المخزن والأرصدة لسه على الدفتر القديم.`}
              actions={
                <BtnLink href={`/stock/count/${draftTake.id}`} variant="primary" className="text-[13px]">
                  كمّل الجرد
                </BtnLink>
              }
            />
          )}

          {negativeStock.length > 0 && (
            <Alert
              tone="danger"
              title={`في ${negativeStock.length} صنف رصيدهم بالسالب`}
              body={
                <>
                  الرصيد السالب مش ممكن يكون حقيقي — يعني في حاجة اتصرفت أو
                  اتباعت من غير ما يتسجّل إنها دخلت.{" "}
                  {negativeStock
                    .slice(0, 4)
                    .map((b) => `${b.item_name} (${Number(b.balance_kg ?? 0)})`)
                    .join("، ")}
                  {negativeStock.length > 4 &&
                    ` و${negativeStock.length - 4} غيرهم`}
                  .
                </>
              }
              actions={
                <BtnLink href="/stock/count" variant="primary" className="text-[13px]">
                  افتح جرد
                </BtnLink>
              }
            />
          )}
        </div>
      )}

      {/* ============ العمال والمرتبات ============ */}
      <Group title="العمال والمرتبات">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {/* الرقم اللي لازم يتشاف كل يوم — بياخد عرض مضاعف عشان يفضل الأكبر */}
          <div className="sm:col-span-2">
            <Stat
              label="إجمالي المستحق للعمال"
              value={<BigMoney value={held} tone />}
              hint="دي مستحقات فعلية للعمال — لو طلبوها مرة واحدة لازم تكون موجودة."
            />
          </div>
          <Stat
            label="إجمالي السلف المستحقة"
            value={<Money value={owed} />}
            tone="negative"
            hint="سلف على العمال لسه ما اتسددتش."
          />
          <Stat
            label="الحاضرين النهاردة"
            value={
              <span className="num">
                {presentToday} / {balances.length}
              </span>
            }
            hint="من العمال النشطين."
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Stat
            label="مرتب الشهر التقديري"
            value={<Money value={estimatedPayroll} />}
            hint="إجمالي مرتبات العمال النشطين قبل الخصومات والإضافي."
          />
          {topDebtors.length > 0 && (
            <Section title="أكبر السلف القايمة" flush>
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
            </Section>
          )}
        </div>

        {balances.length === 0 && (
          <Section>
            <div className="text-center">
              <p className="text-[14px] text-muted mb-3">
                مفيش موظفين لسه. ابدأ بإضافة العمال.
              </p>
              {isEditor && (
                <BtnLink href="/employees/new" variant="primary">
                  إضافة موظف
                </BtnLink>
              )}
            </div>
          </Section>
        )}
      </Group>

      {/* ============ المبيعات والمشتريات ============ */}
      {hasSalesData && (
        <Group title="المبيعات والمشتريات">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <Stat
              label="مطلوب من العملاء"
              value={<BigMoney value={dueFromCustomers} />}
              hint="فلوس بضاعة خرجت من المصنع ولسه ما اتحصلتش."
              action={
                <BtnLink href="/customers" className="text-[13px]">
                  العملاء
                </BtnLink>
              }
            />
            <Stat
              label="مطلوب منك للموردين"
              value={<BigMoney value={dueToSuppliers} />}
              hint="خامات دخلت المصنع ولسه ما اتدفعش تمنها."
              action={
                <BtnLink href="/suppliers" className="text-[13px]">
                  الموردين
                </BtnLink>
              }
            />
            <Stat
              label={`مبيعات ${monthLabel(now.getFullYear(), now.getMonth() + 1)}`}
              value={<Money value={monthSales} />}
              hint="لحد النهاردة، بعد خصم المرتجعات. الملغية مش داخلة."
            />
          </div>

          {topCustomers.length > 0 && (
            <Section title="أكبر اللي مطلوب من العملاء" flush>
              <table className="tbl">
                <tbody>
                  {topCustomers.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <Link
                          href={`/customers/${c.id}`}
                          className="hover:underline"
                        >
                          {c.name}
                        </Link>
                      </td>
                      <td className="money w-32">
                        <Money value={toBigInt(c.balance ?? 0)} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Section>
          )}
        </Group>
      )}

      {/* ============ الحوش ============ */}
      {hasFactoryData && (
        <Group title="التشغيل والمخزن">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <Stat
              label="أوامر تشغيل مفتوحة"
              value={<span className="num">{openOrders.length}</span>}
              hint={
                openOrders.length === 0
                  ? "مفيش شغل مفتوح على الماكينات دلوقتي."
                  : "شغل لسه ماخلصش وماتقفلش أمره."
              }
              action={
                <BtnLink href="/production" className="text-[13px]">
                  أوامر التشغيل
                </BtnLink>
              }
            />
            <Stat
              label={`تام ${monthLabel(now.getFullYear(), now.getMonth() + 1)}`}
              value={
                <span className="num">
                  {monthFinishedKg.toLocaleString("ar-EG")}{" "}
                  <span className="text-[15px] font-normal text-muted">
                    كيلو
                  </span>
                </span>
              }
              hint={
                monthWasteKg > 0
                  ? `الطالع من المقص — والهالك ${monthWasteKg.toLocaleString("ar-EG")} كيلو.`
                  : "الطالع من المقص لحد النهاردة."
              }
              action={
                <BtnLink href="/reports/production" className="text-[13px]">
                  تقرير الإنتاج
                </BtnLink>
              }
            />
            <Stat
              label="المخزن"
              value={
                <span className="num">
                  {(stockRes.data ?? []).filter(
                    (b) => Number(b.balance_kg ?? 0) > 0,
                  ).length}{" "}
                  <span className="text-[15px] font-normal text-muted">
                    صنف
                  </span>
                </span>
              }
              hint="أصناف ليها رصيد دلوقتي."
              action={
                <BtnLink href="/stock" className="text-[13px]">
                  المخزن
                </BtnLink>
              }
            />
          </div>

          {openOrders.length > 0 && (
            <Section
              title="الشغل المفتوح دلوقتي"
              flush
              actions={
                openOrders.length > 5 ? (
                  <span className="text-[12px] text-muted self-center">
                    و{openOrders.length - 5} غيرهم
                  </span>
                ) : undefined
              }
            >
              <table className="tbl">
                <tbody>
                  {openOrders.slice(0, 5).map((o) => (
                    <tr key={o.id}>
                      <td>
                        <Link
                          href={`/production/${o.id}`}
                          className="hover:underline"
                        >
                          أمر {o.number}
                        </Link>
                        <span className="block text-[12px] text-muted">
                          {o.product_items?.name ?? "—"}
                          {o.customers?.name && <> — {o.customers.name}</>}
                        </span>
                      </td>
                      <td className="num w-28">
                        {Number(o.target_kg ?? 0).toLocaleString("ar-EG")} ك
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Section>
          )}
        </Group>
      )}
    </div>
  );
}
