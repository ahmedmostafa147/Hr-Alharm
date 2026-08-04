import { Money } from "./money";
import { formatDate } from "@/lib/dates";
import { ENTRY_LABEL, type EntryType, type CapOverride } from "@/lib/ledger";

export interface LedgerRow {
  id: string;
  entry_type: EntryType;
  amount: bigint;
  entry_date: string;
  description: string | null;
  recorded_by: string;
  recorded_at: string;
  is_voided: boolean;
  voided_reason: string | null;
  /**
   * لو السلفة عدّت السقف واتوافق عليها — الأرقام وقت التسجيل.
   * بتتعرض في الكشف عشان الموافقة تفضل مكتوبة مش محكية.
   */
  cap_override?: CapOverride | null;
}

/**
 * الحركات مرتّبة تصاعدي بعمود رصيد جاري.
 *
 * الحركات الملغية بتفضل ظاهرة **مشطوبة** بسببها ومش داخلة في الرصيد —
 * إخفاؤها بيخلي الكشف مش قابل للتصديق قدام العامل.
 */
export function LedgerTable({
  rows,
  openingBalance = 0n,
  showRunning = true,
}: {
  rows: LedgerRow[];
  openingBalance?: bigint;
  showRunning?: boolean;
}) {
  // reduce مش map بمتغيّر بره: المتغيّر اللي بيتغيّر أثناء الرسم
  // بيدّي أرقام مختلفة لو React أعاد الرسم على مرتين
  const withRunning = rows.reduce<{ row: LedgerRow; running: bigint }[]>(
    (acc, r) => {
      const prev = acc.length > 0 ? acc[acc.length - 1].running : openingBalance;
      acc.push({ row: r, running: r.is_voided ? prev : prev + r.amount });
      return acc;
    },
    [],
  );

  if (rows.length === 0) {
    return (
      <p className="p-4 text-center text-muted text-[14px]">مفيش حركات.</p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="tbl">
        <thead>
          <tr>
            <th>التاريخ</th>
            <th>النوع</th>
            <th>البيان</th>
            <th>المبلغ</th>
            {showRunning && <th>الرصيد</th>}
          </tr>
        </thead>
        <tbody>
          {withRunning.map(({ row, running }) => (
            <tr key={row.id} className={row.is_voided ? "text-muted" : ""}>
              <td className="num !text-start whitespace-nowrap">
                {formatDate(row.entry_date)}
              </td>
              <td className="whitespace-nowrap">
                {ENTRY_LABEL[row.entry_type]}
              </td>
              <td>
                <span className={row.is_voided ? "voided" : ""}>
                  {row.description ?? "—"}
                </span>
                {row.is_voided && (
                  <span className="text-[12px] neg block">
                    ملغية — {row.voided_reason}
                  </span>
                )}
                {row.cap_override && (
                  <span className="text-[12px] text-gold block">
                    عدّت سقف السلفة (
                    <Money value={BigInt(row.cap_override.capped_portion)} />{" "}
                    والسقف <Money value={BigInt(row.cap_override.cap)} />) —
                    واتوافق عليها
                  </span>
                )}
              </td>
              <td className="money">
                <span className={row.is_voided ? "voided" : ""}>
                  <Money value={row.amount} signed tone={!row.is_voided} />
                </span>
              </td>
              {showRunning && (
                <td className="money">
                  {row.is_voided ? (
                    <span className="text-muted">—</span>
                  ) : (
                    <Money value={running} signed tone />
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
