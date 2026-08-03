import { BtnLink } from "@/components/btn-link";
import { requireUser } from "@/lib/supabase/server";
import { ViewerNote } from "@/components/viewer-note";
import { SupplierForm } from "../supplier-form";

export const dynamic = "force-dynamic";

export default async function NewSupplierPage() {
  const { isEditor } = await requireUser();

  return (
    <div className="grid gap-3 max-w-xl">
      <div className="flex items-center gap-2">
        <BtnLink href="/suppliers" className="text-[14px]">
          رجوع
        </BtnLink>
        <h1 className="text-lg font-bold">مورد جديد</h1>
      </div>

      <div className="card p-4">
        {isEditor ? (
          <SupplierForm mode="create" />
        ) : (
          <ViewerNote what="إضافة مورد" />
        )}
      </div>

      <p className="text-[13px] text-muted">
        المورد هو اللي بتشتري منه الخامات — بلاستك، تخريز، أميا، صبغة، مذيب،
        أحبار. اللي علينا له بيتحسب من فواتير الشراء والدفعات.
      </p>
    </div>
  );
}
