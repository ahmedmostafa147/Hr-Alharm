import { ScreenIntro } from "@/components/screen-intro";
import { ViewerNote } from "@/components/viewer-note";
import { Section } from "@/components/section";
import { BtnLink } from "@/components/btn-link";
import { requireUser } from "@/lib/supabase/server";
import { loadSettings } from "@/lib/settings";
import { SettingsForm } from "./settings-form";

export const dynamic = "force-dynamic";

const OPENING = [
  { href: "/setup", label: "العمال" },
  { href: "/setup/customers", label: "العملاء" },
  { href: "/setup/suppliers", label: "الموردين" },
  { href: "/setup/stock", label: "المخزن" },
];

export default async function SettingsPage() {
  const { supabase, isEditor } = await requireUser();
  const settings = await loadSettings(supabase);

  return (
    <div className="grid gap-4 max-w-4xl">
      <ScreenIntro
        title="الإعدادات"
        what="القواعد اللي النظام بيحسب وبيحذّر بيها: المرتب مقسوم على كام يوم، خصم الغياب، سقف السلفة، أيام الراحة، والهالك والتفاوت المسموحين في التشغيل."
        warning="أي تعديل هنا بيأثر على الحسابات الجاية بس. الشهور اللي اتقفلت أرقامها متسجّلة snapshot ومش هتتغيّر."
      />

      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h1 className="text-lg font-bold">الإعدادات</h1>
        <BtnLink href="/settings/components" className="text-[14px]">
          مكوّنات المرتب
        </BtnLink>
      </div>

      <Section
        title="الأرصدة الافتتاحية"
        hint="اللي كان في دفترك القديم قبل ما تستخدم النظام. كل قسم بيتدخل مرة واحدة بس."
      >
        <div className="flex gap-2 flex-wrap">
          {OPENING.map((o) => (
            <BtnLink key={o.href} href={o.href} className="text-[14px]">
              {o.label}
            </BtnLink>
          ))}
        </div>
      </Section>

      {isEditor ? (
        <SettingsForm settings={settings} />
      ) : (
        <Section>
          <ViewerNote what="تعديل الإعدادات" />
        </Section>
      )}
    </div>
  );
}
