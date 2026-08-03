import { BtnLink } from "@/components/btn-link";
import { requireUser } from "@/lib/supabase/server";
import { orThrow } from "@/lib/db";
import { loadSettings } from "@/lib/settings";
import { ViewerNote } from "@/components/viewer-note";
import { ScreenIntro } from "@/components/screen-intro";
import { InvoiceForm } from "../invoice-form";
import { todayISO } from "@/lib/dates";

export const dynamic = "force-dynamic";

export default async function NewInvoicePage(props: {
  searchParams: Promise<{
    customer?: string;
    item?: string;
    qty?: string;
    price?: string;
    desc?: string;
    order?: string;
  }>;
}) {
  const {
    customer,
    item,
    qty,
    price,
    desc,
    order: workOrderId,
  } = await props.searchParams;
  const { supabase, isEditor } = await requireUser();
  const settings = await loadSettings(supabase);

  const customers =
    orThrow(
      await supabase
        .from("customers")
        .select("id, name, is_vat")
        .eq("is_active", true)
        .order("name"),
      "العملاء",
    ) ?? [];

  const items =
    orThrow(
      await supabase
        .from("product_items")
        .select("id, name, category")
        .eq("is_active", true)
        .order("sort_order"),
      "الأصناف",
    ) ?? [];

  return (
    <div className="grid gap-3">
      <ScreenIntro
        title="فاتورة جديدة"
        what="اختار العميل، وضيف سطر لكل صنف. الكمية بالكيلو والسعر بتكتبه أنت لأنه بيختلف."
        steps={[
          "اختار العميل — الضريبة بتتحدد منه لوحدها.",
          "لكل سطر: اختار الصنف، واكتب البيان (اسم الطباعة أو المحل)، والكمية والسعر.",
          "الإجمالي بيتحسب قدامك. لما تطمن، احفظ.",
        ]}
        warning="بمجرد ما تحفظ، الفاتورة بتتقيد في حساب العميل على طول. لو غلطت، الغيها بسبب — مش بتتمسح."
      />

      <div className="flex items-center gap-2">
        <BtnLink href="/invoices" className="text-[14px]">
          رجوع
        </BtnLink>
        <h1 className="text-lg font-bold">فاتورة جديدة</h1>
      </div>

      {!isEditor ? (
        <div className="card">
          <ViewerNote what="إصدار فاتورة" />
        </div>
      ) : customers.length === 0 ? (
        <div className="card p-6 text-center text-[14px]">
          <p className="text-muted mb-3">لازم تضيف عميل الأول.</p>
          <BtnLink variant="primary" href="/customers/new" className="text-[14px]">
            إضافة عميل
          </BtnLink>
        </div>
      ) : (
        <InvoiceForm
          customers={customers}
          items={items}
          today={todayISO()}
          vatRate={settings.vat_rate ?? "14"}
          defaultCustomer={customer}
          defaultLine={
            item
              ? {
                  itemId: item,
                  desc: desc ?? "",
                  qty: qty ?? "",
                  price: price ?? "",
                }
              : undefined
          }
          workOrderId={workOrderId}
        />
      )}
    </div>
  );
}
