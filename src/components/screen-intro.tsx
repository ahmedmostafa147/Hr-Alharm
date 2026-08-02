/**
 * شرح ثابت أول كل شاشة.
 *
 * الناس اللي هتستعمل النظام مش محاسبين — لازم كل شاشة تقول بنفسها
 * هي بتعمل إيه، وإيه اللي لازم يتعمل قبلها، وإيه اللي مالوش رجعة.
 * الترتيب مقصود: «إيه ده» الأول، وبعدين الخطوات، وآخر حاجة التحذير
 * عشان يفضل آخر حاجة في العين قبل ما يبدأ يدوس.
 */
export function ScreenIntro({
  title,
  what,
  steps,
  warning,
  children,
}: {
  /** اسم الشاشة */
  title: string;
  /** الشاشة دي بتعمل إيه، بجملة أو اتنين بلغة عادية */
  what: string;
  /** الخطوات بالترتيب — اختياري */
  steps?: string[];
  /** اللي مالوش رجعة أو اللي بيغلط فيه الناس — اختياري */
  warning?: string;
  children?: React.ReactNode;
}) {
  return (
    <section className="no-print card p-4 bg-surface">
      <h1 className="text-[17px] font-bold text-brand mb-1.5">{title}</h1>
      <p className="text-[14px] leading-relaxed">{what}</p>

      {steps && steps.length > 0 && (
        <ol className="mt-3 grid gap-1.5">
          {steps.map((s, i) => (
            <li key={i} className="flex gap-2.5 text-[14px] leading-relaxed">
              <span className="num shrink-0 w-5 h-5 rounded-full bg-brand text-white text-[12px] grid place-items-center mt-0.5">
                {i + 1}
              </span>
              <span>{s}</span>
            </li>
          ))}
        </ol>
      )}

      {warning && (
        <p className="mt-3 text-[13px] leading-relaxed border-s-2 border-negative ps-2.5">
          <strong className="neg">خد بالك:</strong> {warning}
        </p>
      )}

      {children}
    </section>
  );
}

/** توضيح صغير جوه الشاشة، جنب حاجة معيّنة */
export function Hint({ children }: { children: React.ReactNode }) {
  return (
    <p className="no-print text-[13px] text-muted leading-relaxed">
      {children}
    </p>
  );
}
