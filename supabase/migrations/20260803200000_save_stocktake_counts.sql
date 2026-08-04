-- حفظ العدّ كان بيتعمل سطر سطر: ٣١ صنف = ٣١ رحلة للداتابيز ورا بعض.
-- ومع إنه بطيء، الأخطر إنه مش ذرّي — لو وقع في النص، اللي قبله يكون
-- اتحفظ واللي بعده لأ، والرسالة بتقول «ما اتحفظش» فالواحد يعيد الإدخال
-- وهو مش عارف إيه اللي دخل وإيه اللي لأ.
create or replace function save_stocktake_counts(
  p_stocktake_id uuid,
  p_lines jsonb
)
returns int
language plpgsql
security invoker
set search_path to 'public'
as $$
declare n int;
begin
  -- الحالة بتتفحص هنا مش في الكود — عشان مايكونش في فرصة إن الورقة
  -- تترحّل بين الفحص والكتابة
  perform 1 from stocktakes
   where id = p_stocktake_id and status = 'draft'
   for update;

  if not found then
    raise exception 'الجرد مش موجود أو مترحّل خلاص';
  end if;

  update stocktake_lines l
     set counted_kg = case
                        when nullif(btrim(e->>'counted'), '') is null then null
                        else (e->>'counted')::numeric
                      end,
         note = nullif(btrim(coalesce(e->>'note', '')), '')
    from jsonb_array_elements(p_lines) e
   where l.id = (e->>'id')::uuid
     and l.stocktake_id = p_stocktake_id;

  get diagnostics n = row_count;
  return n;
end $$;

revoke execute on function save_stocktake_counts(uuid, jsonb) from public, anon;
grant execute on function save_stocktake_counts(uuid, jsonb) to authenticated;
