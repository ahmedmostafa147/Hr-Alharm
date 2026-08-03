import { requireUser } from "@/lib/supabase/server";
import { ScreenIntro } from "@/components/screen-intro";
import { RELEASES, CURRENT_VERSION } from "@/lib/changelog";
import { formatDate } from "@/lib/dates";
import { SeenMarker } from "./seen-marker";

export const dynamic = "force-dynamic";

export default async function UpdatesPage() {
  await requireUser();

  return (
    <div className="grid gap-3 max-w-2xl">
      <SeenMarker version={CURRENT_VERSION} />

      <ScreenIntro
        title="التحديثات"
        what="كل مرة بينزل تحديث على النظام، بيتكتب هنا برقمه وتاريخه وإيه اللي اتغيّر بالظبط — عشان تعرف إيه الجديد وتقدر تتابع."
      />

      <p className="text-[13px] text-muted">
        النسخة الحالية:{" "}
        <span className="num font-semibold text-ink">{CURRENT_VERSION}</span>
      </p>

      <ol className="grid gap-3">
        {RELEASES.map((r, i) => (
          <li key={r.version} className="card p-4">
            <div className="flex items-baseline gap-2 flex-wrap mb-2">
              <span
                className={`num text-[13px] font-bold px-2 py-0.5 rounded ${
                  i === 0 ? "bg-accent text-white" : "bg-surface text-muted"
                }`}
              >
                {r.version}
              </span>
              <h2 className="text-[16px] font-bold">{r.title}</h2>
              <span className="num text-[12px] text-muted ms-auto">
                {formatDate(r.date)}
              </span>
            </div>

            <ul className="grid gap-1.5">
              {r.changes.map((c, ci) => (
                <li key={ci} className="flex gap-2 text-[14px] leading-relaxed">
                  <span aria-hidden className="text-muted shrink-0">
                    •
                  </span>
                  <span>{c}</span>
                </li>
              ))}
            </ul>

            {r.note && (
              <p className="mt-3 text-[13px] leading-relaxed border-s-2 border-gold ps-2.5 text-muted">
                {r.note}
              </p>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
