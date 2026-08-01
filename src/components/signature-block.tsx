/**
 * مكان توقيع/بصمة العامل.
 *
 * ده اللي بيحمي المصنع من خلاف على الفلوس المحتجزة — الـ spec بيصنّفه
 * خطر «عالي»، والتصرف المطلوب كشف حساب مطبوع العامل يوقّع/يبصم عليه.
 */
export function SignatureBlock({
  note = "استلمت كشف الحساب ده ووافقت على الأرقام اللي فيه.",
}: {
  note?: string;
}) {
  return (
    <div className="avoid-break mt-8 pt-4 border-t border-line grid gap-6 sm:grid-cols-2">
      <div>
        <p className="text-[13px] text-muted mb-6">{note}</p>
        <div className="border-b border-ink w-64 mb-1" />
        <p className="text-[13px]">توقيع / بصمة العامل</p>
      </div>
      <div className="self-end">
        <div className="border-b border-ink w-64 mb-1" />
        <p className="text-[13px]">توقيع المسؤول</p>
      </div>
    </div>
  );
}
