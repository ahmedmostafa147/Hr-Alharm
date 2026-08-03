-- المصنعية كانت بتتسجل على الأمر (سعر الكيلو) وبتتحاسب في فاتورة
-- منفصلة، من غير أي رابط بين الاتنين. يعني مافيش طريقة تعرف الأمر
-- ده اتحاسب عليه ولا لأ غير إن حد يفتكر — فأمر يتحاسب مرتين وأمر
-- يعدّي من غير فاتورة.
alter table work_orders
  add column tolling_invoice_id uuid references invoices(id),
  add column tolling_purchase_id uuid references purchase_invoices(id);

comment on column work_orders.tolling_invoice_id is
  'فاتورة المصنعية للعميل في التصنيع للغير';
comment on column work_orders.tolling_purchase_id is
  'فاتورة المصنعية من المورد في التصنيع عند الغير';

create index idx_work_orders_tolling_invoice on work_orders (tolling_invoice_id)
  where tolling_invoice_id is not null;
create index idx_work_orders_tolling_purchase on work_orders (tolling_purchase_id)
  where tolling_purchase_id is not null;
