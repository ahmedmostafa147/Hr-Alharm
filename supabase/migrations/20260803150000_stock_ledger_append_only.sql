-- الحذف من دفتر المخزن كان مقفول خلاص، إنما التعديل كان مفتوح — يعني
-- تسوية جرد بـ«ناقص ٥٠» ينفع تتحوّل لصفر من غير ما تسيب أي أثر، وده
-- بالظبط اللي منع الحذف كان بيحاول يمنعه.
--
-- الإلغاء بيفضل شغّال زي ما هو (is_voided بسبب إجباري) لأن أعمدته هي
-- بس اللي مسموح تتعدّل. الكمية والنوع والصنف والتاريخ بقوا ثابتين.
revoke update on stock_movements from authenticated;
grant update (is_voided, voided_reason, voided_by, voided_at)
  on stock_movements to authenticated;
