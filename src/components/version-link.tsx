"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CURRENT_VERSION } from "@/lib/changelog";
import { SEEN_KEY } from "@/app/(app)/updates/seen-marker";

/**
 * رقم النسخة في القايمة، وجنبه نقطة لو نزل تحديث المستخدم لسه ماشفهوش.
 *
 * بيتخزن في المتصفح مش في الداتابيز — ده تفضيل شخصي لكل جهاز،
 * مش بيانات شغل تستاهل صف في جدول.
 */
export function VersionLink({ compact = false }: { compact?: boolean }) {
  const [unseen, setUnseen] = useState(false);

  useEffect(() => {
    const check = () => {
      try {
        setUnseen(localStorage.getItem(SEEN_KEY) !== CURRENT_VERSION);
      } catch {
        setUnseen(false);
      }
    };
    check();
    window.addEventListener("alharm:version-seen", check);
    return () => window.removeEventListener("alharm:version-seen", check);
  }, []);

  return (
    <Link
      href="/updates"
      className={`flex items-center gap-1.5 text-[12px] text-muted hover:text-ink ${
        compact ? "" : "justify-center"
      }`}
    >
      <span>
        نسخة <span className="num">{CURRENT_VERSION}</span>
      </span>
      {unseen && (
        <>
          <span
            aria-hidden
            className="w-1.5 h-1.5 rounded-full bg-negative shrink-0"
          />
          <span className="sr-only">في تحديث جديد ماشفتهوش</span>
        </>
      )}
    </Link>
  );
}
