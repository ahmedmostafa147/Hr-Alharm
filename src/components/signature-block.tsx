/**
 * مكان التوقيع/البصمة على المستندات المطبوعة.
 *
 * ده اللي بيحمي المصنع من خلاف على فلوس — سواء مستحقات عامل أو
 * مديونية عميل. اسم الموقّع لازم يتغيّر حسب المستند: «العامل» على
 * كشف حساب عامل، و«العميل» على فاتورة أو كشف حساب عميل. لو اتساب
 * «العامل» على ورقة رايحة لوسيط، الورقة تبان غلط قدامه.
 */
export function SignatureBlock({
  note = "استلمت كشف الحساب ده ووافقت على الأرقام اللي فيه.",
  signer = "العامل",
}: {
  note?: string;
  /** مين بيوقّع: العامل ولا العميل ولا المورد */
  signer?: "العامل" | "العميل" | "المورد";
}) {
  return (
    <div className="avoid-break mt-8 pt-4 border-t border-line grid gap-6 sm:grid-cols-2">
      <div>
        <p className="text-[13px] text-muted mb-6">{note}</p>
        <div className="border-b border-ink w-64 mb-1" />
        <p className="text-[13px]">توقيع / بصمة {signer}</p>
      </div>
      <div className="self-end">
        <div className="border-b border-ink w-64 mb-1" />
        <p className="text-[13px]">توقيع المسؤول</p>
      </div>
    </div>
  );
}
