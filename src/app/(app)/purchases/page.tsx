import Link from "next/link";
import { BtnLink } from "@/components/btn-link";
import { requireUser } from "@/lib/supabase/server";
import { orThrow } from "@/lib/db";
import { Money } from "@/components/money";
import { toBigInt } from "@/lib/money";
import { ScreenIntro } from "@/components/screen-intro";
import { formatDate } from "@/lib/dates";

export const dynamic = "force-dynamic";

export default async function PurchasesPage(props: {
  searchParams: Promise<{ supplier?: string }>;
}) {
  const { supplier } = await props.searchParams;
  const { supabase, isEditor } = await requireUser();

  let q = supabase
    .from("purchase_invoices")
    .select(
      "id, kind, number, supplier_ref, invoice_date, total, is_voided, suppliers(name)",
    )
    .order("invoice_date", { ascending: false })
    .order("number", { ascending: false })
    .limit(100);

  if (supplier) q = q.eq("supplier_id", supplier);

  const rows = orThrow(await q, "فواتير الشراء") ?? [];

  return (
    <div className="grid gap-3">
      <ScreenIntro
        title="فواتير الشراء"
        what="كل اللي اتشرى من الموردين ومرتجعاته. كل فاتورة بتتقيد في حساب موردها لوحدها."
      />

      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h1 className="text-lg font-bold">
          فواتير الشراء
          <span className="text-muted font-normal text-[14px] mr-2">
            ({rows.length})
          </span>
        </h1>
        <div className="flex gap-2">
          {supplier && (
            <BtnLink href="/purchases" className="text-[14px]">
              كل الموردين
            </BtnLink>
          )}
          {isEditor && (
            <BtnLink variant="primary" href="/purchases/new" className="text-[14px]">
              + فاتورة شراء
            </BtnLink>
          )}
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="card p-6 text-center text-muted text-[14px]">
          مفيش فواتير شراء لسه.
        </div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="tbl">
            <thead>
              <tr>
                <th className="w-20">رقم</th>
                <th className="w-24">النوع</th>
                <th className="w-28">التاريخ</th>
                <th>المورد</th>
                <th className="w-28">رقم المورد</th>
                <th className="w-32">الإجمالي</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((v) => (
                <tr key={v.id} className={v.is_voided ? "voided" : ""}>
                  <td className="num !text-start">
                    <Link href={`/purchases/${v.id}`} className="underline">
                      {v.number}
                    </Link>
                  </td>
                  <td className="text-[14px]">
                    {v.kind === "return" ? "مرتجع" : "فاتورة"}
                  </td>
                  <td className="num !text-start">
                    {formatDate(v.invoice_date)}
                  </td>
                  <td>{v.suppliers?.name ?? "—"}</td>
                  <td className="num !text-start text-muted text-[13px]">
                    {v.supplier_ref ?? "—"}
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

      <p className="text-[13px] text-muted">
        آخر ١٠٠ فاتورة. «رقم المورد» هو الرقم المكتوب على ورقته هو — بيسهّل
        المطابقة معاه. الفواتير الملغية بتفضل ظاهرة مشطوبة عشان السجل يفضل كامل.
      </p>
    </div>
  );
}
