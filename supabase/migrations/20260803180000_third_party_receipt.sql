-- بضاعة الغير كان مفيش طريقة تدخل بيها المخزن غير الرصيد الافتتاحي.
-- يعني أول مرة زميل يجيب بكر للتصنيع تتسجل، وتاني مرة الرصيد يروح
-- بالسالب — وقت ما التصنيع للغير هو أصلاً شغل بيتكرر.
alter table stock_movements drop constraint stock_movements_movement_type_check;

alter table stock_movements add constraint stock_movements_movement_type_check
  check (movement_type in (
    'opening',
    'purchase_in',
    'purchase_return_out',
    'issue_to_order',
    'production_in',
    'production_out',
    'waste_in',
    'rework_out',
    'rework_in',
    'sale_out',
    'sale_return_in',
    'adjustment',
    'third_party_in',   -- بضاعة زميل دخلت عندنا للتصنيع
    'third_party_out'   -- ورجعت له بعد ما اتصنّعت
  ));

alter table stock_movements drop constraint stock_sign_matches_type;

alter table stock_movements add constraint stock_sign_matches_type
  check (
    case movement_type
      when 'purchase_in'         then quantity_kg > 0
      when 'production_in'       then quantity_kg > 0
      when 'waste_in'            then quantity_kg > 0
      when 'rework_in'           then quantity_kg > 0
      when 'sale_return_in'      then quantity_kg > 0
      when 'third_party_in'      then quantity_kg > 0
      when 'purchase_return_out' then quantity_kg < 0
      when 'issue_to_order'      then quantity_kg < 0
      when 'production_out'      then quantity_kg < 0
      when 'rework_out'          then quantity_kg < 0
      when 'sale_out'            then quantity_kg < 0
      when 'third_party_out'     then quantity_kg < 0
      when 'opening'             then true
      when 'adjustment'          then true
      else null
    end
  );

-- بضاعة الغير مالهاش تكلفة عندنا مهما كانت قيمتها عنده — لو دخلت
-- تكلفتنا، تكلفة الكيلو بتاعنا تطلع غلط وقيمة مخزوننا تتضخّم.
alter table stock_movements add constraint third_party_has_no_cost
  check (
    movement_type not in ('third_party_in', 'third_party_out')
    or (is_third_party and unit_cost is null)
  );
