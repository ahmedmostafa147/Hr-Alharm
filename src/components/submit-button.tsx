"use client";

import { useFormStatus } from "react-dom";

/**
 * زرار الحفظ. بيتقفل وبيوري إنه شغّال وهو بيبعت.
 *
 * من غير المؤشر ده، الحفظ اللي بياخد ثانيتين بيبان كأنه ماحصلش،
 * فالواحد يدوس تاني — وفي شاشة زي الأرصدة الافتتاحية الدوسة التانية
 * دي ممكن تسجّل الأرقام مرتين.
 */
export function SubmitButton({
  children,
  pendingText,
  disabled = false,
  className = "btn btn-primary",
}: {
  children: React.ReactNode;
  pendingText?: string;
  disabled?: boolean;
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className={`${className} inline-flex items-center gap-2`}
      disabled={pending || disabled}
      aria-busy={pending}
    >
      {pending && <span className="spinner" aria-hidden />}
      {pending ? (pendingText ?? "جاري الحفظ…") : children}
    </button>
  );
}
