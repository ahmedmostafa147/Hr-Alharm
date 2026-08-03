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
import { formatKg } from "@/lib/sales";
import { formatDate, todayISO } from "@/lib/dates";
import { VoidInvoiceButton } from "./void-button";

export const dynamic = "force-dynamic";

export default async function InvoicePage(props: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ stock?: string }>;
}) {
  const { id } = await props.params;
  const { stock } = await props.searchParams;
  const { supabase, isEditor } = await requireUser();
  const settings = await loadSettings(supabase);

  const invoice = orThrow(
    await supabase
      .from("invoices")
      .select(
        "id, kind, number, invoice_date, vat_rate, notes, subtotal, vat_amount, total, created_by, is_voided, voided_reason, customers(name, phone, address, is_vat, tax_number)",
      )
      .eq("id", id)
      .maybeSingle(),
    "الفاتورة",
  );

  if (!invoice) notFound();

  const lines =
    orThrow(
      await supabase
        .from("invoice_items")
        .select(
          "id, description, size, quantity_kg, unit_price, line_total, product_items(name)",
        )
        .eq("invoice_id", id)
        .order("sort_order"),
      "بنود الفاتورة",
    ) ?? [];

  const isReturn = invoice.kind === "return";
  const title = isReturn ? "مرتجع مبيعات" : "فاتورة مبيعات";
  const customer = invoice.customers;

  return (
    <div className="grid gap-3">
      <div className="no-print flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <BtnLink href="/invoices" className="text-[14px]">
            رجوع
          </BtnLink>
          <h1 className="text-lg font-bold">
            {title} رقم <span className="num">{invoice.number}</span>
          </h1>
          {invoice.is_voided && (
            <span className="text-[12px] neg border border-negative/50 rounded px-1.5 py-0.5">
              ملغية
            </span>
          )}
        </div>
        <div className="flex gap-2">
          {isEditor && !invoice.is_voided && <VoidInvoiceButton id={id} />}
          <PrintButton label="طباعة / حفظ PDF" />
        </div>
      </div>

      {stock === "failed" && !invoice.is_voided && (
        <p className="no-print card p-3 text-[13px] border-gold">
          الفاتورة اتسجلت واتقيدت في حساب العميل تمام، بس البضاعة ما اتخصمتش
          من المخزن. ظبّط الرصيد من الجرد عشان الورق يفضل مطابق للفعلي.
        </p>
      )}

      {invoice.is_voided && (
        <p className="no-print card p-3 text-[13px] neg">
          الفاتورة دي ملغية
          {invoice.voided_reason ? `: ${invoice.voided_reason}` : ""} — واتشالت
          من حساب العميل.
        </p>
      )}

      {/* ده اللي بيتطبع */}
      <article className="card p-5">
        <PrintHeader
          settings={settings}
          title={`${title} رقم ${invoice.number}`}
          docRef={docRef("payslip", invoice.id)}
          meta={
            <>
              <p>
                التاريخ:{" "}
                <span className="num">{formatDate(invoice.invoice_date)}</span>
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
            <dd className="font-semibold">{customer?.name}</dd>
          </div>
          {customer?.phone && (
            <div className="flex gap-2">
              <dt className="text-muted">التليفون:</dt>
              <dd className="num !text-start">{customer.phone}</dd>
            </div>
          )}
          {customer?.address && (
            <div className="flex gap-2">
              <dt className="text-muted">العنوان:</dt>
              <dd>{customer.address}</dd>
            </div>
          )}
          {customer?.is_vat && customer.tax_number && (
            <div className="flex gap-2">
              <dt className="text-muted">التسجيل الضريبي:</dt>
              <dd className="num !text-start">{customer.tax_number}</dd>
            </div>
          )}
        </dl>

        <table className="tbl">
          <thead>
            <tr>
              <th className="w-8">م</th>
              <th>الصنف</th>
              <th>البيان</th>
              <th className="w-20">المقاس</th>
              <th className="w-20">كيلو</th>
              <th className="w-28">سعر الكيلو</th>
              <th className="w-28">الإجمالي</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l, i) => (
              <tr key={l.id}>
                <td className="num !text-start text-muted">{i + 1}</td>
                <td className="font-medium">{l.product_items?.name}</td>
                <td>{l.description ?? "—"}</td>
                <td className="text-muted">{l.size ?? "—"}</td>
                <td className="num">
                  {formatKg(BigInt(Math.round(Number(l.quantity_kg) * 1000)))}
                </td>
                <td className="money text-muted">
                  <Money value={toBigInt(l.unit_price)} />
                </td>
                <td className="money">
                  <Money value={toBigInt(l.line_total)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-4 flex justify-end avoid-break">
          <div className="grid gap-1 min-w-64 text-[15px]">
            <div className="flex justify-between gap-6">
              <span className="text-muted">الإجمالي قبل الضريبة</span>
              <Money
                value={toBigInt(invoice.subtotal)}
                className="font-medium"
              />
            </div>
            {toBigInt(invoice.vat_amount) > 0n && (
              <div className="flex justify-between gap-6">
                <span className="text-muted">
                  ضريبة القيمة المضافة {Number(invoice.vat_rate)}%
                </span>
                <Money
                  value={toBigInt(invoice.vat_amount)}
                  className="font-medium"
                />
              </div>
            )}
            <div className="flex justify-between gap-6 border-t-2 border-ink pt-2 mt-1">
              <span className="font-semibold">
                {isReturn ? "إجمالي المرتجع" : "الإجمالي المستحق"}
              </span>
              <Money
                value={toBigInt(invoice.total)}
                className="!text-[22px] font-bold"
              />
            </div>
          </div>
        </div>

        {invoice.notes && (
          <p className="text-[13px] text-muted mt-4">{invoice.notes}</p>
        )}

        <SignatureBlock
          signer="العميل"
          note={
            isReturn
              ? "استلمت المرتجع ده ووافقت على الأرقام اللي فيه."
              : "استلمت البضاعة دي ووافقت على الأرقام اللي في الفاتورة."
          }
        />
      </article>

      <p className="no-print text-[13px] text-muted">
        الفاتورة اتقيدت في حساب العميل يوم{" "}
        <span className="num">{formatDate(invoice.invoice_date)}</span>. لو
        غلطانة، الغيها بسبب — مش بتتمسح، وبتفضل ظاهرة مشطوبة في كشف الحساب.
      </p>
    </div>
  );
}
