"use client";

import { useEffect, useRef } from "react";

/**
 * شرح ثابت أول كل شاشة.
 *
 * الناس اللي هتستعمل النظام مش محاسبين — لازم كل شاشة تقول بنفسها
 * هي بتعمل إيه، وإيه اللي لازم يتعمل قبلها، وإيه اللي مالوش رجعة.
 * الترتيب مقصود: «إيه ده» الأول، وبعدين الخطوات، وآخر حاجة التحذير
 * عشان يفضل آخر حاجة في العين قبل ما يبدأ يدوس.
 *
 * بيتقفل ويفضل مقفول: أول مرة الشرح مفتوح، وبعد ما الواحد يتعلم
 * الشاشة يقفله ويفضل مقفول في الزيارات الجاية. من غير كده الشرح
 * بياخد نص الشاشة كل يوم لواحد حافظها من شهور.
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
  const ref = useRef<HTMLDetailsElement>(null);
  const key = `intro:${title}`;

  // بنغيّر خاصية الـ DOM نفسها مش state — عشان الحالة المحفوظة تتطبّق
  // من غير ما الصفحة ترسم مرتين
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    try {
      if (localStorage.getItem(key) === "closed") el.open = false;
    } catch {
      // المتصفح ممكن يكون قافل التخزين — الشرح يفضل مفتوح وخلاص
    }
  }, [key]);

  const remember = () => {
    try {
      localStorage.setItem(key, ref.current?.open ? "open" : "closed");
    } catch {
      // مش مشكلة، بس مش هيفتكر المرة الجاية
    }
  };

  return (
    <details
      ref={ref}
      open
      onToggle={remember}
      className="no-print card bg-surface group"
    >
      <summary className="flex items-center gap-2 px-4 py-2.5 cursor-pointer list-none select-none">
        {/*
          السهم بيتلف ٩٠ درجة لما يتفتح. من غير مقلوب أفقيًا — الاتنين
          مع بعض بيطلعوا لفة بالعكس والسهم يبان طالع فوق وهو مفتوح.
        */}
        <span
          aria-hidden
          className="text-muted text-[10px] leading-none transition-transform group-open:rotate-90"
        >
          ▶
        </span>
        <span className="text-[13px] font-semibold text-brand">
          إيه الشاشة دي؟
        </span>
      </summary>

      <div className="px-4 pb-4 pt-0 grid gap-3">
        <p className="text-[14px] leading-relaxed">{what}</p>

        {steps && steps.length > 0 && (
          <ol className="grid gap-1.5">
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
          <p className="text-[13px] leading-relaxed border-s-2 border-negative ps-2.5">
            <strong className="neg">خد بالك:</strong> {warning}
          </p>
        )}

        {children}
      </div>
    </details>
  );
}

/** توضيح صغير جوه الشاشة، جنب حاجة معيّنة */
export function Hint({ children }: { children: React.ReactNode }) {
  return (
    <p className="no-print text-[13px] text-muted leading-relaxed">{children}</p>
  );
}
