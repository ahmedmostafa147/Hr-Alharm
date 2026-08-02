/**
 * شاشات التحميل. الهدف إن الواحد يشوف رد فعل فورًا أول ما يدوس،
 * فما يفضلش يدوس تاني وتالت وهو فاكر إن الدوسة ماخدتش.
 *
 * الشكل بيحاكي الشاشة اللي جاية (عنوان + كروت + جدول) عشان الانتقال
 * ما يبقاش فيه قفزة لما المحتوى الحقيقي يوصل.
 */

export function SkeletonLine({ className = "" }: { className?: string }) {
  return <div className={`skeleton h-4 rounded ${className}`} />;
}

export function SkeletonCards({ n = 4 }: { n?: number }) {
  return (
    <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="card p-4">
          <SkeletonLine className="w-1/2 mb-3" />
          <SkeletonLine className="w-3/4 h-6" />
        </div>
      ))}
    </div>
  );
}

export function SkeletonTable({ rows = 6 }: { rows?: number }) {
  return (
    <div className="card overflow-hidden">
      <div className="px-3 py-2 border-b border-line">
        <SkeletonLine className="w-32" />
      </div>
      <div className="p-3 grid gap-3">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex gap-3 items-center">
            <SkeletonLine className="flex-1" />
            <SkeletonLine className="w-20" />
            <SkeletonLine className="w-24" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** الشكل الافتراضي لأي شاشة */
export function PageSkeleton({
  title,
  cards = 0,
  rows = 6,
}: {
  title: string;
  cards?: number;
  rows?: number;
}) {
  return (
    <div className="grid gap-3" aria-busy="true" aria-live="polite">
      <div className="flex items-center gap-2">
        <h1 className="text-lg font-bold text-muted">{title}</h1>
        <span className="spinner" aria-hidden />
        <span className="sr-only">بيحمّل…</span>
      </div>
      {cards > 0 && <SkeletonCards n={cards} />}
      <SkeletonTable rows={rows} />
    </div>
  );
}
