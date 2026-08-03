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
import { VoidPurchaseButton } from "./void-button";

export const dynamic = "force-dynamic";

export default async function PurchasePage(props: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ stock_error?: string }>;
}) {
  const { id } = await props.params;
  const { stock_error: stockError } = await props.searchParams;
  const { supabase, isEditor } = await requireUser();
  const settings = await loadSettings(supabase);

  const purchase = orThrow(
    await supabase
      .from("purchase_invoices")
      .select(
        "id, kind, number, supplier_ref, invoice_date, vat_rate, notes, subtotal, vat_amount, total, created_by, is_voided, voided_reason, suppliers(name, phone, address, is_vat, tax_number)",
      )
      .eq("id", id)
      .maybeSingle(),
    "فاتورة الشراء",
  );

  if (!purchase) notFound();

  const lines =
    orThrow(
      await supabase
        .from("purchase_items")
        .select(
          "id, description, quantity_kg, unit_price, line_total, material_items(name)",
        )
        .eq("purchase_id", id)
        .order("sort_order"),
      "بنود الفاتورة",
    ) ?? [];

  const isReturn = purchase.kind === "return";
  const title = isReturn ? "مرتجع مشتريات" : "فاتورة شراء";
  const supplier = purchase.suppliers;

  return (
    <div className="grid gap-3">
      {stockError && (
        <p className="card p-3 text-[13px] neg no-print">
          الفاتورة اتسجلت واتقيدت على المورد، بس الخامة ما دخلتش المخزن
          ({stockError}). ظبّط الرصيد من الجرد.
        </p>
      )}
      <div className="no-print flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <BtnLink href="/purchases" className="text-[14px]">
            رجوع
          </BtnLink>
          <h1 className="text-lg font-bold">
            {title} رقم <span className="num">{purchase.number}</span>
          </h1>
          {purchase.is_voided && (
            <span className="text-[12px] neg border border-negative/50 rounded px-1.5 py-0.5">
              ملغية
            </span>
          )}
        </div>
        <div className="flex gap-2">
          {isEditor && !purchase.is_voided && <VoidPurchaseButton id={id} />}
          <PrintButton label="طباعة / حفظ PDF" />
        </div>
      </div>

      {purchase.is_voided && (
        <p className="no-print card p-3 text-[13px] neg">
          الفاتورة دي ملغية
          {purchase.voided_reason ? `: ${purchase.voided_reason}` : ""} — واتشالت
          من حساب المورد.
        </p>
      )}

      {/* ده اللي بيتطبع */}
      <article className="card p-5">
        <PrintHeader
          settings={settings}
          title={`${title} رقم ${purchase.number}`}
          docRef={docRef("payslip", purchase.id)}
          meta={
            <>
              <p>
                التاريخ:{" "}
                <span className="num">{formatDate(purchase.invoice_date)}</span>
              </p>
              {purchase.supplier_ref && (
                <p>
                  رقم فاتورة المورد:{" "}
                  <span className="num">{purchase.supplier_ref}</span>
                </p>
              )}
              <p className="text-muted">
                تاريخ الطباعة:{" "}
                <span className="num">{formatDate(todayISO())}</span>
              </p>
            </>
          }
        />

        <dl className="grid gap-x-8 gap-y-1 sm:grid-cols-2 text-[14px] mb-4">
          <div className="flex gap-2">
            <dt className="text-muted">المورد:</dt>
            <dd className="font-semibold">{supplier?.name}</dd>
          </div>
          {supplier?.phone && (
            <div className="flex gap-2">
              <dt className="text-muted">التليفون:</dt>
              <dd className="num !text-start">{supplier.phone}</dd>
            </div>
          )}
          {supplier?.address && (
            <div className="flex gap-2">
              <dt className="text-muted">العنوان:</dt>
              <dd>{supplier.address}</dd>
            </div>
          )}
          {supplier?.is_vat && supplier.tax_number && (
            <div className="flex gap-2">
              <dt className="text-muted">التسجيل الضريبي:</dt>
              <dd className="num !text-start">{supplier.tax_number}</dd>
            </div>
          )}
        </dl>

        <table className="tbl">
          <thead>
            <tr>
              <th className="w-8">م</th>
              <th>الخامة</th>
              <th>البيان</th>
              <th className="w-20">كيلو</th>
              <th className="w-28">سعر الكيلو</th>
              <th className="w-28">الإجمالي</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l, i) => (
              <tr key={l.id}>
                <td className="num !text-start text-muted">{i + 1}</td>
                <td className="font-medium">{l.material_items?.name}</td>
                <td>{l.description ?? "—"}</td>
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
                value={toBigInt(purchase.subtotal)}
                className="font-medium"
              />
            </div>
            {toBigInt(purchase.vat_amount) > 0n && (
              <div className="flex justify-between gap-6">
                <span className="text-muted">
                  ضريبة القيمة المضافة {Number(purchase.vat_rate)}%
                </span>
                <Money
                  value={toBigInt(purchase.vat_amount)}
                  className="font-medium"
                />
              </div>
            )}
            <div className="flex justify-between gap-6 border-t-2 border-ink pt-2 mt-1">
              <span className="font-semibold">
                {isReturn ? "إجمالي المرتجع" : "الإجمالي المستحق للمورد"}
              </span>
              <Money
                value={toBigInt(purchase.total)}
                className="!text-[22px] font-bold"
              />
            </div>
          </div>
        </div>

        {purchase.notes && (
          <p className="text-[13px] text-muted mt-4">{purchase.notes}</p>
        )}

        {/* المرتجع بيروح للمورد فبيتوقّع عليه. فاتورة الشراء ورقته هو
            أصلاً — الصفحة دي نسخة داخلية للأرشيف مش مستند بيتسلّم له. */}
        {isReturn ? (
          <SignatureBlock
            signer="المورد"
            note="استلمت المرتجع ده ووافقت على الأرقام اللي فيه."
          />
        ) : (
          <p className="text-[13px] text-muted mt-8 pt-4 border-t border-line">
            نسخة داخلية من فاتورة المورد للأرشيف.
            {purchase.supplier_ref
              ? ` أصل الفاتورة عند المورد برقم ${purchase.supplier_ref}.`
              : ""}
          </p>
        )}
      </article>

      <p className="no-print text-[13px] text-muted">
        الفاتورة اتقيدت في حساب المورد يوم{" "}
        <span className="num">{formatDate(purchase.invoice_date)}</span>. لو
        غلطانة، الغيها بسبب — مش بتتمسح، وبتفضل ظاهرة مشطوبة في كشف الحساب.
      </p>
    </div>
  );
}
