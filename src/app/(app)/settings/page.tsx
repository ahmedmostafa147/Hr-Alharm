import Link from "next/link";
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
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h1 className="text-lg font-bold">الإعدادات</h1>
        <div className="flex gap-2">
          <Link href="/settings/components" className="btn text-[14px]">
            مكوّنات المرتب
          </Link>
          <Link href="/setup" className="btn text-[14px]">
            الأرصدة الافتتاحية
          </Link>
        </div>
      </div>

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
