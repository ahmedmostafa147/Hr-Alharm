import { Nav } from "@/components/nav";
import { requireUser } from "@/lib/supabase/server";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // الـ proxy بيعمل فحص مبدئي — ده التحقق الحقيقي
  const { displayName, isEditor } = await requireUser();

  return (
    // على الكمبيوتر: قايمة جنبية + محتوى. على الموبايل: عمود واحد،
    // القايمة بتبقى شريط فوق وشريط تحت.
    <div className="min-h-screen lg:flex">
      <Nav userName={displayName} isEditor={isEditor} />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* المسافة التحت عشان شريط الموبايل ما يغطّيش آخر الصفحة */}
        <main className="flex-1 mx-auto max-w-[1400px] w-full px-3 sm:px-5 lg:px-8 py-4 lg:py-6 pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:pb-8 print:px-0 print:py-0 print:pb-0">
          {!isEditor && (
            <div className="no-print card bg-surface border-gold/40 px-3 py-2.5 mb-4 flex items-start gap-2">
              <span aria-hidden className="text-gold text-[15px] leading-none">
                ●
              </span>
              <p className="text-[13px] leading-relaxed">
                <strong>وضع الاطلاع.</strong> تقدر تشوف وتطبع أي حاجة، بس
                مايظهرلكش أزرار التعديل — التسجيل والتعديل عند صاحب صلاحية
                التعديل.
              </p>
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
