-- الـ view في بوستجرس بيشتغل بصلاحية اللي عامله مش اللي بيقراه، يعني
-- بيلفّ حوالين الـ RLS. `employee_balances` كانت متظبّطة من مرحلة
-- المرتبات، وويوز المبيعات والتشغيل اتعملوا بعدها من غير الإعداد ده.
--
-- النتيجة كانت: حساب مسجّل دخول ومش مضاف في app_users مايشوفش ولا صف
-- من stock_movements، إنما يقرا أرصدة المخزن وتكلفة الخامات من الـ view
-- عادي. وده بيكسر القاعدة اللي النظام كله ماشي عليها: الصلاحية مربوطة
-- بـ app_users مش بمجرد وجود حساب.
alter view customer_balances set (security_invoker = on);
alter view supplier_balances set (security_invoker = on);
alter view material_avg_cost set (security_invoker = on);
alter view stock_balances    set (security_invoker = on);
alter view work_order_cost   set (security_invoker = on);
