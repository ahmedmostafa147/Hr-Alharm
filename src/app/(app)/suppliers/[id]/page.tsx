import Link from "next/link";
import { BtnLink } from "@/components/btn-link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { orThrow } from "@/lib/db";
import { Money } from "@/components/money";
import { toBigInt } from "@/lib/money";
import { ViewerNote } from "@/components/viewer-note";
import { SupplierForm } from "../supplier-form";
import { PaymentForm } from "./payment-form";
import {
  SUPPLIER_ENTRY_LABEL,
  supplierBalanceLabel,
  debtAgeDays,
} from "@/lib/sales";
import { formatDate, todayISO } from "@/lib/dates";

export const dynamic = "force-dynamic";

export default async function SupplierPage(props: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await props.params;
  const { supabase, isEditor } = await requireUser();

  // كل استعلام لوحده: Promise.all مع orThrow بتضيّع الأنواع
  const supplier = orThrow(
    await supabase
      .from("suppliers")
      .select("id, name, phone, address, is_vat, tax_number, notes, is_active")
      .eq("id", id)
      .maybeSingle(),
    "المورد",
  );

  const entries =
    orThrow(
      await supabase
        .from("supplier_ledger")
        .select(
          "id, entry_type, amount, entry_date, description, recorded_by, is_voided, voided_reason, purchase_id",
        )
        .eq("supplier_id", id)
        .order("entry_date", { ascending: false })
        .order("recorded_at", { ascending: false })
        .limit(30),
      "حركات المورد",
    ) ?? [];

  const invoices =
    orThrow(
      await supabase
        .from("purchase_invoices")
        .select("id, kind, number, invoice_date, total, is_voided")
        .eq("supplier_id", id)
        .order("invoice_date", { ascending: false })
        .limit(10),
      "فواتير المورد",
    ) ?? [];

  const bal = orThrow(
    await supabase
      .from("supplier_balances")
      .select("balance, oldest_purchase_date")
      .eq("id", id)
      .maybeSingle(),
    "رصيد المورد",
  );

  if (!supplier) notFound();

  const balance = toBigInt(bal?.balance ?? 0);
  const age = debtAgeDays(bal?.oldest_purchase_date ?? null);

  return (
    <div className="grid gap-3">
      <div className="flex items-center gap-2 flex-wrap">
        <BtnLink href="/suppliers" className="text-[14px]">
          رجوع
        </BtnLink>
        <h1 className="text-lg font-bold">{supplier.name}</h1>
        {supplier.is_vat && (
          <span className="text-[12px] text-gold border border-gold/50 rounded px-1.5 py-0.5">
            بضريبة
          </span>
        )}
        <div className="ms-auto flex gap-2">
          <BtnLink href={`/suppliers/${id}/statement`} className="text-[14px]">
            كشف الحساب
          </BtnLink>
          {isEditor && (
            <BtnLink variant="primary" href={`/purchases/new?supplier=${id}`} className="text-[14px]">
              فاتورة شراء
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
              {supplierBalanceLabel(balance)}
            </span>
          </div>
          <p className="text-[13px] text-muted mt-1">
            {balance > 0n
              ? age !== null
                ? `أقدم فاتورة من ${age} يوم`
                : "علينا للمورد"
              : balance < 0n
                ? "دفعنا له زيادة"
                : "الحساب متساوي"}
          </p>
        </section>

        <section className="card p-4">
          <h2 className="text-[13px] font-semibold text-muted mb-2">دفعة للمورد</h2>
          {isEditor ? (
            <PaymentForm supplierId={id} today={todayISO()} />
          ) : (
            <ViewerNote what="تسجيل دفعة" />
          )}
        </section>
      </div>

      <section className="card overflow-hidden">
        <div className="flex items-center justify-between px-3 py-2 border-b border-line">
          <h2 className="text-[13px] font-semibold text-muted">آخر الفواتير</h2>
          <Link
            href={`/purchases?supplier=${id}`}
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
                      <Link href={`/purchases/${v.id}`} className="underline">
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
                      {SUPPLIER_ENTRY_LABEL[e.entry_type] ?? e.entry_type}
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
          بيانات المورد
        </h2>
        <div className="p-4 max-w-xl">
          {isEditor ? (
            <SupplierForm mode="edit" supplier={supplier} />
          ) : (
            <ViewerNote what="تعديل بيانات المورد" />
          )}
        </div>
      </section>
    </div>
  );
}
