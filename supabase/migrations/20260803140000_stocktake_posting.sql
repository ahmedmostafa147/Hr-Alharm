-- «لسه ماتعدّش» حالة حقيقية أثناء الجرد — الجرد بياخد ساعات والصنف
-- بيتعدّ صنف ورا صنف. لو أجبرنا رقم على كل سطر من أول لحظة، اللي
-- مالتعدّش هيتسجّل إنه مطابق للدفتر وهو أصلاً محدش بصّ له.
alter table stocktake_lines alter column counted_kg drop not null;

-- ترحيل الجرد: الفروق بتتحوّل حركات تسوية والجرد بيتقفل — الاتنين
-- في ترانزاكشن واحدة. لو اتعملوا على مرحلتين من البرنامج ووقع في
-- النص، يا تلاقي تسويات من غير جرد مقفول يا العكس.
create or replace function post_stocktake(p_stocktake_id uuid, p_by text)
returns int
language plpgsql
security invoker
set search_path to 'public'
as $$
declare
  n int;
  taken date;
begin
  select taken_on into taken
    from stocktakes
   where id = p_stocktake_id and status = 'draft'
   for update;

  if not found then
    raise exception 'الجرد مش موجود أو مترحّل خلاص';
  end if;

  -- السطر اللي مالتعدّش مابيعملش تسوية، والسطر اللي عدّه مطابق
  -- مابيعملش حركة أصلاً — الحركة بتتكتب للفرق بس.
  insert into stock_movements (
    material_id, product_item_id, movement_type, quantity_kg,
    is_third_party, movement_date, description, recorded_by
  )
  select
    l.material_id,
    l.product_item_id,
    'adjustment',
    l.counted_kg - l.book_kg,
    l.is_third_party,
    taken,
    'تسوية جرد ' || to_char(taken, 'YYYY-MM-DD')
      || coalesce(' — ' || nullif(btrim(l.note), ''), ''),
    p_by
  from stocktake_lines l
  where l.stocktake_id = p_stocktake_id
    and l.counted_kg is not null
    and l.counted_kg <> l.book_kg;

  get diagnostics n = row_count;

  update stocktakes
     set status = 'posted', posted_at = now(), posted_by = p_by
   where id = p_stocktake_id;

  return n;
end $$;

revoke execute on function post_stocktake(uuid, text) from public, anon;
grant execute on function post_stocktake(uuid, text) to authenticated;
