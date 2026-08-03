import Link from "next/link";
import { BtnLink } from "@/components/btn-link";
import { requireUser } from "@/lib/supabase/server";
import { orThrow } from "@/lib/db";
import { Money } from "@/components/money";
import { toBigInt } from "@/lib/money";
import { ScreenIntro } from "@/components/screen-intro";
import { formatDate } from "@/lib/dates";

export const dynamic = "force-dynamic";

export default async function InvoicesPage(props: {
  searchParams: Promise<{ customer?: string }>;
}) {
  const { customer } = await props.searchParams;
  const { supabase, isEditor } = await requireUser();

  let q = supabase
    .from("invoices")
    .select("id, kind, number, invoice_date, total, is_voided, customers(name)")
    .order("invoice_date", { ascending: false })
    .order("number", { ascending: false })
    .limit(100);

  if (customer) q = q.eq("customer_id", customer);

  const rows = orThrow(await q, "الفواتير") ?? [];

  return (
    <div className="grid gap-3">
      <ScreenIntro
        title="الفواتير"
        what="كل فواتير البيع والمرتجعات. كل فاتورة بتتقيد في حساب عميلها لوحدها."
      />

      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h1 className="text-lg font-bold">
          الفواتير
          <span className="text-muted font-normal text-[14px] mr-2">
            ({rows.length})
          </span>
        </h1>
        <div className="flex gap-2">
          {customer && (
            <BtnLink href="/invoices" className="text-[14px]">
              كل العملاء
            </BtnLink>
          )}
          {isEditor && (
            <BtnLink variant="primary" href="/invoices/new" className="text-[14px]">
              + فاتورة جديدة
            </BtnLink>
          )}
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="card p-6 text-center text-muted text-[14px]">
          مفيش فواتير لسه.
        </div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="tbl">
            <thead>
              <tr>
                <th className="w-20">رقم</th>
                <th className="w-24">النوع</th>
                <th className="w-28">التاريخ</th>
                <th>العميل</th>
                <th className="w-32">الإجمالي</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((v) => (
                <tr key={v.id} className={v.is_voided ? "voided" : ""}>
                  <td className="num !text-start">
                    <Link href={`/invoices/${v.id}`} className="underline">
                      {v.number}
                    </Link>
                  </td>
                  <td className="text-[14px]">
                    {v.kind === "return" ? "مرتجع" : "فاتورة"}
                  </td>
                  <td className="num !text-start">
                    {formatDate(v.invoice_date)}
                  </td>
                  <td>{v.customers?.name ?? "—"}</td>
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
        آخر ١٠٠ فاتورة. الفواتير الملغية بتفضل ظاهرة مشطوبة عشان السجل يفضل
        كامل.
      </p>
    </div>
  );
}
