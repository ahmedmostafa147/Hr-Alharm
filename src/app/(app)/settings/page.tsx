import Link from "next/link";
import { ScreenIntro } from "@/components/screen-intro";
import { ViewerNote } from "@/components/viewer-note";
import { requireUser } from "@/lib/supabase/server";
import { loadSettings } from "@/lib/settings";
import { SettingsForm } from "./settings-form";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const { supabase, isEditor } = await requireUser();
  const settings = await loadSettings(supabase);

  return (
    <div className="grid gap-4 max-w-2xl">
      <ScreenIntro
        title="الإعدادات"
        what="القواعد اللي النظام بيحسب وبيحذّر بيها: المرتب مقسوم على كام يوم، خصم الغياب، سقف السلفة، أيام الراحة، والهالك والتفاوت المسموحين في التشغيل."
        warning="أي تعديل هنا بيأثر على الحسابات الجاية بس. الشهور اللي اتقفلت أرقامها متسجّلة زي ما هي ومش هتتغيّر."
      />
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h1 className="text-lg font-bold">الإعدادات</h1>
        <div className="flex gap-2">
          <Link href="/settings/components" className="btn text-[14px]">
            مكوّنات المرتب
          </Link>
        </div>
      </div>

      <section className="card p-4">
        <h2 className="text-[14px] font-semibold mb-1">الأرصدة الافتتاحية</h2>
        <p className="text-[13px] text-muted mb-3">
          اللي كان في دفترك القديم قبل ما تستخدم النظام. كل قسم بيتدخل مرة
          واحدة بس.
        </p>
        <div className="flex gap-2 flex-wrap">
          <Link href="/setup" className="btn text-[14px]">
            العمال
          </Link>
          <Link href="/setup/customers" className="btn text-[14px]">
            العملاء
          </Link>
          <Link href="/setup/suppliers" className="btn text-[14px]">
            الموردين
          </Link>
          <Link href="/setup/stock" className="btn text-[14px]">
            المخزن
          </Link>
        </div>
      </section>

      <div className="card p-4">
        {isEditor ? (
          <SettingsForm settings={settings} />
        ) : (
          <ViewerNote what="تعديل الإعدادات" />
        )}
      </div>

      <p className="text-[13px] text-muted">
        تغيير الإعدادات دي بيأثر على الحسابات الجاية بس. الشهور المقفولة أرقامها
        متسجلة snapshot ومش هتتغير.
      </p>
    </div>
  );
}
