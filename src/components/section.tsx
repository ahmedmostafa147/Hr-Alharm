/**
 * كارت بعنوان — الشكل الموحّد لأي قسم في الشاشة.
 *
 * قبل كده كل قسم كان بيتكتب بإيده بـ p-3 مرة وp-4 مرة وعنوان بمقاس
 * مرة ومن غير عنوان مرة، فالشاشة كانت باينة كأنها كروت مرصوصة جنب
 * بعض مش أقسام ليها ترتيب.
 */
export function Section({
  title,
  hint,
  actions,
  children,
  flush = false,
  tone = "plain",
  className = "",
}: {
  title?: string;
  /** سطر صغير تحت العنوان يشرح القسم */
  hint?: string;
  /** أزرار على يسار العنوان */
  actions?: React.ReactNode;
  children: React.ReactNode;
  /** للجداول: المحتوى يلزق بحواف الكارت من غير حشو */
  flush?: boolean;
  tone?: "plain" | "warn" | "danger";
  className?: string;
}) {
  const toneClass =
    tone === "danger"
      ? "border-negative"
      : tone === "warn"
        ? "border-gold/50 bg-surface"
        : "";

  return (
    <section className={`card overflow-hidden ${toneClass} ${className}`}>
      {(title || actions) && (
        <div className="flex items-start justify-between gap-3 px-4 py-3 border-b border-line">
          <div className="min-w-0">
            {title && (
              <h2 className="text-[14px] font-semibold leading-tight">
                {title}
              </h2>
            )}
            {hint && (
              <p className="text-[12px] text-muted mt-1 leading-relaxed">
                {hint}
              </p>
            )}
          </div>
          {actions && (
            <div className="flex gap-2 flex-wrap shrink-0">{actions}</div>
          )}
        </div>
      )}
      <div className={flush ? "" : "p-4"}>{children}</div>
    </section>
  );
}

/**
 * رقم كبير بعنوانه — الوحدة اللي الشاشة الرئيسية مبنية منها.
 *
 * الرقم هو البطل، فالعنوان صغير فوقه والشرح صغير تحته، والرقم نفسه
 * بمقاس واحد في كل الشاشة عشان العين تعرف تقارن.
 */
export function Stat({
  label,
  value,
  hint,
  tone = "plain",
  action,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  tone?: "plain" | "positive" | "negative";
  action?: React.ReactNode;
}) {
  const toneClass =
    tone === "negative" ? "neg" : tone === "positive" ? "pos" : "";

  return (
    <div className="card p-4 flex flex-col gap-1 h-full">
      <h3 className="text-[13px] font-semibold text-muted">{label}</h3>
      <div className={`text-[22px] font-bold leading-tight ${toneClass}`}>
        {value}
      </div>
      {/*
        الشرح لازق تحت الرقم على طول. لو اتساب يتزحلق لتحت الكارت
        (mt-auto)، الكارت اللي جنبه لو أطول بيفضل في فراغ كبير بين
        الرقم وشرحه والكارت يبان مقطوع.
      */}
      {hint && (
        <p className="text-[12px] text-muted leading-relaxed">{hint}</p>
      )}
      {/* الزرار لوحده هو اللي بينزل تحت عشان الأزرار تترص على خط واحد */}
      {action && <div className="mt-auto pt-3">{action}</div>}
    </div>
  );
}
