import Link from "next/link";
import { BtnLink } from "@/components/btn-link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { orThrow } from "@/lib/db";
import { Money } from "@/components/money";
import { toBigInt } from "@/lib/money";
import { ViewerNote } from "@/components/viewer-note";
import { CustomerForm } from "../customer-form";
import { PaymentForm } from "./payment-form";
import { ENTRY_LABEL, balanceLabel, debtAgeDays } from "@/lib/sales";
import { formatDate, todayISO } from "@/lib/dates";

export const dynamic = "force-dynamic";

export default async function CustomerPage(props: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await props.params;
  const { supabase, isEditor } = await requireUser();

  // كل استعلام لوحده: Promise.all مع orThrow بتضيّع الأنواع
  const customer = orThrow(
    await supabase
      .from("customers")
      .select("id, name, phone, address, is_vat, tax_number, notes, is_active")
      .eq("id", id)
      .maybeSingle(),
    "العميل",
  );

  const entries =
    orThrow(
      await supabase
        .from("customer_ledger")
        .select(
          "id, entry_type, amount, entry_date, description, recorded_by, is_voided, voided_reason, invoice_id",
        )
        .eq("customer_id", id)
        .order("entry_date", { ascending: false })
        .order("recorded_at", { ascending: false })
        .limit(30),
      "حركات العميل",
    ) ?? [];

  const invoices =
    orThrow(
      await supabase
        .from("invoices")
        .select("id, kind, number, invoice_date, total, is_voided")
        .eq("customer_id", id)
        .order("invoice_date", { ascending: false })
        .limit(10),
      "فواتير العميل",
    ) ?? [];

  const bal = orThrow(
    await supabase
      .from("customer_balances")
      .select("balance, oldest_invoice_date")
      .eq("id", id)
      .maybeSingle(),
    "رصيد العميل",
  );

  if (!customer) notFound();

  const balance = toBigInt(bal?.balance ?? 0);
  const age = debtAgeDays(bal?.oldest_invoice_date ?? null);

  return (
    <div className="grid gap-3">
      <div className="flex items-center gap-2 flex-wrap">
        <BtnLink href="/customers" className="text-[14px]">
          رجوع
        </BtnLink>
        <h1 className="text-lg font-bold">{customer.name}</h1>
        {customer.is_vat && (
          <span className="text-[12px] text-gold border border-gold/50 rounded px-1.5 py-0.5">
            بضريبة
          </span>
        )}
        <div className="ms-auto flex gap-2">
          <BtnLink href={`/customers/${id}/statement`} className="text-[14px]">
            كشف الحساب
          </BtnLink>
          {isEditor && (
            <BtnLink variant="primary" href={`/invoices/new?customer=${id}`} className="text-[14px]">
              فاتورة جديدة
            </BtnLink>
          )}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <section className="card p-4">
          <h2 className="text-[13px] font-semibold text-muted mb-1">الرصيد</h2>
          <div className="flex items-baseline gap-2">
            <Money
              value={balance < 0n ? -balance : balance}
              className="num-lg"
            />
            <span className="text-[14px] text-muted">
              {balanceLabel(balance)}
            </span>
          </div>
          <p className="text-[13px] text-muted mt-1">
            {balance > 0n
              ? age !== null
                ? `أقدم فاتورة من ${age} يوم`
                : "مطلوب من العميل"
              : balance < 0n
                ? "العميل دافع زيادة"
                : "الحساب متساوي"}
          </p>
        </section>

        <section className="card p-4">
          <h2 className="text-[13px] font-semibold text-muted mb-2">تحصيل</h2>
          {isEditor ? (
            <PaymentForm customerId={id} today={todayISO()} />
          ) : (
            <ViewerNote what="تسجيل تحصيل" />
          )}
        </section>
      </div>

      <section className="card overflow-hidden">
        <div className="flex items-center justify-between px-3 py-2 border-b border-line">
          <h2 className="text-[13px] font-semibold text-muted">آخر الفواتير</h2>
          <Link
            href={`/invoices?customer=${id}`}
            className="text-[13px] underline"
          >
            كلها
          </Link>
        </div>
        {invoices.length === 0 ? (
          <p className="p-4 text-center text-muted text-[14px]">
            مفيش فواتير لسه.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead>
                <tr>
                  <th className="w-24">النوع</th>
                  <th className="w-20">رقم</th>
                  <th className="w-28">التاريخ</th>
                  <th>الإجمالي</th>
                </tr>
              </thead>
              <tbody>
                {invoices.map((v) => (
                  <tr key={v.id} className={v.is_voided ? "voided" : ""}>
                    <td className="text-[14px]">
                      {v.kind === "return" ? "مرتجع" : "فاتورة"}
                    </td>
                    <td className="num !text-start">
                      <Link href={`/invoices/${v.id}`} className="underline">
                        {v.number}
                      </Link>
                    </td>
                    <td className="num !text-start">
                      {formatDate(v.invoice_date)}
                    </td>
                    <td className="money">
                      <Money value={toBigInt(v.total)} />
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
          آخر الحركات
        </h2>
        {entries.length === 0 ? (
          <p className="p-4 text-center text-muted text-[14px]">
            مفيش حركات لسه.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead>
                <tr>
                  <th className="w-28">التاريخ</th>
                  <th className="w-24">النوع</th>
                  <th>البيان</th>
                  <th className="w-32">المبلغ</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((e) => (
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
                        <span className="text-[12px] text-muted block">
                          ملغية: {e.voided_reason}
                        </span>
                      )}
                    </td>
                    <td className="money">
                      <Money value={toBigInt(e.amount)} signed />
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
          بيانات العميل
        </h2>
        <div className="p-4 max-w-xl">
          {isEditor ? (
            <CustomerForm mode="edit" customer={customer} />
          ) : (
            <ViewerNote what="تعديل بيانات العميل" />
          )}
        </div>
      </section>
    </div>
  );
}
