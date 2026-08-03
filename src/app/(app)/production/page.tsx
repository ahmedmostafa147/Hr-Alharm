import Link from "next/link";
import { BtnLink } from "@/components/btn-link";
import { requireUser } from "@/lib/supabase/server";
import { orThrow } from "@/lib/db";
import { ScreenIntro } from "@/components/screen-intro";
import { formatDate } from "@/lib/dates";

export const dynamic = "force-dynamic";

const KIND_LABEL: Record<string, string> = {
  own: "بخامتنا",
  tolling_in: "تصنيع للغير",
  tolling_out: "تصنيع عند الغير",
};

const STATUS_LABEL: Record<string, string> = {
  open: "شغّال",
  done: "خلص",
  cancelled: "ملغي",
};

export default async function ProductionPage(props: {
  searchParams: Promise<{ show?: string }>;
}) {
  const { show } = await props.searchParams;
  const showAll = show === "all";
  const { supabase, isEditor } = await requireUser();

  let q = supabase
    .from("work_orders")
    .select(
      "id, number, order_date, kind, status, target_kg, description, product_items(name), customers(name)",
    )
    .order("number", { ascending: false })
    .limit(100);

  if (!showAll) q = q.eq("status", "open");

  const orders = orThrow(await q, "أوامر التشغيل") ?? [];

  return (
    <div className="grid gap-3">
      <ScreenIntro
        title="أوامر التشغيل"
        what="الورقة اللي بتتدّي للفني: إيه المطلوب وبكام كيلو والخلطة اللي يسحب بيها من الخامات."
        steps={[
          "افتح أمر جديد بالكمية والصنف والخلطة.",
          "اصرف الخامات عليه لما الفني يسحبها.",
          "سجّل كل تشغيلة (فيلم / مطبعة / مقص) بالماكينة والوردية.",
          "لما يخلص، اقفله — وبعدها مفيش صرف ولا تشغيلات عليه.",
        ]}
      />

      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h1 className="text-lg font-bold">
          {showAll ? "كل الأوامر" : "الأوامر الشغّالة"}
          <span className="text-muted font-normal text-[14px] mr-2">
            ({orders.length})
          </span>
        </h1>
        <div className="flex gap-2">
          <BtnLink href={showAll ? "/production" : "/production?show=all"} className="text-[14px]">
            {showAll ? "الشغّالة بس" : "كل الأوامر"}
          </BtnLink>
          {isEditor && (
            <BtnLink variant="primary" href="/production/new" className="text-[14px]">
              + أمر تشغيل
            </BtnLink>
          )}
        </div>
      </div>

      {orders.length === 0 ? (
        <div className="card p-6 text-center text-muted text-[14px]">
          {showAll ? "مفيش أوامر لسه." : "مفيش أوامر شغّالة دلوقتي."}
        </div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="tbl">
            <thead>
              <tr>
                <th className="w-16">رقم</th>
                <th className="w-28">التاريخ</th>
                <th>الصنف</th>
                <th>البيان</th>
                <th className="w-24">كيلو</th>
                <th>لحساب</th>
                <th className="w-24">الحالة</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id} className={o.status === "cancelled" ? "voided" : ""}>
                  <td className="num !text-start">
                    <Link href={`/production/${o.id}`} className="underline">
                      {o.number}
                    </Link>
                  </td>
                  <td className="num !text-start">{formatDate(o.order_date)}</td>
                  <td className="font-medium">{o.product_items?.name ?? "—"}</td>
                  <td className="text-[13px] text-muted">
                    {o.description ?? "—"}
                  </td>
                  <td className="num">{Number(o.target_kg)}</td>
                  <td className="text-[13px]">
                    {o.customers?.name ?? "المخزن"}
                    {o.kind !== "own" && (
                      <span className="text-[12px] text-gold block">
                        {KIND_LABEL[o.kind]}
                      </span>
                    )}
                  </td>
                  <td className="text-[13px]">{STATUS_LABEL[o.status]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
