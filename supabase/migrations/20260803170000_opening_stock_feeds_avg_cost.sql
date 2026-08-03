-- متوسط التكلفة كان بيتحسب من بنود فواتير الشراء بس. الخامات اللي
-- كانت في الحوش قبل النظام مالهاش فاتورة شراء فيه، يعني متوسطها
-- كان بيطلع NULL وأول صرف عليها بيتسجّل بتكلفة صفر — وأمر التشغيل
-- كله يطلع كأنه اتعمل ببلاش.
--
-- الرصيد الافتتاحي بضاعة دخلت فعلاً وليها تكلفة معروفة، فبتتحسب
-- في المتوسط زي الشراء بالظبط.
create or replace view material_avg_cost as
with sources as (
  select pi.material_id, pi.quantity_kg as qty, pi.line_total as total
    from purchase_items pi
    join purchase_invoices p on p.id = pi.purchase_id
   where not p.is_voided
     and p.kind = 'purchase'

  union all

  select s.material_id,
         s.quantity_kg,
         round(s.quantity_kg * s.unit_cost)::bigint
    from stock_movements s
   where s.movement_type = 'opening'
     and not s.is_voided
     and not s.is_third_party
     and s.material_id is not null
     and s.unit_cost is not null
     and s.quantity_kg > 0
)
select m.id   as material_id,
       m.name,
       case
         when coalesce(sum(x.qty), 0) = 0 then null::bigint
         else round(sum(x.total) / sum(x.qty))::bigint
       end as avg_unit_cost
  from material_items m
  left join sources x on x.material_id = m.id
 group by m.id, m.name;

-- لازم تتحط تاني بعد إعادة الإنشاء وإلا الـ view بيلفّ حوالين الـ RLS
alter view material_avg_cost set (security_invoker = on);
