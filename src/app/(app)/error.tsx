"use client";

import { useEffect } from "react";
import Link from "next/link";

/**
 * الشاشة دي بتظهر لما تحميل بيانات يقع. الرسالة مقصود إنها تقول
 * «ماتعتمدش على اللي شفته» — لأن البديل (إن الشاشة تكمّل بأصفار)
 * هو اللي بيخلي حد يصرف مرتب غلط.
 */
export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="grid place-items-center py-10 px-3">
      <div className="card p-6 max-w-md w-full text-center">
        <h1 className="text-[18px] font-bold text-negative mb-2">
          الشاشة دي ماحمّلتش
        </h1>
        <p className="text-[14px] text-muted mb-1">
          حصلت مشكلة وإحنا بنجيب البيانات، فوقفنا بدل ما نعرضلك أرقام ناقصة.
        </p>
        <p className="text-[13px] text-muted mb-5">
          <strong>ماتعتمدش على أي رقم شفته قبل الرسالة دي</strong> — اعمل تحديث
          واتأكد. لو فضلت تظهر، اتأكد من النت.
        </p>

        <div className="flex gap-2 justify-center">
          <button onClick={reset} className="btn btn-primary">
            جرّب تاني
          </button>
          <Link href="/" className="btn">
            الرئيسية
          </Link>
        </div>

        {error.digest && (
          <p className="text-[11px] text-muted mt-4 num">
            رقم العطل: {error.digest}
          </p>
        )}
      </div>
    </div>
  );
}
