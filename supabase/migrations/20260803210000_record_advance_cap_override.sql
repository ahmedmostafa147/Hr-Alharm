-- تجاوز سقف السلفة كان تحذير على الشاشة بس: الواحد يعلّم «عارف وعايز
-- أكمّل» والعلامة دي تضيع مع الصفحة. يعني سلفة فوق السقف بتتسجل زي
-- أي سلفة، ومفيش أثر إن التحذير اتعرض ولا مين وافق.
--
-- النظام كله قايم على إن الورق يفضل مكتوب، فالموافقة دي لازم تتسجل
-- زي أي حاجة تانية: الأرقام وقتها، مش وقت ما حد يفتح الكشف بعدين.
alter table ledger_entries add column cap_override jsonb;

comment on column ledger_entries.cap_override is
  'لو السلفة عدّت السقف واتوافق عليها: {requested, cap, positive_balance, reference_salary, cap_percent} بالقرش وقت التسجيل';

-- فهرس جزئي: التجاوزات قليلة والبحث عليها بيبقى «ورّيني كل اللي عدّى
-- السقف»، فمفيش داعي نفهرس الصفوف الفاضية
create index idx_ledger_cap_override on ledger_entries (employee_id, entry_date)
  where cap_override is not null;
