# قاعدة البيانات

المشروع على Supabase: `wbyiweilxjnaeyueazpd` (region `eu-west-3`).

الـ migrations في `migrations/` مطبّقة بالفعل على المشروع، ومحفوظة هنا
عشان السكيما تفضل متتبّعة في الجيت مش في Supabase بس.

## قواعد صارمة

1. **`payslips` كلها snapshot** — ممنوع تحسب مرتب شهر قديم من الراتب الحالي.
2. **الفلوس `BIGINT` بالقرش** — ممنوع `NUMERIC`/`FLOAT` للفلوس.
3. **ممنوع `DELETE` على `ledger_entries`** — الإلغاء بـ `is_voided` + سبب.
   في پوليسي `restrictive` بتمنع الـ DELETE على مستوى الداتابيز.
4. **`recorded_at` منفصل عن `entry_date`** — بيكشف التسجيل المتأخر.
5. **إشارة `amount` مربوطة بـ `entry_type`** بـ CHECK constraint.
