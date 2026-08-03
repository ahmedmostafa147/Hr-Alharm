import { BtnLink } from "@/components/btn-link";
import { ScreenIntro } from "@/components/screen-intro";
import { ViewerNote } from "@/components/viewer-note";
import { requireUser } from "@/lib/supabase/server";
import { Money } from "@/components/money";
import { toBigInt } from "@/lib/money";
import { formatDate, todayISO } from "@/lib/dates";
import { BonusBatchForm } from "./bonus-batch-form";
import { VoidBatchButton } from "./void-batch-button";

export const dynamic = "force-dynamic";

export default async function BonusesPage() {
  const { supabase, isEditor } = await requireUser();

  const [{ data: employees }, { data: batches }] = await Promise.all([
    supabase
      .from("employees")
      .select("id, name")
      .eq("is_active", true)
      .order("name"),
    supabase
      .from("bonus_batches")
      .select(
        "id, description, entry_date, created_by, created_at, is_voided, voided_reason, ledger_entries(amount, is_voided)",
      )
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  return (
    <div className="grid gap-4">
      <ScreenIntro
        title="المكافآت الجماعية"
        what="لو هتدّي مكافأة لكذا عامل مرة واحدة (عيد، نهاية موسم، توزيع أرباح)، اعملها من هنا بدل ما تدخل على كل واحد لوحده."
        steps={[
          "اكتب سبب المكافأة والتاريخ.",
          "حدّد العمال والمبلغ لكل واحد.",
          "احفظ — كل عامل هيتسجّله مكافأة في حسابه.",
        ]}
        warning="لو غلطت في الدفعة كلها، دوس «إبطال الدفعة» وهي هتلغي كل الحركات بتاعتها مرة واحدة. مكافأة لعامل واحد بس اعملها من شاشة «الحركات»."
      />
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h1 className="text-lg font-bold">المكافآت الجماعية</h1>
        <BtnLink href="/transactions" className="text-[14px]">
          مكافأة لموظف واحد
        </BtnLink>
      </div>

      <section className="card p-4">
        <h2 className="text-[13px] font-semibold text-muted mb-3">
          دفعة جديدة
        </h2>
        {(employees ?? []).length === 0 ? (
          <p className="text-[14px] text-muted">مفيش موظفين نشطين.</p>
        ) : isEditor ? (
          <BonusBatchForm employees={employees ?? []} today={todayISO()} />
        ) : (
          <ViewerNote what="تسجيل مكافآت" />
        )}
      </section>

      <section className="card overflow-hidden">
        <h2 className="text-[13px] font-semibold text-muted px-3 py-2 border-b border-line">
          الدفعات السابقة
        </h2>
        {(batches ?? []).length === 0 ? (
          <p className="p-4 text-center text-muted text-[14px]">
            مفيش دفعات لسه.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead>
                <tr>
                  <th>التاريخ</th>
                  <th>السبب</th>
                  <th>عدد الموظفين</th>
                  <th>الإجمالي</th>
                  <th className="hidden lg:table-cell">سجّلها</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {(batches ?? []).map((b) => {
                  const entries = b.ledger_entries ?? [];
                  const total = entries.reduce(
                    (s, e) => s + toBigInt(e.amount),
                    0n,
                  );
                  return (
                    <tr key={b.id} className={b.is_voided ? "text-muted" : ""}>
                      <td className="num !text-start whitespace-nowrap">
                        {formatDate(b.entry_date)}
                      </td>
                      <td>
                        <span className={b.is_voided ? "voided" : ""}>
                          {b.description}
                        </span>
                        {b.is_voided && (
                          <span className="text-[12px] neg block">
                            ملغية — {b.voided_reason}
                          </span>
                        )}
                      </td>
                      <td className="num">{entries.length}</td>
                      <td className="money">
                        <span className={b.is_voided ? "voided" : ""}>
                          <Money value={total} tone={!b.is_voided} />
                        </span>
                      </td>
                      <td className="hidden lg:table-cell text-[12px] text-muted">
                        {b.created_by}
                      </td>
                      <td>
                        {isEditor && !b.is_voided && (
                          <VoidBatchButton
                            batchId={b.id}
                            count={entries.length}
                          />
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p className="text-[13px] text-muted">
        إلغاء الدفعة بيلغي كل حركاتها مرة واحدة — مش محتاج تلغي كل موظف لوحده.
      </p>
    </div>
  );
}
