-- دفتر الفلوس كان الحذف منه مقفول بپوليسي restrictive، إنما التعديل
-- مفتوح على كل الأعمدة. يعني المحرّر يقدر يغيّر مبلغ حركة مرتب اتقيدت
-- من شهور، أو يشيل موافقة تجاوز السقف، من غير ما يسيب أي أثر —
-- والقاعدة رقم ٣ في الـREADME بتقول الدفتر ده append-only.
--
-- نفس التصليح اللي اتعمل لدفتر المخزن: الإلغاء بيفضل شغّال (is_voided
-- بسبب إجباري، وده اللي void_bonus_batch وvoidEntry بيستعملوه)، وكل
-- اللي غيره ثابت.
revoke update on ledger_entries from authenticated;
grant update (is_voided, voided_reason, voided_by, voided_at)
  on ledger_entries to authenticated;

-- نفس المنطق لدفاتر العملاء والموردين — نفس النوع من الحركات المالية
revoke update on customer_ledger from authenticated;
grant update (is_voided, voided_reason, voided_by, voided_at)
  on customer_ledger to authenticated;

revoke update on supplier_ledger from authenticated;
grant update (is_voided, voided_reason, voided_by, voided_at)
  on supplier_ledger to authenticated;
