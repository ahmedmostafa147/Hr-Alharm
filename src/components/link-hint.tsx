"use client";

import { useLinkStatus } from "next/link";

/**
 * نقطة بتنوّر جنب اللينك وهو بيحمّل.
 *
 * لازم تكون جوه <Link>. شاشات النظام كلها ديناميكية (بيانات لحظية
 * من الداتابيز)، فساعات الـ prefetch مايكونش خلص والدوسة تفضل
 * ثانية من غير رد فعل — واللي بيحصل ساعتها إن الواحد يدوس تاني وتالت.
 *
 * المساحة محجوزة دايمًا والظهور متأخر 100ms عشان الانتقال السريع
 * مايعملش رفرفة (شكل الأنيميشن في globals.css).
 */
export function LinkHint() {
  const { pending } = useLinkStatus();
  return (
    <span aria-hidden className={`link-hint ${pending ? "is-pending" : ""}`} />
  );
}
