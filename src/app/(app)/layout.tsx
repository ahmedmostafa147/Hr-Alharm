import { Nav } from "@/components/nav";
import { requireUser } from "@/lib/supabase/server";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // الـ proxy بيعمل فحص مبدئي — ده التحقق الحقيقي
  const { supabase, user } = await requireUser();

  // ده الوحيد اللي بنتجاهل خطأه عن قصد: الاسم المعروض في القايمة بس.
  // لو وقع بيبان الإيميل بدل الاسم — مايستاهلش نوقّع كل الشاشات عشانه،
  // والتحقق الحقيقي من الصلاحية عمله requireUser فوق.
  const { data: member } = await supabase
    .from("app_users")
    .select("display_name")
    .eq("user_id", user.id)
    .maybeSingle();

  return (
    <div className="min-h-screen flex flex-col">
      <Nav userName={member?.display_name ?? user.email ?? ""} />
      {/* المسافة التحت عشان شريط الموبايل ما يغطّيش آخر الصفحة */}
      <main className="flex-1 mx-auto max-w-[1400px] w-full px-3 py-4 pb-[calc(4.5rem+env(safe-area-inset-bottom))] sm:pb-4 print:pb-0">
        {children}
      </main>
    </div>
  );
}
