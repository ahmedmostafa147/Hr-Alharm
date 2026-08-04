import { BtnLink } from "@/components/btn-link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { orThrow } from "@/lib/db";
import { loadSettings } from "@/lib/settings";
import { Money } from "@/components/money";
import { toBigInt } from "@/lib/money";
import { PrintButton } from "@/components/print-button";
import { PrintHeader } from "@/components/print-header";
import { SignatureBlock } from "@/components/signature-block";
import { docRef } from "@/lib/doc-ref";
import { ENTRY_LABEL, balanceLabel } from "@/lib/sales";
import { formatDate, todayISO } from "@/lib/dates";

export const dynamic = "force-dynamic";

export default async function CustomerStatementPage(props: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const { id } = await props.params;
  const { from, to } = await props.searchParams;

  const { supabase } = await requireUser();
  const settings = await loadSettings(supabase);

  const toDate = /^\d{4}-\d{2}-\d{2}$/.test(to ?? "") ? to! : todayISO();
  const fromDate = /^\d{4}-\d{2}-\d{2}$/.test(from ?? "") ? from! : null;

  const customer = orThrow(
    await supabase
      .from("customers")
      .select("id, name, phone, address, is_vat, tax_number")
      .eq("id", id)
      .maybeSingle(),
    "العميل",
  );

  if (!customer) notFound();

  const all =
    orThrow(
      await supabase
        .from("customer_ledger")
        .select(
          "id, entry_type, amount, entry_date, description, recorded_by, is_voided, voided_reason",
        )
        .eq("customer_id", id)
        .lte("entry_date", toDate)
        .order("entry_date")
        .order("recorded_at"),
      "حركات العميل",
    ) ?? [];

  // الحركات قبل بداية الفترة بتتجمّع في «رصيد ما قبل الفترة» عشان
  // الرصيد الجاري يفضل صح حتى لو الكشف بيبدأ من نص السجل
  const before = fromDate ? all.filter((e) => e.entry_date < fromDate) : [];
  const rows = fromDate ? all.filter((e) => e.entry_date >= fromDate) : all;

  const opening = before.reduce(
    (s, e) => (e.is_voided ? s : s + toBigInt(e.amount)),
    0n,
  );

  // الرصيد الجاري بيتحسب سطر بسطر عشان يبان قدام العميل
  // reduce بدل متغيّر بيتغيّر جوه map — نفس سبب ledger-table
  const withRunning = rows.reduce<
    ((typeof rows)[number] & { running: bigint })[]
  >((acc, e) => {
    const prev = acc.length > 0 ? acc[acc.length - 1].running : opening;
    acc.push({ ...e, running: e.is_voided ? prev : prev + toBigInt(e.amount) });
    return acc;
  }, []);

  const closing =
    withRunning.length > 0
      ? withRunning[withRunning.length - 1].running
      : opening;

  return (
    <div className="grid gap-4">
      <div className="no-print flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <BtnLink href={`/customers/${id}`} className="text-[14px]">
            رجوع
          </BtnLink>
          <h1 className="text-lg font-bold">كشف حساب</h1>
        </div>
        <div className="flex gap-2">
          <a
            href={`/customers/${id}/statement/export?from=${fromDate ?? ""}&to=${toDate}`}
            className="btn text-[14px]"
            download
          >
            نزّل Excel
          </a>
          <PrintButton label="طباعة / حفظ PDF" />
        </div>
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
        <BtnLink href={`/customers/${id}/statement`} className="text-[14px]">
          من البداية
        </BtnLink>
      </form>

      {/* ده اللي بيتطبع */}
      <article className="card p-5">
        <PrintHeader
          settings={settings}
          title="كشف حساب عميل"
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
            <dt className="text-muted">العميل:</dt>
            <dd className="font-semibold">{customer.name}</dd>
          </div>
          {customer.phone && (
            <div className="flex gap-2">
              <dt className="text-muted">التليفون:</dt>
              <dd className="num !text-start">{customer.phone}</dd>
            </div>
          )}
          {customer.address && (
            <div className="flex gap-2">
              <dt className="text-muted">العنوان:</dt>
              <dd>{customer.address}</dd>
            </div>
          )}
          {customer.is_vat && customer.tax_number && (
            <div className="flex gap-2">
              <dt className="text-muted">التسجيل الضريبي:</dt>
              <dd className="num !text-start">{customer.tax_number}</dd>
            </div>
          )}
        </dl>

        {opening !== 0n && (
          <p className="text-[14px] mb-2">
            رصيد ما قبل الفترة:{" "}
            <Money value={opening} className="font-semibold" />{" "}
            <span className="text-muted">{balanceLabel(opening)}</span>
          </p>
        )}

        {withRunning.length === 0 ? (
          <p className="text-center text-muted text-[14px] py-6">
            مفيش حركات في الفترة دي.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead>
                <tr>
                  <th className="w-28">التاريخ</th>
                  <th className="w-24">النوع</th>
                  <th>البيان</th>
                  <th className="w-28">عليه</th>
                  <th className="w-28">له</th>
                  <th className="w-32">الرصيد</th>
                </tr>
              </thead>
              <tbody>
                {withRunning.map((e) => {
                  const amount = toBigInt(e.amount);
                  return (
                    <tr key={e.id} className={e.is_voided ? "voided" : ""}>
                      <td className="num !text-start">
                        {formatDate(e.entry_date)}
                      </td>
                      <td className="text-[14px]">
                        {ENTRY_LABEL[e.entry_type] ?? e.entry_type}
                      </td>
                      <td className="text-[14px]">
                        {e.description ?? "—"}
                        {e.is_voided && e.voided_reason && (
                          <span className="text-[12px] block">
                            ملغية: {e.voided_reason}
                          </span>
                        )}
                      </td>
                      <td className="money">
                        {!e.is_voided && amount > 0n ? (
                          <Money value={amount} />
                        ) : (
                          ""
                        )}
                      </td>
                      <td className="money">
                        {!e.is_voided && amount < 0n ? (
                          <Money value={-amount} />
                        ) : (
                          ""
                        )}
                      </td>
                      <td className="money">
                        {e.is_voided ? "" : <Money value={e.running} />}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="mt-4 pt-3 border-t-2 border-ink flex items-center justify-between gap-4 flex-wrap avoid-break">
          <span className="text-[15px] font-semibold">الرصيد النهائي</span>
          <div className="text-start">
            <Money
              value={closing < 0n ? -closing : closing}
              className="!text-[24px] font-bold"
            />
            <p className="text-[13px] text-muted">
              {closing > 0n
                ? "مطلوب من العميل"
                : closing < 0n
                  ? "العميل دافع زيادة"
                  : "الحساب متساوي"}
            </p>
          </div>
        </div>

        <SignatureBlock
          signer="العميل"
          note="اطلعت على كشف الحساب ده ووافقت على الأرقام اللي فيه."
        />
      </article>

      <p className="no-print text-[13px] text-muted">
        الحركات الملغية بتفضل ظاهرة مشطوبة بسببها ومش داخلة في الرصيد — إخفاؤها
        بيخلي الكشف مش قابل للتصديق قدام العميل.
      </p>
    </div>
  );
}
