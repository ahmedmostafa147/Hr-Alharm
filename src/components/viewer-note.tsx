/**
 * بديل الفورم للمشاهد. مقصود إنه يقول «مش هنا» بوضوح بدل ما نسيب
 * فورم شغّال يرفض عند الحفظ — أسوأ حاجة إن حد يقعد يملا بيانات
 * ويكتشف بعدين إنه مايقدرش يحفظها.
 */
export function ViewerNote({ what }: { what: string }) {
  return (
    <div className="p-4 text-center">
      <p className="text-[14px] font-medium mb-1">{what} مش متاح لحسابك</p>
      <p className="text-[13px] text-muted">
        حسابك للاطلاع بس — تقدر تشوف وتطبع كل حاجة، والتسجيل والتعديل عند صاحب
        صلاحية التعديل.
      </p>
    </div>
  );
}
