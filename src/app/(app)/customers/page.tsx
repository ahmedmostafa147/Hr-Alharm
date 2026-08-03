import Link from "next/link";
import { requireUser } from "@/lib/supabase/server";
import { orThrow } from "@/lib/db";
import { Money } from "@/components/money";
import { toBigInt } from "@/lib/money";
import { ScreenIntro } from "@/components/screen-intro";
import { balanceLabel, debtAgeDays } from "@/lib/sales";

export const dynamic = "force-dynamic";

export default async function CustomersPage(props: {
  searchParams: Promise<{ q?: string; show?: string }>;
}) {
  const { q, show } = await props.searchParams;
  const query = (q ?? "").trim();
  const showArchived = show === "archived";

  const { supabase, isEditor } = await requireUser();

  let cq = supabase
    .from("customers")
    .select("id, name, phone, is_vat, is_active")
    .eq("is_active", !showArchived)
    .order("name");

  if (query) {
    const safe = query.replace(/[%_\\]/g, (c) => "\\" + c);
    cq = cq.or(`name.ilike.%${safe}%,phone.ilike.%${safe}%`);
  }

  const [customers, balances] = await Promise.all([
    orThrow(await cq, "العملاء"),
    orThrow(
      await supabase
        .from("customer_balances")
        .select("id, balance, oldest_invoice_date"),
      "أرصدة العملاء",
    ),
  ]);

  const byId = new Map(
    (balances ?? []).map((b) => [
      b.id,
      {
        balance: toBigInt(b.balance ?? 0),
        oldest: b.oldest_invoice_date as string | null,
      },
    ]),
  );

  const rows = customers ?? [];
  const totalOwed = rows.reduce((s, c) => {
    const v = byId.get(c.id)?.balance ?? 0n;
    return v > 0n ? s + v : s;
  }, 0n);

  return (
    <div className="grid gap-3">
      <ScreenIntro
        title="العملاء"
        what="الوسطاء وأصحاب المحلات اللي بتتعامل معاهم مباشرة. قدام كل واحد اللي عليه دلوقتي."
        steps={[
          "دوس على أي عميل تشوف حسابه وكل فواتيره وتسجّل تحصيل.",
          "«+ عميل جديد» لإضافة واحد — وحدّد لو بياخد فاتورة بضريبة ولا لأ.",
        ]}
        warning="محلات الوسيط نفسه مالهاش حساب هنا. الفلوس على الوسيط، وهو بيحصّل من محلاته بنفسه."
      />

      <form className="flex gap-2 items-end flex-wrap">
        {showArchived && <input type="hidden" name="show" value="archived" />}
        <div className="flex-1 min-w-48">
          <label className="label" htmlFor="q">
            دوّر على عميل
          </label>
          <input
            id="q"
            name="q"
            defaultValue={query}
            placeholder="بالاسم أو التليفون"
            className="field"
          />
        </div>
        <button className="btn text-[14px]" type="submit">
          بحث
        </button>
        {query && (
          <Link
            href={showArchived ? "/customers?show=archived" : "/customers"}
            className="btn text-[14px]"
          >
            إلغاء البحث
          </Link>
        )}
      </form>

      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h1 className="text-lg font-bold">
          {showArchived ? "العملاء المؤرشفين" : "العملاء"}
          <span className="text-muted font-normal text-[14px] mr-2">
            ({rows.length})
          </span>
        </h1>
        <div className="flex gap-2">
          <Link
            href={showArchived ? "/customers" : "/customers?show=archived"}
            className="btn text-[14px]"
          >
            {showArchived ? "النشطين" : "المؤرشفين"}
          </Link>
          {isEditor && (
            <Link href="/customers/new" className="btn btn-primary text-[14px]">
              + عميل جديد
            </Link>
          )}
        </div>
      </div>

      {!showArchived && totalOwed > 0n && (
        <section className="card p-4">
          <h2 className="text-[13px] font-semibold text-muted mb-1">
            إجمالي اللي على العملاء
          </h2>
          <Money value={totalOwed} className="num-lg" />
        </section>
      )}

      {rows.length === 0 ? (
        <div className="card p-6 text-center text-muted text-[14px]">
          {query
            ? `مفيش نتيجة لـ «${query}».`
            : showArchived
              ? "مفيش عملاء مؤرشفين."
              : "مفيش عملاء لسه."}
        </div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="tbl">
            <thead>
              <tr>
                <th>العميل</th>
                <th>التليفون</th>
                <th className="w-20">ضريبة</th>
                <th className="w-32">الرصيد</th>
                <th className="w-28">أقدم فاتورة</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => {
                const info = byId.get(c.id);
                const bal = info?.balance ?? 0n;
                const age = debtAgeDays(info?.oldest ?? null);
                return (
                  <tr key={c.id}>
                    <td className="font-medium">
                      <Link href={`/customers/${c.id}`} className="underline">
                        {c.name}
                      </Link>
                    </td>
                    <td className="num !text-start text-muted">
                      {c.phone ?? "—"}
                    </td>
                    <td className="text-[13px]">{c.is_vat ? "بضريبة" : "—"}</td>
                    <td className="money">
                      {bal === 0n ? (
                        <span className="text-muted">متساوي</span>
                      ) : (
                        <>
                          <span className="text-[12px] text-muted ms-1">
                            {balanceLabel(bal)}
                          </span>
                          <Money value={bal < 0n ? -bal : bal} />
                        </>
                      )}
                    </td>
                    <td className="num text-muted text-[13px]">
                      {bal > 0n && age !== null ? `من ${age} يوم` : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <p className="text-[13px] text-muted">
        «أقدم فاتورة» بتوريك المديونية بقالها قد إيه. مفيش تاريخ استحقاق لأن
        مفيش مدة سداد متفق عليها أصلاً.
      </p>
    </div>
  );
}
