import Link from "next/link";
import { requireUser } from "@/lib/supabase/server";
import { orThrow } from "@/lib/db";
import { Money } from "@/components/money";
import { PrintButton } from "@/components/print-button";
import { PrintHeader } from "@/components/print-header";
import { docRef } from "@/lib/doc-ref";
import { toBigInt } from "@/lib/money";
import { loadSettings } from "@/lib/settings";
import { monthLabel, formatDate, todayISO } from "@/lib/dates";

export const dynamic = "force-dynamic";

export default async function MonthlyReportPage(props: {
  searchParams: Promise<{ year?: string; month?: string }>;
}) {
  const sp = await props.searchParams;
  const now = new Date();
  const year = Number(sp.year) || now.getFullYear();
  const month = Number(sp.month) || now.getMonth() + 1;

  const { supabase } = await requireUser();
  const settings = await loadSettings(supabase);

  const run = orThrow(
    await supabase
      .from("payroll_runs")
      .select("id, status, finalized_at, finalized_by")
      .eq("month", month)
      .eq("year", year)
      .maybeSingle(),
    "بيانات الشهر",
  );

  // ملخص شهري فاضي بسبب عطل بيتطبع ويتحفظ كأنه «الشهر ده مفيش فيه صرف»
  const slips = run
    ? orThrow(
        await supabase
          .from("payslips")
          .select(
            "id, gross_earned, overtime_amount, absence_deduction, net_earned, balance_before, balance_after, days_present, days_absent_excused, days_absent_unexcused, employees(name)",
          )
          .eq("payroll_run_id", run.id),
        "قسايم الشهر",
      )
    : null;

  const rows = (slips ?? []).sort((a, b) =>
    (a.employees?.name ?? "").localeCompare(b.employees?.name ?? "", "ar"),
  );

  const totals = rows.reduce(
    (t, r) => ({
      gross: t.gross + toBigInt(r.gross_earned),
      overtime: t.overtime + toBigInt(r.overtime_amount),
      absence: t.absence + toBigInt(r.absence_deduction),
      net: t.net + toBigInt(r.net_earned),
      held:
        t.held +
        (toBigInt(r.balance_after) > 0n ? toBigInt(r.balance_after) : 0n),
      owed:
        t.owed +
        (toBigInt(r.balance_after) < 0n ? -toBigInt(r.balance_after) : 0n),
    }),
    { gross: 0n, overtime: 0n, absence: 0n, net: 0n, held: 0n, owed: 0n },
  );

  return (
    <div className="grid gap-4">
      <div className="no-print flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <Link href="/reports" className="btn text-[14px]">
            رجوع
          </Link>
          <h1 className="text-lg font-bold">
            الملخص الشهري — {monthLabel(year, month)}
          </h1>
        </div>
        {rows.length > 0 && (
          <div className="flex gap-2">
            <a
              href={`/reports/monthly/export?year=${year}&month=${month}`}
              className="btn text-[14px]"
              download
            >
              نزّل Excel
            </a>
            <PrintButton label="طباعة / حفظ PDF" />
          </div>
        )}
      </div>

      {!run || run.status !== "finalized" ? (
        <div className="card p-4 text-[14px]">
          <p className="mb-2">الشهر ده لسه مش مقفول.</p>
          <Link
            href={`/payroll?year=${year}&month=${month}`}
            className="btn btn-primary text-[14px]"
          >
            روح لشاشة المرتبات
          </Link>
        </div>
      ) : (
        <article className="card p-5">
          <PrintHeader
            settings={settings}
            docRef={docRef("monthly", year, month)}
            title={`ملخص مرتبات ${monthLabel(year, month)}`}
            meta={
              <p className="text-muted">
                تاريخ الطباعة:{" "}
                <span className="num">{formatDate(todayISO())}</span>
              </p>
            }
          />

          <div className="grid gap-3 sm:grid-cols-3 mb-4">
            <div>
              <p className="text-[13px] text-muted">إجمالي صافي المرتبات</p>
              <Money value={totals.net} className="!text-[22px] font-bold" />
            </div>
            <div>
              <p className="text-[13px] text-muted">فلوس محتجزة بعد الإقفال</p>
              <Money
                value={totals.held}
                className="!text-[22px] font-bold pos"
              />
            </div>
            <div>
              <p className="text-[13px] text-muted">سلف قايمة بعد الإقفال</p>
              <Money
                value={totals.owed}
                className="!text-[22px] font-bold neg"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="tbl">
              <thead>
                <tr>
                  <th>الموظف</th>
                  <th>أيام الحضور</th>
                  <th>غياب</th>
                  <th>الإجمالي</th>
                  <th>إضافي</th>
                  <th>خصم غياب</th>
                  <th>الصافي</th>
                  <th>الرصيد بعد</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="font-medium">{r.employees?.name}</td>
                    <td className="num">{Number(r.days_present).toFixed(2)}</td>
                    <td className="num text-[13px]">
                      {r.days_absent_excused}ذ / {r.days_absent_unexcused}غ
                    </td>
                    <td className="money">
                      <Money value={toBigInt(r.gross_earned)} />
                    </td>
                    <td className="money">
                      <Money value={toBigInt(r.overtime_amount)} />
                    </td>
                    <td className="money">
                      <Money value={toBigInt(r.absence_deduction)} />
                    </td>
                    <td className="money font-semibold">
                      <Money value={toBigInt(r.net_earned)} />
                    </td>
                    <td className="money">
                      <Money value={toBigInt(r.balance_after)} signed tone />
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="font-bold bg-surface">
                  <td colSpan={3}>الإجمالي</td>
                  <td className="money">
                    <Money value={totals.gross} />
                  </td>
                  <td className="money">
                    <Money value={totals.overtime} />
                  </td>
                  <td className="money">
                    <Money value={totals.absence} />
                  </td>
                  <td className="money">
                    <Money value={totals.net} />
                  </td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </article>
      )}
    </div>
  );
}
