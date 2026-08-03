"use client";

import { useActionState, useState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { saveCounts, postStocktake, type CountState } from "../../actions";

export interface CountLine {
  id: string;
  name: string;
  category: string;
  kind: "material" | "product";
  isThirdParty: boolean;
  bookKg: number;
  countedKg: number | null;
  note: string;
}

/** الفرق: موجب يعني الحوش فيه أكتر من الدفتر، سالب يعني ناقص */
function diffOf(line: CountLine, typed: string): number | null {
  const raw = typed.trim();
  if (!raw) return null;
  const n = Number(raw.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))));
  if (!Number.isFinite(n)) return null;
  return Number((n - line.bookKg).toFixed(3));
}

export function CountSheet({
  stocktakeId,
  lines,
  readOnly,
  posted,
}: {
  stocktakeId: string;
  lines: CountLine[];
  readOnly: boolean;
  posted: boolean;
}) {
  const [saveState, saveAction] = useActionState<CountState, FormData>(
    saveCounts,
    {},
  );
  const [postState, postAction] = useActionState<CountState, FormData>(
    postStocktake,
    {},
  );

  const [counts, setCounts] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      lines.map((l) => [l.id, l.countedKg === null ? "" : String(l.countedKg)]),
    ),
  );
  const [notes, setNotes] = useState<Record<string, string>>(() =>
    Object.fromEntries(lines.map((l) => [l.id, l.note])),
  );

  const counted = lines.filter((l) => counts[l.id]?.trim()).length;
  const withDiff = lines.filter((l) => {
    const d = diffOf(l, counts[l.id] ?? "");
    return d !== null && d !== 0;
  }).length;

  const group = (
    title: string,
    rows: CountLine[],
    hint?: string,
  ) =>
    rows.length === 0 ? null : (
      <section className="card overflow-hidden">
        <div className="px-3 py-2 border-b border-line">
          <h2 className="text-[13px] font-semibold text-muted">{title}</h2>
          {hint && <p className="text-[12px] text-muted mt-0.5">{hint}</p>}
        </div>
        <div className="overflow-x-auto">
          <table className="tbl">
            <thead>
              <tr>
                <th>الصنف</th>
                <th className="w-24">الدفتر</th>
                <th className="w-28">العدّ الفعلي</th>
                <th className="w-24">الفرق</th>
                <th className="w-48">ملاحظة</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((l) => {
                const typed = counts[l.id] ?? "";
                const d = diffOf(l, typed);
                return (
                  <tr key={l.id}>
                    <td className="font-medium text-[14px]">
                      {l.name}
                      {l.category && (
                        <span className="block text-[12px] text-muted">
                          {l.category}
                        </span>
                      )}
                    </td>
                    <td className="num">{l.bookKg}</td>
                    <td>
                      {readOnly ? (
                        <span className="num block">
                          {typed || <span className="text-muted">مالتعدّش</span>}
                        </span>
                      ) : (
                        <input
                          name={`counted_${l.id}`}
                          value={typed}
                          onChange={(e) =>
                            setCounts((c) => ({ ...c, [l.id]: e.target.value }))
                          }
                          inputMode="decimal"
                          placeholder="—"
                          aria-label={`العدّ الفعلي لـ${l.name}`}
                          className="field !w-24 num"
                          dir="ltr"
                        />
                      )}
                    </td>
                    <td
                      className={`num ${
                        d === null ? "text-muted" : d < 0 ? "neg" : d > 0 ? "pos" : ""
                      }`}
                    >
                      {d === null ? "—" : d > 0 ? `+${d}` : d}
                    </td>
                    <td>
                      {readOnly ? (
                        <span className="text-[13px] text-muted">
                          {notes[l.id] || "—"}
                        </span>
                      ) : (
                        <input
                          name={`note_${l.id}`}
                          value={notes[l.id] ?? ""}
                          onChange={(e) =>
                            setNotes((n) => ({ ...n, [l.id]: e.target.value }))
                          }
                          aria-label={`ملاحظة على ${l.name}`}
                          placeholder="سبب الفرق لو معروف"
                          className="field !w-44 text-[13px]"
                        />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    );

  const ours = lines.filter((l) => !l.isThirdParty);
  const theirs = lines.filter((l) => l.isThirdParty);

  return (
    <div className="grid gap-3">
      {!posted && (
        <div className="card p-3 flex items-center justify-between gap-3 flex-wrap text-[14px]">
          <span>
            اتعدّ <strong>{counted}</strong> من <strong>{lines.length}</strong>{" "}
            صنف
            {withDiff > 0 && (
              <>
                {" "}
                — <strong className="neg">{withDiff}</strong> فيهم فرق
              </>
            )}
          </span>
          {counted < lines.length && (
            <span className="text-muted text-[13px]">
              اللي مالتعدّش مش هيتعمله تسوية
            </span>
          )}
        </div>
      )}

      <form action={saveAction} className="grid gap-3">
        <input type="hidden" name="stocktake_id" value={stocktakeId} />

        {group("الخامات", ours.filter((l) => l.kind === "material"))}
        {group("المنتجات والبكر والهالك", ours.filter((l) => l.kind === "product"))}
        {group(
          "بضاعة الغير",
          theirs,
          "بتتعدّ لأنها في الحوش فعلاً، بس فرقها مابيدخلش تكلفتنا.",
        )}

        {saveState.error && <p className="neg text-[14px]">{saveState.error}</p>}
        {saveState.ok && <p className="pos text-[14px]">{saveState.ok}</p>}

        {!readOnly && (
          <div className="flex gap-2 flex-wrap">
            <SubmitButton className="btn btn-primary">احفظ العدّ</SubmitButton>
            <span className="text-[13px] text-muted self-center">
              احفظ على مراحل وانت بتعدّ — مش لازم تخلّص كله مرة واحدة.
            </span>
          </div>
        )}
      </form>

      {!readOnly && (
        <form action={postAction} className="card p-4 grid gap-3">
          <input type="hidden" name="stocktake_id" value={stocktakeId} />
          <h2 className="font-semibold text-[15px]">ترحيل الجرد</h2>
          <p className="text-[13px] text-muted">
            الترحيل بيكتب حركة تسوية لكل صنف فيه فرق، وبيقفل الورقة فمتنفعش
            تتعدّل بعدها. احفظ العدّ الأول.
          </p>

          {postState.uncountedWarning && (
            <div className="card p-3 grid gap-2 text-[14px] border-gold">
              <p>
                في <strong>{postState.uncountedWarning.count}</strong> صنف لسه
                ماتعدّش. لو رحّلت دلوقتي، الأصناف دي هتفضل بالرصيد الدفتري زي ما
                هي من غير أي تسوية.
              </p>
              <label className="flex items-center gap-2">
                <input type="checkbox" name="confirm" value="yes" required />
                <span>عارف، رحّل بالأصناف اللي اتعدّت بس</span>
              </label>
            </div>
          )}

          {postState.movedWarning && (
            <div className="card p-3 grid gap-2 text-[14px] border-gold">
              <p>
                الأصناف دي اتحرّكت في المخزن بعد ما الجرد اتفتح، يعني التسوية مش
                هتوصّل الرصيد للرقم اللي عدّيته:
              </p>
              <ul className="text-[13px] grid gap-0.5">
                {postState.movedWarning.slice(0, 10).map((m, i) => (
                  <li key={i}>
                    {m.itemName}: كان {m.wasKg} وبقى {m.nowKg}
                  </li>
                ))}
              </ul>
              {postState.movedWarning.length > 10 && (
                <p className="text-[13px] text-muted">
                  و{postState.movedWarning.length - 10} صنف كمان.
                </p>
              )}
              <label className="flex items-center gap-2">
                <input type="checkbox" name="confirm" value="yes" required />
                <span>عارف، رحّل برضه</span>
              </label>
            </div>
          )}

          {postState.error && <p className="neg text-[14px]">{postState.error}</p>}
          {postState.ok && <p className="pos text-[14px]">{postState.ok}</p>}

          <SubmitButton className="btn btn-primary w-fit">
            رحّل الجرد
          </SubmitButton>
        </form>
      )}

      {posted && postState.ok && (
        <p className="pos text-[14px]">{postState.ok}</p>
      )}
    </div>
  );
}
