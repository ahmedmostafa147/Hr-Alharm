import Link from "next/link";
import { BtnLink } from "@/components/btn-link";
import { requireUser } from "@/lib/supabase/server";
import { orThrow } from "@/lib/db";
import { ScreenIntro } from "@/components/screen-intro";
import { formatDate } from "@/lib/dates";
import { StartForm } from "./start-form";

export const dynamic = "force-dynamic";

export default async function StocktakeListPage() {
  const { supabase, isEditor } = await requireUser();

  const takes =
    orThrow(
      await supabase
        .from("stocktakes")
        .select("id, taken_on, kind, status, notes, created_by, posted_at")
        .order("taken_on", { ascending: false })
        .limit(50),
      "الجرد",
    ) ?? [];

  const draft = takes.find((t) => t.status === "draft");
  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="grid gap-3">
      <ScreenIntro
        title="الجرد"
        what="عدّ المخزن الفعلي ومقارنته بالدفتر. الفرق بيتحوّل حركة تسوية، فالدفتر بيرجع يطابق الحوش."
        steps={[
          "افتح ورقة جرد — البرنامج بيصوّر أرصدة الدفتر في اللحظة دي.",
          "انزل اعدّ وسجّل الكميات الفعلية صنف صنف.",
          "رحّل الجرد — الفروق بس هي اللي بتتكتب حركات تسوية.",
        ]}
        warning="الفرق مابيتمسحش أبدًا. لو صنف ناقص ٥٠ كيلو، الـ٥٠ دول بيفضلوا مكتوبين في المخزن كتسوية باسم اللي رحّل الجرد وتاريخه — عشان لو الفرق ده اتكرر كل شهر، يبقى واضح إنه مش صدفة."
      />

      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h1 className="text-lg font-bold">الجرد</h1>
        <BtnLink href="/stock" className="text-[14px]">
          المخزن
        </BtnLink>
      </div>

      {draft ? (
        <section className="card p-4 grid gap-2">
          <p className="text-[14px]">
            في ورقة جرد مفتوحة بتاريخ{" "}
            <strong>{formatDate(draft.taken_on)}</strong> لسه ماترحّلتش.
          </p>
          <BtnLink variant="primary" href={`/stock/count/${draft.id}`} className="w-fit text-[14px]">
            كمّل الجرد
          </BtnLink>
        </section>
      ) : (
        isEditor && <StartForm today={today} />
      )}

      <section className="card overflow-hidden">
        <h2 className="text-[13px] font-semibold text-muted px-3 py-2 border-b border-line">
          الجرد السابق
        </h2>
        {takes.length === 0 ? (
          <p className="p-4 text-center text-muted text-[14px]">
            مفيش أي جرد لسه.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead>
                <tr>
                  <th className="w-28">التاريخ</th>
                  <th className="w-24">النوع</th>
                  <th className="w-24">الحالة</th>
                  <th>ملاحظات</th>
                  <th className="w-40">اللي فتحه</th>
                </tr>
              </thead>
              <tbody>
                {takes.map((t) => (
                  <tr key={t.id}>
                    <td className="num !text-start">
                      <Link
                        href={`/stock/count/${t.id}`}
                        className="text-accent hover:underline"
                      >
                        {formatDate(t.taken_on)}
                      </Link>
                    </td>
                    <td className="text-[13px]">
                      {t.kind === "annual" ? "سنوي" : "شهري"}
                    </td>
                    <td className="text-[13px]">
                      {t.status === "posted" ? (
                        <span className="text-muted">اترحّل</span>
                      ) : (
                        <span className="text-gold">مفتوح</span>
                      )}
                    </td>
                    <td className="text-[13px] text-muted">
                      {t.notes ?? "—"}
                    </td>
                    <td className="text-[13px] text-muted truncate">
                      {t.created_by}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
