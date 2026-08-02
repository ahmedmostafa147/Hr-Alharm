/**
 * تصدير CSV يفتح في Excel عربي مظبوط.
 *
 * الحتة المهمة هي الـ BOM: من غيره Excel بيفتح الملف بترميز الويندوز
 * المحلي والعربي بيطلع طلاسم. ده مش تفصيلة — ده الفرق بين ملف شغال
 * وملف مش نافع.
 *
 * والفاصلة: Excel العربي غالبًا بيستنى فاصلة منقوطة مش فاصلة، فبنبدأ
 * الملف بـ sep=; عشان يفتح صح من غير ما حد يعمل import يدوي.
 */

const BOM = "﻿";

function cell(v: string | number | null | undefined): string {
  if (v === null || v === undefined) return "";
  const s = String(v);
  // الاقتباس لازم لو فيه فاصلة منقوطة أو علامة اقتباس أو سطر جديد
  if (/[;"\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function toCSV(
  headers: string[],
  rows: (string | number | null | undefined)[][],
): string {
  const lines = [
    "sep=;",
    headers.map(cell).join(";"),
    ...rows.map((r) => r.map(cell).join(";")),
  ];
  return BOM + lines.join("\r\n");
}

/** رد جاهز للتنزيل باسم ملف عربي */
export function csvResponse(filename: string, body: string): Response {
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      // اسم عربي محتاج filename* بترميز UTF-8، وfilename عادي كاحتياطي
      "Content-Disposition": `attachment; filename="export.csv"; filename*=UTF-8''${encodeURIComponent(
        filename,
      )}`,
      "Cache-Control": "no-store",
    },
  });
}

/** المبلغ بالقرش → نص بالجنيه ينفع Excel يحسب عليه */
export function csvMoney(piastres: string | number | bigint | null): string {
  const v = BigInt(piastres ?? 0);
  const neg = v < 0n;
  const abs = neg ? -v : v;
  return `${neg ? "-" : ""}${abs / 100n}.${String(abs % 100n).padStart(2, "0")}`;
}
