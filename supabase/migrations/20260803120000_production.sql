-- =====================================================================
-- الهرم لمواد التعبئة والتغليف — نسخة ٣: التشغيل والإنتاج والمخزن
--
-- بيتشغّل بعد 20260803000000_sales_and_purchases.sql.
-- كله جداول جديدة — مفيش سطر بيلمس المرتبات ولا المبيعات ولا
-- المشتريات، غير إضافة قيم لقايمة فئات الأصناف والخامات (الهالك
-- والمصنعية والخدمة) وهي إضافة مش تغيير.
--
-- الشغل زي ما صاحب المصنع وصفه بالحرف:
--   أمر تشغيل بيتكتب للفني: «٦٠٠ كيلو شنطة بمواصفات كذا»
--   الفني بيسحب الخامات حسب الخلطة المكتوبة على الأمر
--   المراحل: فيلم → مطبعة (لو هيتطبع) → مقص
--   ولو مفيش طباعة: فيلم → مقص على طول. أو البكر يتباع زي ما هو.
--   التام بيدخل المخزن، **والفاتورة بتطلع من المخزن مش من الأمر**.
-- =====================================================================


-- =====================================================================
-- ١. المكن
-- =====================================================================
create table machines (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  stage text not null check (stage in ('film', 'print', 'cut')),
  notes text,
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create unique index machines_name_unique on machines (name);

-- المصنع: ٢ فيلم (واحدة أكبر من التانية) و٢ مطبعة و٤ مقص
insert into machines (name, stage, sort_order) values
  ('فيلم ١ (الكبيرة)', 'film',  1),
  ('فيلم ٢',           'film',  2),
  ('مطبعة ١',          'print', 11),
  ('مطبعة ٢',          'print', 12),
  ('مقص ١',            'cut',   21),
  ('مقص ٢',            'cut',   22),
  ('مقص ٣',            'cut',   23),
  ('مقص ٤',            'cut',   24)
on conflict (name) do nothing;


-- =====================================================================
-- ٢. أصناف الهالك والمصنعية
-- =====================================================================
-- الهالك مش ضايع: الزنبة ومكان اليد المفرّغ إما يتباعوا بفاتورة بيع
-- عادية، أو يروحوا عند حد تاني يعيد تصنيعهم بمصنعية ويرجعوا **خامة**.
-- وفي شغل بيتعمل لحساب الغير بمصنعية على الكيلو.
--
-- الاتنين بيتحطوا في product_items عشان يتباعوا من شاشة الفواتير
-- من غير أي تعديل فيها — البيع بالكيلو زي أي صنف.
alter table product_items drop constraint product_items_category_check;
alter table product_items add constraint product_items_category_check
  check (category in ('شنطة', 'كيس', 'بكر', 'هالك', 'مصنعية'));

insert into product_items (category, name, sort_order) values
  ('هالك',    'هالك (زنبة ومقصوصات)', 31),
  ('مصنعية',  'مصنعية تصنيع للغير',   41)
on conflict (name) do nothing;

-- والراجع من إعادة التصنيع بيدخل خامة تانية، والمصنعية اللي بندفعها
-- بتتحط في فاتورة شراء عادية من اللي عمل الشغل
alter table material_items drop constraint material_items_category_check;
alter table material_items add constraint material_items_category_check
  check (category in ('خامة', 'خامة مساعدة', 'خدمة'));

insert into material_items (category, name, sort_order) values
  ('خامة',  'خامة معاد تصنيعها',        4),
  ('خدمة',  'مصنعية تصنيع عند الغير',   21)
on conflict (name) do nothing;


-- =====================================================================
-- ٣. أمر التشغيل
-- =====================================================================
create sequence work_order_number_seq start 1;

create table work_orders (
  id uuid primary key default gen_random_uuid(),
  number int not null,
  order_date date not null,
  -- own        = إنتاج بخامتنا
  -- tolling_in = تصنيع للغير بخامته وناخد مصنعية على الكيلو
  -- tolling_out= تصنيع عند الغير وندفع مصنعية (زي إعادة تصنيع الهالك)
  kind text not null default 'own'
    check (kind in ('own', 'tolling_in', 'tolling_out')),
  -- أحياناً الأمر لعميل معيّن وأحياناً إنتاج للمخزن
  customer_id uuid references customers(id),
  -- في tolling_out الطرف بيبقى مورد (بندفع له)
  tolling_supplier_id uuid references suppliers(id),
  -- مصنعية الكيلو بالقرش
  tolling_rate bigint check (tolling_rate is null or tolling_rate >= 0),
  -- المنتج المطلوب في الآخر (شنطة مطبوع ٢ لون / بكر سادة …)
  product_item_id uuid not null references product_items(id),
  -- المواصفات: المقاس واسم الطباعة وأي كلام تاني للفني
  description text,
  target_kg numeric(12,3) not null check (target_kg > 0),
  -- التفاوت المتفق عليه مع العميل. صاحب المصنع: «بنقول له وارد إن
  -- الكمية تتغير بنسبة من ٥ لـ١٠٪» — فالتسليم بالزيادة أو النقص
  -- جوه النسبة دي طبيعي مش غلط.
  tolerance_percent numeric(5,2) not null default 10
    check (tolerance_percent >= 0 and tolerance_percent <= 100),
  status text not null default 'open'
    check (status in ('open', 'done', 'cancelled')),
  notes text,
  created_by text not null,
  created_at timestamptz not null default now(),
  closed_at timestamptz,
  closed_by text,
  cancelled_reason text,
  constraint cancel_requires_reason
    check (status <> 'cancelled'
           or (cancelled_reason is not null and length(btrim(cancelled_reason)) > 0)),
  -- التصنيع بمصنعية لازم يكون ليه سعر كيلو وطرف، وإلا مش هينفع
  -- يتحاسب عليه لا لينا ولا علينا
  constraint tolling_needs_rate_and_party check (
    kind = 'own'
    or (tolling_rate is not null
        and (case kind
               when 'tolling_in'  then customer_id is not null
               when 'tolling_out' then tolling_supplier_id is not null
               else true
             end))
  )
);

create unique index work_orders_number on work_orders (number);
create index idx_work_orders_date on work_orders (order_date);
create index idx_work_orders_customer on work_orders (customer_id);
create index idx_work_orders_status on work_orders (status) where status = 'open';

-- الخلطة: بتتكتب بالإيد لكل أمر لوحده لأنها بتختلف من طلبية للتانية
create table work_order_recipe (
  id uuid primary key default gen_random_uuid(),
  work_order_id uuid not null references work_orders(id) on delete cascade,
  material_id uuid not null references material_items(id),
  planned_kg numeric(12,3) not null check (planned_kg > 0),
  sort_order int not null default 0,
  unique (work_order_id, material_id)
);

create index idx_recipe_order on work_order_recipe (work_order_id);


-- =====================================================================
-- ٤. التشغيلات (كل مرحلة على ماكينة في وردية)
-- =====================================================================
create table work_order_runs (
  id uuid primary key default gen_random_uuid(),
  work_order_id uuid not null references work_orders(id),
  stage text not null check (stage in ('film', 'print', 'cut')),
  machine_id uuid references machines(id),
  -- المصنع بيشتغل ورديتين وأحياناً واحدة حسب الشغل والفنيين
  shift text not null default 'day' check (shift in ('day', 'night')),
  run_date date not null,
  -- الداخل: في الفيلم خامات (فبيبقى فاضي هنا والخامة في الصرف)،
  -- وفي الطباعة والتقطيع بكر جاي من المرحلة اللي قبلها
  input_item_id uuid references product_items(id),
  input_kg numeric(12,3) not null default 0 check (input_kg >= 0),
  output_item_id uuid not null references product_items(id),
  output_kg numeric(12,3) not null check (output_kg > 0),
  -- الهالك بيختلف حسب المكن والكهرباء، والمفروض ما يتعداش ٧٪
  waste_kg numeric(12,3) not null default 0 check (waste_kg >= 0),
  notes text,
  recorded_by text not null,
  recorded_at timestamptz not null default now()
);

create index idx_runs_order on work_order_runs (work_order_id);
create index idx_runs_date on work_order_runs (run_date);
create index idx_runs_machine on work_order_runs (machine_id);


-- =====================================================================
-- ٥. المخزن
-- =====================================================================
-- نفس فكرة الحساب الجاري: الرصيد = مجموع الحركات، مش عمود متخزّن.
-- صاحب المصنع: «المخزن على الورق لكن لازم يطابق الفعلي، وإلا انت
-- بتتسرق أو في بضاعة طلعت بالغلط أو الفني بيكتب أرقام على مزاجه».
-- فالدفتر ده هو اللي الجرد بيتقارن بيه.
create table stock_movements (
  id uuid primary key default gen_random_uuid(),
  -- الصنف: إما خامة أو منتج (والمنتج بيشمل البكر نص التام والهالك)
  material_id uuid references material_items(id),
  product_item_id uuid references product_items(id),
  movement_type text not null check (movement_type in (
    'opening',              -- رصيد افتتاحي
    'purchase_in',          -- شراء خامة داخل
    'purchase_return_out',  -- مرتجع مشتريات خارج
    'issue_to_order',       -- صرف خامة على أمر تشغيل
    'production_in',        -- إنتاج داخل من تشغيلة
    'production_out',       -- نص تام خرج لمرحلة تانية
    'waste_in',             -- هالك طلع من تشغيلة ودخل المخزن
    'rework_out',           -- هالك راح لإعادة تصنيع عند الغير
    'rework_in',            -- رجع خامة نستخدمها تاني
    'sale_out',             -- بيع خارج
    'sale_return_in',       -- مرتجع مبيعات داخل
    'adjustment'            -- تسوية جرد
  )),
  quantity_kg numeric(12,3) not null,
  -- تكلفة الكيلو وقت الحركة. متخزّنة snapshot عشان تكلفة أمر قديم
  -- ما تتغيرش لما سعر الخامة يتغيّر بعد شهور.
  unit_cost bigint check (unit_cost is null or unit_cost >= 0),
  -- بضاعة الغير الموجودة عندنا (خامة أو بكر زميل للتصنيع): بتتعدّ
  -- في الجرد لأنها فعلاً في الحوش، بس مش بتدخل تكلفتنا ولا قيمة
  -- مخزوننا. لو اتخلطت ببضاعتنا، الجرد والربح الاتنين يطلعوا غلط.
  is_third_party boolean not null default false,
  movement_date date not null,
  work_order_id uuid references work_orders(id),
  run_id uuid references work_order_runs(id),
  purchase_id uuid references purchase_invoices(id),
  invoice_id uuid references invoices(id),
  description text,
  recorded_by text not null,
  recorded_at timestamptz not null default now(),
  is_voided boolean not null default false,
  voided_reason text,
  voided_by text,
  voided_at timestamptz,
  -- صنف واحد بالظبط: خامة أو منتج، مش الاتنين ولا ولا واحد
  constraint one_item_only check (
    (material_id is not null) <> (product_item_id is not null)
  ),
  -- الإشارة بتتفرض من النوع. غلطة إشارة واحدة في المخزن بتخلي الجرد
  -- يطلع فرق وهمي وتفضل تدوّر على سرقة مش موجودة.
  constraint stock_sign_matches_type check (
    case movement_type
      when 'purchase_in'         then quantity_kg > 0
      when 'production_in'       then quantity_kg > 0
      when 'waste_in'            then quantity_kg > 0
      when 'rework_in'           then quantity_kg > 0
      when 'sale_return_in'      then quantity_kg > 0
      when 'purchase_return_out' then quantity_kg < 0
      when 'issue_to_order'      then quantity_kg < 0
      when 'production_out'      then quantity_kg < 0
      when 'rework_out'          then quantity_kg < 0
      when 'sale_out'            then quantity_kg < 0
      when 'opening'             then true
      when 'adjustment'          then true
      else null
    end
  ),
  constraint stock_void_requires_reason
    check ((not is_voided) or (voided_reason is not null and length(btrim(voided_reason)) > 0))
);

create index idx_stock_material on stock_movements (material_id, is_third_party, movement_date);
create index idx_stock_product on stock_movements (product_item_id, is_third_party, movement_date);
create index idx_stock_order on stock_movements (work_order_id);
create index idx_stock_active on stock_movements (movement_date) where not is_voided;


-- =====================================================================
-- ٦. الجرد
-- =====================================================================
-- الجرد سنوي أساسًا وكل شهر جرد دوري. بيتسجّل العدّ الفعلي، والفرق
-- عن الدفتري بيتحوّل حركة تسوية — وبكده الفرق بيفضل مكتوب ومحدش
-- يقدر يمسحه.
create table stocktakes (
  id uuid primary key default gen_random_uuid(),
  taken_on date not null,
  kind text not null default 'monthly' check (kind in ('monthly', 'annual')),
  status text not null default 'draft' check (status in ('draft', 'posted')),
  notes text,
  created_by text not null,
  created_at timestamptz not null default now(),
  posted_at timestamptz,
  posted_by text
);

create index idx_stocktakes_date on stocktakes (taken_on);

create table stocktake_lines (
  id uuid primary key default gen_random_uuid(),
  stocktake_id uuid not null references stocktakes(id) on delete cascade,
  material_id uuid references material_items(id),
  product_item_id uuid references product_items(id),
  is_third_party boolean not null default false,
  -- الدفتري وقت الجرد، متخزّن عشان الفرق يفضل مفهوم بعدين
  book_kg numeric(12,3) not null default 0,
  counted_kg numeric(12,3) not null check (counted_kg >= 0),
  note text,
  constraint one_item_only_line check (
    (material_id is not null) <> (product_item_id is not null)
  )
);

create index idx_stocktake_lines on stocktake_lines (stocktake_id);


-- =====================================================================
-- ٧. أرصدة المخزن والتكلفة
-- =====================================================================
create view stock_balances as
  select
    'material'::text as item_kind,
    m.id             as item_id,
    m.name           as item_name,
    m.category       as category,
    s.is_third_party,
    coalesce(sum(s.quantity_kg), 0)::numeric(14,3) as balance_kg
  from material_items m
  join stock_movements s
    on s.material_id = m.id and not s.is_voided
  group by m.id, m.name, m.category, s.is_third_party
  union all
  select
    'product'::text,
    p.id, p.name, p.category, s.is_third_party,
    coalesce(sum(s.quantity_kg), 0)::numeric(14,3)
  from product_items p
  join stock_movements s
    on s.product_item_id = p.id and not s.is_voided
  group by p.id, p.name, p.category, s.is_third_party;

-- تكلفة الكيلو للخامة — متوسط مرجّح من فواتير الشراء.
-- سعر الخامة بيتغيّر من فاتورة للتانية، والمتوسط المرجّح أعدل من آخر
-- سعر: آخر سعر بيخلي طلبية اتصنعت من مخزون قديم تتحاسب بسعر النهاردة.
-- الرقم ده للاسترشاد وقت الصرف بس — أول ما الخامة تتصرف على أمر،
-- التكلفة بتتخزّن snapshot في الحركة وما بتتغيرش بعد كده.
create view material_avg_cost as
  select
    m.id as material_id,
    m.name,
    case
      when coalesce(sum(pi.quantity_kg), 0) = 0 then null
      else round(sum(pi.line_total) / sum(pi.quantity_kg))::bigint
    end as avg_unit_cost
  from material_items m
  left join purchase_items pi on pi.material_id = m.id
  left join purchase_invoices p
    on p.id = pi.purchase_id and not p.is_voided and p.kind = 'purchase'
  where p.id is not null or pi.id is null
  group by m.id, m.name;

-- تكلفة أمر التشغيل: الخامات المصروفة فعلاً بأسعارها وقت الصرف.
-- بضاعة الغير مستثناة — هي مش ملكنا وما تدخلش تكلفتنا.
create view work_order_cost as
  select
    w.id as work_order_id,
    w.number,
    w.kind,
    w.target_kg,
    coalesce(sum(
      case when s.movement_type = 'issue_to_order' and not s.is_third_party
           then (-s.quantity_kg) * coalesce(s.unit_cost, 0)
           else 0 end
    ), 0)::bigint as material_cost,
    coalesce(sum(
      case when s.movement_type = 'issue_to_order' and not s.is_third_party
           then -s.quantity_kg else 0 end
    ), 0)::numeric(14,3) as issued_kg,
    (select coalesce(sum(r.output_kg), 0)
       from work_order_runs r
      where r.work_order_id = w.id and r.stage = 'cut')::numeric(14,3) as finished_kg,
    (select coalesce(sum(r.waste_kg), 0)
       from work_order_runs r
      where r.work_order_id = w.id)::numeric(14,3) as waste_kg
  from work_orders w
  left join stock_movements s
    on s.work_order_id = w.id and not s.is_voided
  group by w.id, w.number, w.kind, w.target_kg;


-- =====================================================================
-- ٨. الصلاحيات
-- =====================================================================
alter table machines enable row level security;
alter table work_orders enable row level security;
alter table work_order_recipe enable row level security;
alter table work_order_runs enable row level security;
alter table stock_movements enable row level security;
alter table stocktakes enable row level security;
alter table stocktake_lines enable row level security;

do $rls$
declare t text;
begin
  foreach t in array array[
    'machines', 'work_orders', 'work_order_recipe', 'work_order_runs',
    'stock_movements', 'stocktakes', 'stocktake_lines'
  ] loop
    execute format('create policy app_user_read on public.%I for select to authenticated using (is_app_user())', t);
    execute format('create policy editor_insert on public.%I for insert to authenticated with check (is_editor())', t);
    execute format('create policy editor_update on public.%I for update to authenticated using (is_editor()) with check (is_editor())', t);
    execute format('create policy editor_delete on public.%I for delete to authenticated using (is_editor())', t);
  end loop;
end $rls$;

-- دفتر المخزن append-only زي دفاتر الفلوس. صاحب المصنع بيقول إن فرق
-- الجرد معناه سرقة أو غلط أو فني بيكتب على مزاجه — ولو الحركة بتتمسح،
-- الفرق ده بيختفي مع اللي عمله.
create policy no_delete_stock on stock_movements
  as restrictive for delete to authenticated using (false);


-- =====================================================================
-- ٩. الترقيم والإعدادات
-- =====================================================================
create or replace function next_document_number(p_sequence text)
returns bigint
language plpgsql
set search_path to 'public'
as $$
begin
  if p_sequence not in (
    'invoice_number_seq', 'sales_return_number_seq',
    'purchase_number_seq', 'purchase_return_number_seq',
    'work_order_number_seq'
  ) then
    raise exception 'sequence غير معروف';
  end if;
  return nextval(p_sequence);
end $$;

revoke execute on function next_document_number(text) from public, anon;
grant execute on function next_document_number(text) to authenticated;
grant usage on sequence work_order_number_seq to authenticated;

-- الهالك المسموح بيه: بيتعرض كتحذير مش بيمنع، لأنه بيختلف حسب المكن
-- والكهرباء
insert into settings (key, value) values ('max_waste_percent', '7')
on conflict (key) do nothing;
-- التفاوت المتفق عليه مع العميل في الكمية المسلَّمة
insert into settings (key, value) values ('delivery_tolerance_percent', '10')
on conflict (key) do nothing;
