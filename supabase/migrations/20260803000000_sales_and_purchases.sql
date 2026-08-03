-- =====================================================================
-- الهرم لمواد التعبئة والتغليف — نسخة ٢: المبيعات والمشتريات
--
-- الملف ده بيتشغّل **بعد** 20260802000000_schema.sql. كله جداول
-- جديدة — مفيش سطر واحد بيلمس جداول المرتبات ولا دوالها. النسخة
-- الأولى شغالة عند العميل من شهور، فأي تعديل عليها خطر مالوش لازمة.
--
-- الفكرة في سطرين:
--   العميل  = اللي المصنع بيحصّل منه — وسيط أو صاحب محل مباشر.
--   المورد  = اللي المصنع بيشتري منه الخامات.
-- الاتنين ليهم حساب جاري بنفس منطق حساب العامل: الرصيد = مجموع
-- الحركات، مش عمود متخزّن. الفرق بس في اتجاه الإشارة.
-- =====================================================================


-- =====================================================================
-- ١. المبيعات
-- =====================================================================

-- العميل هنا = اللي المصنع بيتعامل معاه ويحصّل منه: وسيط أو صاحب
-- محل مباشر. محلات الوسيط ملهاش وجود في النظام — بتتكتب في «البيان»
-- على سطر الفاتورة وبس، لأن المصنع مالوش علاقة بيها.
create table customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,
  address text,
  -- في عملاء بياخدوا فاتورة بضريبة وفي عملاء لأ — ده على مستوى
  -- العميل نفسه مش على مستوى المصنع
  is_vat boolean not null default false,
  tax_number text,
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create unique index customers_name_unique on customers (name);
create index idx_customers_active on customers (is_active);

-- الأصناف في جدول مش في الكود، عشان يتزودوا من غير رفع نسخة جديدة
create table product_items (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('شنطة', 'كيس', 'بكر')),
  name text not null,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create unique index product_items_name_unique on product_items (name);

-- ترقيم مسلسل للفواتير والمردودات، كل نوع بسلسلة لوحده
create sequence invoice_number_seq start 1;
create sequence sales_return_number_seq start 1;

create table invoices (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('sale', 'return')),
  number int not null,
  customer_id uuid not null references customers(id),
  invoice_date date not null,
  -- نسبة الضريبة بتتخزن وقت الفاتورة عشان لو النسبة اتغيرت بعدين
  -- الفواتير القديمة تفضل زي ما هي
  vat_rate numeric(5,2) not null default 0,
  notes text,
  subtotal bigint not null default 0,
  vat_amount bigint not null default 0,
  total bigint not null default 0,
  created_by text not null,
  created_at timestamptz not null default now(),
  is_voided boolean not null default false,
  voided_reason text,
  voided_by text,
  voided_at timestamptz,
  constraint invoice_void_requires_reason
    check ((not is_voided) or (voided_reason is not null and length(btrim(voided_reason)) > 0))
);

create unique index invoices_kind_number on invoices (kind, number);
create index idx_invoices_customer on invoices (customer_id);
create index idx_invoices_date on invoices (invoice_date);

create table invoice_items (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references invoices(id) on delete cascade,
  item_id uuid not null references product_items(id),
  -- «البيان» = اسم الطباعة / المحل اللي رايحة له. نص حر عن قصد،
  -- لأنه بيختلف كل مرة وماينفعش يبقى صنف
  description text,
  size text,
  quantity_kg numeric(12,3) not null check (quantity_kg > 0),
  unit_price bigint not null check (unit_price >= 0),
  line_total bigint not null check (line_total >= 0),
  sort_order int not null default 0
);

create index idx_invoice_items_invoice on invoice_items (invoice_id);

-- حساب العميل الجاري — نفس فكرة حساب العامل:
-- موجب = على العميل (مطلوب منه)، سالب = له (دفع زيادة أو مرتجع)
create table customer_ledger (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references customers(id),
  entry_type text not null check (entry_type in
    ('invoice', 'payment', 'return', 'opening_balance', 'adjustment')),
  amount bigint not null,
  entry_date date not null,
  description text,
  invoice_id uuid references invoices(id),
  recorded_by text not null,
  recorded_at timestamptz not null default now(),
  is_voided boolean not null default false,
  voided_reason text,
  voided_by text,
  voided_at timestamptz,
  constraint customer_entry_sign_matches_type check (
    case entry_type
      when 'invoice' then amount > 0      -- بتزوّد اللي عليه
      when 'payment' then amount < 0      -- التحصيل بينقّص
      when 'return'  then amount < 0      -- المرتجع بينقّص
      when 'opening_balance' then true
      when 'adjustment' then true
      else null
    end
  ),
  constraint customer_void_requires_reason
    check ((not is_voided) or (voided_reason is not null and length(btrim(voided_reason)) > 0))
);

create index idx_customer_ledger_customer on customer_ledger (customer_id, entry_date);
create index idx_customer_ledger_active on customer_ledger (customer_id) where not is_voided;
create index idx_customer_ledger_invoice on customer_ledger (invoice_id);

create view customer_balances as
  select c.id, c.name, c.is_active,
         coalesce(sum(l.amount) filter (where not l.is_voided), 0)::bigint as balance,
         min(l.entry_date) filter (where not l.is_voided and l.entry_type = 'invoice')
           as oldest_invoice_date
    from customers c
    left join customer_ledger l on l.customer_id = c.id
   group by c.id, c.name, c.is_active;


-- نفس قاعدة المرتبات: القراءة لأي عضو، الكتابة للمحرّر بس
alter table customers enable row level security;
alter table product_items enable row level security;
alter table invoices enable row level security;
alter table invoice_items enable row level security;
alter table customer_ledger enable row level security;

do $rls$
declare t text;
begin
  foreach t in array array[
    'customers', 'product_items', 'invoices', 'invoice_items', 'customer_ledger'
  ] loop
    execute format('create policy app_user_read on public.%I for select to authenticated using (is_app_user())', t);
    execute format('create policy editor_insert on public.%I for insert to authenticated with check (is_editor())', t);
    execute format('create policy editor_update on public.%I for update to authenticated using (is_editor()) with check (is_editor())', t);
    execute format('create policy editor_delete on public.%I for delete to authenticated using (is_editor())', t);
  end loop;
end $rls$;

-- دفتر العميل append-only زي دفتر العامل: الغلط بيتلغي مش بيتمسح،
-- عشان كشف الحساب يفضل قابل للتصديق قدام الوسيط
create policy no_delete_customer_ledger on customer_ledger
  as restrictive for delete to authenticated using (false);

-- نسبة الضريبة إعداد عام، وبتتفعّل على مستوى العميل
insert into settings (key, value) values ('vat_rate', '14')
on conflict (key) do nothing;

-- الأصناف: الصنف ثابت — النوع والألوان بس. اسم الطباعة نفسه
-- (زي «صيدلية العزبي») بيتكتب في «البيان» على سطر الفاتورة.
insert into product_items (category, name, sort_order) values
  ('شنطة', 'شنطة سادة',            1),
  ('شنطة', 'شنطة مطبوع ١ لون',     2),
  ('شنطة', 'شنطة مطبوع ٢ لون',     3),
  ('شنطة', 'شنطة مطبوع ٣ لون',     4),
  ('شنطة', 'شنطة مطبوع ٤ لون',     5),
  ('شنطة', 'شنطة مطبوع ٥ لون',     6),
  ('شنطة', 'شنطة مطبوع ٦ لون',     7),
  ('كيس',  'كيس سادة',             11),
  ('كيس',  'كيس مطبوع ١ لون',      12),
  ('كيس',  'كيس مطبوع ٢ لون',      13),
  ('كيس',  'كيس مطبوع ٣ لون',      14),
  ('كيس',  'كيس مطبوع ٤ لون',      15),
  ('كيس',  'كيس مطبوع ٥ لون',      16),
  ('كيس',  'كيس مطبوع ٦ لون',      17),
  ('بكر',  'بكر سادة',             21),
  ('بكر',  'بكر مطبوع ١ لون',      22),
  ('بكر',  'بكر مطبوع ٢ لون',      23),
  ('بكر',  'بكر مطبوع ٣ لون',      24),
  ('بكر',  'بكر مطبوع ٤ لون',      25),
  ('بكر',  'بكر مطبوع ٥ لون',      26),
  ('بكر',  'بكر مطبوع ٦ لون',      27)
on conflict (name) do nothing;


-- =====================================================================
-- ٢. المشتريات والموردين
-- =====================================================================

-- نفس بنية المبيعات بالظبط، بس في الاتجاه التاني: المورد بيبقى له
-- فلوس علينا بدل ما يكون عليه.

create table suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,
  address text,
  is_vat boolean not null default false,
  tax_number text,
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create unique index suppliers_name_unique on suppliers (name);
create index idx_suppliers_active on suppliers (is_active);

-- الخامات: أساسية ومساعدة. زي الأصناف — في جدول مش في الكود.
create table material_items (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('خامة', 'خامة مساعدة')),
  name text not null,
  unit text not null default 'كيلو',
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create unique index material_items_name_unique on material_items (name);

create sequence purchase_number_seq start 1;
create sequence purchase_return_number_seq start 1;

create table purchase_invoices (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('purchase', 'return')),
  number int not null,
  supplier_id uuid not null references suppliers(id),
  -- رقم فاتورة المورد نفسه، عشان تقدر تطابق معاه
  supplier_ref text,
  invoice_date date not null,
  vat_rate numeric(5,2) not null default 0,
  notes text,
  subtotal bigint not null default 0,
  vat_amount bigint not null default 0,
  total bigint not null default 0,
  created_by text not null,
  created_at timestamptz not null default now(),
  is_voided boolean not null default false,
  voided_reason text,
  voided_by text,
  voided_at timestamptz,
  constraint purchase_void_requires_reason
    check ((not is_voided) or (voided_reason is not null and length(btrim(voided_reason)) > 0))
);

create unique index purchase_invoices_kind_number on purchase_invoices (kind, number);
create index idx_purchases_supplier on purchase_invoices (supplier_id);
create index idx_purchases_date on purchase_invoices (invoice_date);

create table purchase_items (
  id uuid primary key default gen_random_uuid(),
  purchase_id uuid not null references purchase_invoices(id) on delete cascade,
  material_id uuid not null references material_items(id),
  description text,
  quantity_kg numeric(12,3) not null check (quantity_kg > 0),
  unit_price bigint not null check (unit_price >= 0),
  line_total bigint not null check (line_total >= 0),
  sort_order int not null default 0
);

create index idx_purchase_items_purchase on purchase_items (purchase_id);

-- حساب المورد: موجب = ليه علينا، سالب = دفعناله زيادة
create table supplier_ledger (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references suppliers(id),
  entry_type text not null check (entry_type in
    ('purchase', 'payment', 'return', 'opening_balance', 'adjustment')),
  amount bigint not null,
  entry_date date not null,
  description text,
  purchase_id uuid references purchase_invoices(id),
  recorded_by text not null,
  recorded_at timestamptz not null default now(),
  is_voided boolean not null default false,
  voided_reason text,
  voided_by text,
  voided_at timestamptz,
  constraint supplier_entry_sign_matches_type check (
    case entry_type
      when 'purchase' then amount > 0     -- بتزوّد اللي علينا للمورد
      when 'payment'  then amount < 0     -- الدفع بينقّص
      when 'return'   then amount < 0     -- مرتجع المشتريات بينقّص
      when 'opening_balance' then true
      when 'adjustment' then true
      else null
    end
  ),
  constraint supplier_void_requires_reason
    check ((not is_voided) or (voided_reason is not null and length(btrim(voided_reason)) > 0))
);

create index idx_supplier_ledger_supplier on supplier_ledger (supplier_id, entry_date);
create index idx_supplier_ledger_active on supplier_ledger (supplier_id) where not is_voided;
create index idx_supplier_ledger_purchase on supplier_ledger (purchase_id);

create view supplier_balances as
  select s.id, s.name, s.is_active,
         coalesce(sum(l.amount) filter (where not l.is_voided), 0)::bigint as balance,
         min(l.entry_date) filter (where not l.is_voided and l.entry_type = 'purchase')
           as oldest_purchase_date
    from suppliers s
    left join supplier_ledger l on l.supplier_id = s.id
   group by s.id, s.name, s.is_active;


alter table suppliers enable row level security;
alter table material_items enable row level security;
alter table purchase_invoices enable row level security;
alter table purchase_items enable row level security;
alter table supplier_ledger enable row level security;

do $rls$
declare t text;
begin
  foreach t in array array[
    'suppliers', 'material_items', 'purchase_invoices', 'purchase_items', 'supplier_ledger'
  ] loop
    execute format('create policy app_user_read on public.%I for select to authenticated using (is_app_user())', t);
    execute format('create policy editor_insert on public.%I for insert to authenticated with check (is_editor())', t);
    execute format('create policy editor_update on public.%I for update to authenticated using (is_editor()) with check (is_editor())', t);
    execute format('create policy editor_delete on public.%I for delete to authenticated using (is_editor())', t);
  end loop;
end $rls$;

create policy no_delete_supplier_ledger on supplier_ledger
  as restrictive for delete to authenticated using (false);

-- الخامات زي ما صاحب المصنع قسّمها
insert into material_items (category, name, sort_order) values
  ('خامة',         'خامة بلاستك', 1),
  ('خامة',         'تخريز',       2),
  ('خامة',         'أميا',        3),
  ('خامة مساعدة',  'صبغة',        11),
  ('خامة مساعدة',  'مذيب',        12),
  ('خامة مساعدة',  'أحبار',       13)
on conflict (name) do nothing;


-- =====================================================================
-- ٣. ترقيم المستندات
-- =====================================================================

-- رقم المستند من sequence عشان ماينفعش رقمين يطلعوا زي بعض
-- لو اتعمل فاتورتين في نفس اللحظة.
-- INVOKER عن قصد: الـ RLS المفروض تفضل هي اللي بتحدد مين يكتب،
-- والدالة دي بترجّع رقم بس ومابتكتبش حاجة.
create or replace function next_document_number(p_sequence text)
returns bigint
language plpgsql
set search_path to 'public'
as $$
begin
  if p_sequence not in (
    'invoice_number_seq', 'sales_return_number_seq',
    'purchase_number_seq', 'purchase_return_number_seq'
  ) then
    raise exception 'sequence غير معروف';
  end if;
  return nextval(p_sequence);
end $$;

revoke execute on function next_document_number(text) from public, anon;
grant execute on function next_document_number(text) to authenticated;
grant usage on sequence invoice_number_seq to authenticated;
grant usage on sequence sales_return_number_seq to authenticated;
grant usage on sequence purchase_number_seq to authenticated;
grant usage on sequence purchase_return_number_seq to authenticated;
