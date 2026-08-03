import { BtnLink } from "@/components/btn-link";
import { requireUser } from "@/lib/supabase/server";
import { ViewerNote } from "@/components/viewer-note";
import { CustomerForm } from "../customer-form";

export const dynamic = "force-dynamic";

export default async function NewCustomerPage() {
  const { isEditor } = await requireUser();

  return (
    <div className="grid gap-3 max-w-xl">
      <div className="flex items-center gap-2">
        <BtnLink href="/customers" className="text-[14px]">
          رجوع
        </BtnLink>
        <h1 className="text-lg font-bold">عميل جديد</h1>
      </div>

      <div className="card p-4">
        {isEditor ? (
          <CustomerForm mode="create" />
        ) : (
          <ViewerNote what="إضافة عميل" />
        )}
      </div>

      <p className="text-[13px] text-muted">
        العميل هنا هو اللي بتحصّل منه — وسيط أو صاحب محل بيتعامل معاك مباشرة. لو
        وسيط، محلاته مش بتتسجّل هنا: بتتكتب في بيان سطر الفاتورة.
      </p>
    </div>
  );
}
