import { BtnLink } from "@/components/btn-link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { Money } from "@/components/money";
import { LedgerTable, type LedgerRow } from "@/components/ledger-table";
import { PrintButton } from "@/components/print-button";
import { PrintHeader } from "@/components/print-header";
import { SignatureBlock } from "@/components/signature-block";
import { toBigInt } from "@/lib/money";
import { parseCapOverride } from "@/lib/ledger";
import { loadSettings } from "@/lib/settings";
import { formatDate, todayISO } from "@/lib/dates";
import { docRef } from "@/lib/doc-ref";

export const dynamic = "force-dynamic";

export default async function StatementPage(props: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const { id } = await props.params;
  const { from, to } = await props.searchParams;

  const { supabase } = await requireUser();
  const settings = await loadSettings(supabase);

  const toDate = /^\d{4}-\d{2}-\d{2}$/.test(to ?? "") ? to! : todayISO();
  const fromDate = /^\d{4}-\d{2}-\d{2}$/.test(from ?? "") ? from! : null;

  const [{ data: employee }, { data: allEntries }] = await Promise.all([
    supabase
      .from("employees")
      .select(
        "id, name, job_title, national_id, phone, start_date, end_date, is_active",
      )
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("ledger_entries")
      .select(
        "id, entry_type, amount, entry_date, description, recorded_by, recorded_at, is_voided, voided_reason, cap_override",
      )
      .eq("employee_id", id)
      .lte("entry_date", toDate)
      .order("entry_date")
      .order("recorded_at"),
  ]);

  if (!employee) notFound();

  const entries = (allEntries ?? []).map((e) => ({
    ...e,
    amount: toBigInt(e.amount),
    cap_override: parseCapOverride(e.cap_override),
  }));

  // الحركات قبل بداية الفترة بتتجمّع في «رصيد ما قبل الفترة» عشان
  // الرصيد الجاري يفضل صح حتى لو الكشف بيبدأ من نص السجل
  const before = fromDate ? entries.filter((e) => e.entry_date < fromDate) : [];
  const rows: LedgerRow[] = fromDate
    ? entries.filter((e) => e.entry_date >= fromDate)
    : entries;

  const openingBalance = before.reduce(
    (s, e) => (e.is_voided ? s : s + e.amount),
    0n,
  );
  const closingBalance = rows.reduce(
    (s, e) => (e.is_voided ? s : s + e.amount),
    openingBalance,
  );

  return (
    <div className="grid gap-4">
      <div className="no-print flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <BtnLink href={`/employees/${id}`} className="text-[14px]">
            رجوع
          </BtnLink>
          <h1 className="text-lg font-bold">كشف حساب</h1>
        </div>
        <PrintButton label="طباعة / حفظ PDF" />
      </div>

      <form className="no-print card p-3 flex items-end gap-2 flex-wrap">
        <div>
          <label className="label" htmlFor="from">
            من تاريخ
          </label>
          <input
            id="from"
            name="from"
            type="date"
            defaultValue={fromDate ?? ""}
            className="field !w-auto"
            dir="ltr"
          />
        </div>
        <div>
          <label className="label" htmlFor="to">
            لحد تاريخ
          </label>
          <input
            id="to"
            name="to"
            type="date"
            defaultValue={toDate}
            className="field !w-auto"
            dir="ltr"
          />
        </div>
        <button className="btn text-[14px]" type="submit">
          عرض
        </button>
        <BtnLink href={`/employees/${id}/statement`} className="text-[14px]">
          من البداية
        </BtnLink>
      </form>

      {/* ده اللي بيتطبع */}
      <article className="card p-5">
        <PrintHeader
          settings={settings}
          title="كشف حساب عامل"
          docRef={docRef("statement", id, fromDate ?? "start", toDate)}
          meta={
            <>
              <p>
                الفترة:{" "}
                <span className="num">
                  {fromDate ? formatDate(fromDate) : "من البداية"} —{" "}
                  {formatDate(toDate)}
                </span>
              </p>
              <p className="text-muted">
                تاريخ الطباعة:{" "}
                <span className="num">{formatDate(todayISO())}</span>
              </p>
            </>
          }
        />

        <dl className="grid gap-x-8 gap-y-1 sm:grid-cols-2 text-[14px] mb-4">
          <div className="flex gap-2">
            <dt className="text-muted">الاسم:</dt>
            <dd className="font-semibold">{employee.name}</dd>
          </div>
          <div className="flex gap-2">
            <dt className="text-muted">الوظيفة:</dt>
            <dd>{employee.job_title ?? "—"}</dd>
          </div>
          <div className="flex gap-2">
            <dt className="text-muted">الرقم القومي:</dt>
            <dd className="num !text-start">{employee.national_id ?? "—"}</dd>
          </div>
          <div className="flex gap-2">
            <dt className="text-muted">تاريخ البداية:</dt>
            <dd className="num !text-start">
              {formatDate(employee.start_date)}
            </dd>
          </div>
        </dl>

        {openingBalance !== 0n && (
          <p className="text-[14px] mb-2">
            رصيد ما قبل الفترة:{" "}
            <Money
              value={openingBalance}
              signed
              tone
              className="font-semibold"
            />
          </p>
        )}

        <LedgerTable rows={rows} openingBalance={openingBalance} />

        <div className="mt-4 pt-3 border-t-2 border-ink flex items-center justify-between gap-4 flex-wrap avoid-break">
          <span className="text-[15px] font-semibold">الرصيد النهائي</span>
          <div className="text-start">
            <Money
              value={closingBalance}
              signed
              tone
              className="!text-[24px] font-bold"
            />
            <p className="text-[13px] text-muted">
              {closingBalance > 0n
                ? "مرتب مستحق للعامل بالمبلغ ده"
                : closingBalance < 0n
                  ? "سلفة على العامل بالمبلغ ده"
                  : "الحساب متساوي"}
            </p>
          </div>
        </div>

        <SignatureBlock />
      </article>

      <p className="no-print text-[13px] text-muted">
        الحركات الملغية بتفضل ظاهرة مشطوبة بسببها ومش داخلة في الرصيد — إخفاؤها
        بيخلي الكشف مش قابل للتصديق قدام العامل.
      </p>
    </div>
  );
}
