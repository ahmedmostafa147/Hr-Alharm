import { BtnLink } from "@/components/btn-link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { orThrow } from "@/lib/db";
import { formatDate } from "@/lib/dates";
import { CountSheet, type CountLine } from "./count-sheet";

export const dynamic = "force-dynamic";

export default async function StocktakePage(props: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await props.params;
  const { supabase, isEditor } = await requireUser();

  const { data: take, error } = await supabase
    .from("stocktakes")
    .select(
      "id, taken_on, kind, status, notes, created_by, created_at, posted_at, posted_by",
    )
    .eq("id", id)
    .maybeSingle();

  if (error) throw new Error(`ماقدرش يقرا الجرد: ${error.message}`);
  if (!take) notFound();

  const rows =
    orThrow(
      await supabase
        .from("stocktake_lines")
        .select(
          "id, material_id, product_item_id, is_third_party, book_kg, counted_kg, note, material_items(name, category), product_items(name, category)",
        )
        .eq("stocktake_id", id),
      "سطور الجرد",
    ) ?? [];

  const lines: CountLine[] = rows
    .map((r) => ({
      id: r.id,
      name: r.material_items?.name ?? r.product_items?.name ?? "—",
      category: r.material_items?.category ?? r.product_items?.category ?? "",
      kind: (r.material_id ? "material" : "product") as "material" | "product",
      isThirdParty: r.is_third_party,
      bookKg: Number(r.book_kg),
      countedKg: r.counted_kg === null ? null : Number(r.counted_kg),
      note: r.note ?? "",
    }))
    .sort(
      (a, b) =>
        Number(a.isThirdParty) - Number(b.isThirdParty) ||
        a.kind.localeCompare(b.kind) ||
        a.name.localeCompare(b.name, "ar"),
    );

  const posted = take.status === "posted";

  return (
    <div className="grid gap-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h1 className="text-lg font-bold">
            جرد {take.kind === "annual" ? "سنوي" : "شهري"} —{" "}
            {formatDate(take.taken_on)}
          </h1>
          <p className="text-[13px] text-muted">
            {posted ? (
              <>
                اترحّل{" "}
                {take.posted_at ? formatDate(take.posted_at.slice(0, 10)) : ""}{" "}
                بمعرفة {take.posted_by}
              </>
            ) : (
              <>مفتوح — فتحه {take.created_by}</>
            )}
          </p>
        </div>
        <BtnLink href="/stock/count" className="text-[14px]">
          كل الجرد
        </BtnLink>
      </div>

      {take.notes && (
        <p className="card p-3 text-[13px] text-muted">{take.notes}</p>
      )}

      {lines.length === 0 ? (
        <div className="card p-6 text-center text-muted text-[14px]">
          الورقة دي مافيهاش أي صنف — المخزن كان فاضي وقت ما اتفتحت.
        </div>
      ) : (
        <CountSheet
          stocktakeId={take.id}
          lines={lines}
          readOnly={posted || !isEditor}
          posted={posted}
        />
      )}
    </div>
  );
}
