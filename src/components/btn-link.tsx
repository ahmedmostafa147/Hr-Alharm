"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { LinkHint } from "./link-hint";

/**
 * لينك على شكل زرار، بنقطة بتنوّر وهو بيحمّل.
 *
 * كل شاشات النظام ديناميكية، فالدوسة على لينك جوه الصفحة ممكن تفضل
 * ثانية من غير أي رد فعل — والناس بتدوس تاني وتالت وهي فاكرة إن
 * الدوسة ماخدتش. القايمة الجنبية كان عندها المؤشر ده من الأول،
 * ولينكات الصفحات لأ، وده اللي كان مخلّي الانتقال حاسس إنه واقف.
 *
 * بيتاخد مكان <Link> بالظبط عشان ينفع يتحط في أي مكان من غير ما
 * باقي الخصائص تتكتب من الأول.
 */
export function BtnLink({
  children,
  className = "",
  variant,
  ...rest
}: ComponentProps<typeof Link> & {
  variant?: "primary" | "danger";
}) {
  const variantClass =
    variant === "primary"
      ? "btn-primary"
      : variant === "danger"
        ? "btn-danger"
        : "";

  // `btn` متضافة هنا عشان اللي بيستعمل الكومبوننت ما يفتكرهاش،
  // ولو الكلاس اتكتب برضه في className مافيش ضرر — نفس الكلاس.
  return (
    <Link
      {...rest}
      className={`btn inline-flex items-center ${variantClass} ${className}`}
    >
      {children}
      <LinkHint />
    </Link>
  );
}
