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
    <div className="grid gap-4">
      {/*
        تذكير الحضور فوق كل حاجة.

        ده الفعل الوحيد اللي لازم يتعمل **كل يوم**، وباقي الشاشات
        بتستحمل التأجيل. اليوم اللي بيفوت مفيش طريقة ترجّعه غير
        الذاكرة، وإقفال الشهر مالوش رجوع — فاليوم الناقص بيتحوّل
        مرتب ناقص لعامل والخلاف بيبان بعد شهور.
      */}
      {attendanceDue && (
        <div className="card p-4 border-negative">
          <p className="text-[15px] font-bold neg mb-1">
            {recordedToday === 0
              ? "لسه ما سجلتش حضور النهاردة"
              : "حضور النهاردة لسه ما خلصش"}
          </p>
          <p className="text-[13px] text-muted mb-3">
            {recordedToday === 0 ? (
              <>
                <span className="num">{balances.length}</span> عامل لسه محصلهمش
                تسجيل.
              </>
            ) : (
              <>
                اتسجّل <span className="num">{recordedToday}</span> من{" "}
                <span className="num">{balances.length}</span> — فاضل{" "}
                <span className="num">{balances.length - recordedToday}</span>.
              </>
            )}{" "}
            لو اليوم فات من غير تسجيل، مفيش طريقة تعرف مين كان موجود غير إنك
            تفتكر.
          </p>
          <Link href="/attendance" className="btn btn-primary">
            {recordedToday === 0 ? "سجّل حضور النهاردة" : "كمّل حضور النهاردة"}
          </Link>
        </div>
      )}

      {balances.length > 0 && olderGaps.length > 0 && (
        <div className="card p-3 bg-surface border-gold/50">
          <p className="text-[14px] font-semibold mb-1">
            <span className="num">{olderGaps.length}</span>{" "}
            {olderGaps.length === 1 ? "يوم شغل" : "أيام شغل"} فاتت من غير تسجيل
            حضور
          </p>
          <p className="text-[13px] text-muted mb-2">
            {olderGaps
              .slice(-5)
              .map((d) => formatDate(d))
              .join(" · ")}
            {olderGaps.length > 5 ? " …" : ""}
          </p>
          <div className="flex gap-2 flex-wrap">
            {olderGaps.slice(-3).map((d) => (
              <Link
                key={d}
                href={`/attendance?date=${d}`}
                className="btn text-[13px]"
              >
                <span className="num">{formatDate(d)}</span>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* بيظهر بعد ما الأرصدة الافتتاحية تتدخل — قبل كده الأولوية ليها */}
      {openingDone && prevMonthOpen && (
        <div className="card p-3 bg-surface border-gold/50">
          <p className="text-[14px] font-semibold mb-1">
            {monthLabel(prevYear, prevMonth)} خلص ولسه ما اتقفلش
          </p>
          <p className="text-[13px] text-muted mb-2">
            من غير إقفال، مرتبات الشهر ده ما اتقيدتش في حسابات العمال ومفيش
            قسايم اتطلعت.
          </p>
          <Link
            href={`/payroll?year=${prevYear}&month=${prevMonth}`}
            className="btn btn-primary text-[13px]"
          >
            افتح مرتبات {monthLabel(prevYear, prevMonth)}
          </Link>
        </div>
      )}

      {!openingDone && (
        <div className="card p-3 border-negative">
          <p className="text-[14px] font-semibold neg mb-1">
            الأرصدة الافتتاحية لسه ما اتدخلتش
          </p>
          <p className="text-[13px] text-muted mb-2">
            لو في مستحقات لعمال أو سلف عليهم قبل ما تستخدم النظام، لازم تدخلها
            الأول — من غيرها كل الأرصدة هتبدأ من صفر وهتبقى غلط.
          </p>
          <Link href="/setup" className="btn btn-primary text-[13px]">
            إدخال الأرصدة الافتتاحية
          </Link>
        </div>
      )}

      {(customerOpeningMissing || supplierOpeningMissing) && (
        <div className="card p-3 border-negative">
          <p className="text-[14px] font-semibold neg mb-1">
            {customerOpeningMissing && supplierOpeningMissing
              ? "أرصدة العملاء والموردين الافتتاحية لسه ما اتدخلتش"
              : customerOpeningMissing
                ? "أرصدة العملاء الافتتاحية لسه ما اتدخلتش"
                : "أرصدة الموردين الافتتاحية لسه ما اتدخلتش"}
          </p>
          <p className="text-[13px] text-muted mb-2">
            اللي كان عليهم أو علينا قبل النظام مش متسجّل، والأرصدة اللي بتشوفها
            بتحسب الفواتير اللي اتكتبت هنا وبس.
          </p>
          <div className="flex gap-2 flex-wrap">
            {customerOpeningMissing && (
              <Link href="/setup/customers" className="btn btn-primary text-[13px]">
                أرصدة العملاء
              </Link>
            )}
            {supplierOpeningMissing && (
              <Link href="/setup/suppliers" className="btn btn-primary text-[13px]">
                أرصدة الموردين
              </Link>
            )}
          </div>
        </div>
      )}

      {/* المبيعات والمشتريات: الفلوس اللي بره المصنع رايحة وجاية */}
      {hasSalesData && (
        <div className="grid gap-3 sm:grid-cols-2">
          <section className="card p-4">
            <h2 className="text-[13px] font-semibold text-muted mb-1">
              مطلوب من العملاء
            </h2>
            <BigMoney value={dueFromCustomers} />
            <p className="text-[13px] text-muted mt-1.5">
              فلوس بضاعة خرجت من المصنع ولسه ما اتحصلتش.
            </p>
            <Link
              href="/customers"
              className="btn text-[13px] mt-2 inline-block"
            >
              العملاء
            </Link>
          </section>

          <section className="card p-4">
            <h2 className="text-[13px] font-semibold text-muted mb-1">
              مطلوب منك للموردين
            </h2>
            <BigMoney value={dueToSuppliers} />
            <p className="text-[13px] text-muted mt-1.5">
              خامات دخلت المصنع ولسه ما اتدفعش تمنها.
            </p>
            <Link
              href="/suppliers"
              className="btn text-[13px] mt-2 inline-block"
            >
              الموردين
            </Link>
          </section>
        </div>
      )}

      {hasSalesData && (
        <section className="card p-3">
          <h2 className="text-[13px] font-semibold text-muted mb-1">
            مبيعات {monthLabel(now.getFullYear(), now.getMonth() + 1)} لحد
            النهاردة
          </h2>
          <Money value={monthSales} className="!text-[22px] font-semibold" />
          <p className="text-[12px] text-muted mt-1">
            بعد خصم المرتجعات. الفواتير الملغية مش داخلة.
          </p>
        </section>
      )}

      {/* الحوش: الشغل اللي ماشي دلوقتي */}
      {hasFactoryData && (
        <div className="grid gap-3 sm:grid-cols-2">
          <section className="card p-4">
            <h2 className="text-[13px] font-semibold text-muted mb-1">
              أوامر تشغيل مفتوحة
            </h2>
            <p className="text-[28px] font-bold leading-tight">
              {openOrders.length}
            </p>
            <p className="text-[13px] text-muted mt-1.5">
              {openOrders.length === 0
                ? "مفيش شغل مفتوح على الماكينات دلوقتي."
                : "شغل لسه ماخلصش وماتقفلش أمره."}
            </p>
            <Link
              href="/production"
              className="btn text-[13px] mt-2 inline-block"
            >
              أوامر التشغيل
            </Link>
          </section>

          <section className="card p-4">
            <h2 className="text-[13px] font-semibold text-muted mb-1">
              تام {monthLabel(now.getFullYear(), now.getMonth() + 1)}
            </h2>
            <p className="text-[28px] font-bold leading-tight num">
              {monthFinishedKg.toLocaleString("ar-EG")}{" "}
              <span className="text-[15px] font-normal text-muted">كيلو</span>
            </p>
            <p className="text-[13px] text-muted mt-1.5">
              الطالع من المقص لحد النهاردة
              {monthWasteKg > 0 && (
                <> — والهالك {monthWasteKg.toLocaleString("ar-EG")} كيلو</>
              )}
              .
            </p>
            <Link href="/stock" className="btn text-[13px] mt-2 inline-block">
              المخزن
            </Link>
          </section>
        </div>
      )}

      {openOrders.length > 0 && (
        <section className="card overflow-hidden">
          <h2 className="text-[13px] font-semibold text-muted px-3 py-2 border-b border-line">
            الشغل المفتوح دلوقتي
          </h2>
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
          {openOrders.length > 5 && (
            <p className="px-3 py-2 text-[13px] text-muted border-t border-line">
              و{openOrders.length - 5} أمر كمان.
            </p>
          )}
        </section>
      )}

      {negativeStock.length > 0 && (
        <section className="card p-4 grid gap-2">
          <h2 className="text-[13px] font-semibold neg">
            في {negativeStock.length} صنف رصيدهم بالسالب
          </h2>
          <p className="text-[13px]">
            الرصيد السالب مش ممكن يكون حقيقي — يعني في حاجة اتصرفت أو اتباعت
            من غير ما يتسجّل إنها دخلت. اعمل جرد يظبّط الأرقام قبل ما تبني
            عليها تكلفة.
          </p>
          <ul className="text-[13px] text-muted grid gap-0.5">
            {negativeStock.slice(0, 5).map((b) => (
              <li key={`${b.item_id}-${b.is_third_party}`}>
                {b.item_name}: {Number(b.balance_kg ?? 0)} كيلو
              </li>
            ))}
          </ul>
          <Link href="/stock/count" className="btn btn-primary w-fit text-[13px]">
            افتح جرد
          </Link>
        </section>
      )}

      {draftTake && (
        <section className="card p-4 grid gap-2">
          <h2 className="text-[13px] font-semibold text-muted">
            في ورقة جرد مفتوحة
          </h2>
          <p className="text-[13px]">
            جرد بتاريخ {formatDate(draftTake.taken_on)} لسه ماترحّلش. لحد ما
            يترحّل، فروق العدّ مش داخلة المخزن والأرصدة لسه على الدفتر القديم.
          </p>
          <Link
            href={`/stock/count/${draftTake.id}`}
            className="btn btn-primary w-fit text-[13px]"
          >
            كمّل الجرد
          </Link>
        </section>
      )}

      {topCustomers.length > 0 && (
        <section className="card overflow-hidden">
          <h2 className="text-[13px] font-semibold text-muted px-3 py-2 border-b border-line">
            أكبر اللي مطلوب من العملاء
          </h2>
          <table className="tbl">
            <tbody>
              {topCustomers.map((c) => (
                <tr key={c.id}>
                  <td>
                    <Link href={`/customers/${c.id}`} className="hover:underline">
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
        </section>
      )}

      {/* الرقم اللي لازم يتشاف كل يوم */}
      <section className="card p-4">
        <h2 className="text-[13px] font-semibold text-muted mb-1">
          إجمالي المستحق للعمال
        </h2>
        <BigMoney value={held} tone />
        <p className="text-[13px] text-muted mt-1.5">
          دي مستحقات فعلية للعمال — لو طلبوها مرة واحدة لازم تكون موجودة.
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
