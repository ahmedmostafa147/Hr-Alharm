-- =====================================================================
-- الهرم لمواد التعبئة والتغليف — نظام المرتبات والحساب الجاري
-- الـ schema كامل: الجداول والدوال والصلاحيات
--
-- الملف ده مطلوع من الداتابيز الشغالة نفسها (مش مكتوب من الذاكرة)،
-- وبيبني قاعدة فاضية من الصفر لحد ما تبقى مطابقة للإنتاج.
--
-- بيشغّل إزاي:
--   supabase db reset                    (محلي)
--   أو الصقه في SQL Editor على مشروع جديد
--
-- مابيحطش أي بيانات عمال — بس البيانات المرجعية (الإعدادات ومكوّنات
-- المرتب) اللي النظام مايشتغلش من غيرها.
--
-- ملحوظة: حسابات الدخول بتتعمل من Supabase Auth، وبعدين بيتضافوا
-- في app_users بالدور بتاعهم (آخر الملف).
-- =====================================================================

-- ---------------------------------------------------------------------
-- ١. الأنواع
-- ---------------------------------------------------------------------
create type accrual_method as enum ('monthly', 'per_attended_day');

create type attendance_status as enum (
  'present', 'absent_excused', 'absent_unexcused', 'leave', 'holiday'
);

-- الفلوس كلها bigint بالقرش. مفيش أي float في النظام — الكسور
-- العشرية في الفلوس بتضيع مليم كل شوية والحساب مايقفلش في الآخر.
create type entry_type as enum (
  'salary_earned', 'overtime', 'bonus', 'cash_out',
  'absence_deduction', 'other_deduction', 'opening_balance', 'cash_in'
);

-- ---------------------------------------------------------------------
-- ٢. الجداول
-- ---------------------------------------------------------------------

-- مين مسموح له يدخل النظام. مجرد إن حد عنده حساب Auth مش كفاية —
-- لازم يبقى هنا. والدور الافتراضي 'viewer' عشان أي حساب جديد
-- مايقدرش يعدّل غير لما حد يديله الصلاحية صراحةً.
create table app_users (
  user_id uuid not null,
  email text not null,
  display_name text not null,
  created_at timestamp with time zone default now() not null,
  role text default 'viewer'::text not null
);

create table employees (
  id uuid default gen_random_uuid() not null,
  name text not null,
  phone text,
  national_id text,
  job_title text,
  start_date date not null,
  end_date date,
  termination_reason text,
  is_active boolean default true not null,
  created_at timestamp with time zone default now() not null
);

-- المرتب مش رقم واحد — هو مجموع مكوّنات، وكل مكوّن ليه قاعدة
-- استحقاق: شهري ثابت، ولا بيوم الحضور.
create table salary_component_types (
  id uuid default gen_random_uuid() not null,
  name text not null,
  accrual accrual_method not null,
  is_basic boolean default false not null,
  counts_toward_advance_cap boolean default true not null,
  sort_order integer default 0 not null,
  is_active boolean default true not null,
  created_at timestamp with time zone default now() not null
);

create table employee_salary_components (
  employee_id uuid not null,
  component_type_id uuid not null,
  amount bigint not null
);

create table attendance (
  id uuid default gen_random_uuid() not null,
  employee_id uuid not null,
  date date not null,
  status attendance_status not null,
  hours_worked numeric(4,2) default 0 not null,
  overtime_hours numeric(4,2) default 0 not null,
  note text,
  recorded_by text not null,
  recorded_at timestamp with time zone default now() not null
);

create table payroll_runs (
  id uuid default gen_random_uuid() not null,
  month integer not null,
  year integer not null,
  status text default 'draft'::text not null,
  finalized_at timestamp with time zone,
  finalized_by text,
  created_at timestamp with time zone default now() not null
);

create table repayment_plans (
  id uuid default gen_random_uuid() not null,
  employee_id uuid not null,
  total_amount bigint not null,
  months integer not null,
  monthly_amount bigint not null,
  start_month date not null,
  status text default 'active'::text not null,
  created_by text not null,
  created_at timestamp with time zone default now() not null
);

create table bonus_batches (
  id uuid default gen_random_uuid() not null,
  description text not null,
  entry_date date not null,
  created_by text not null,
  created_at timestamp with time zone default now() not null,
  is_voided boolean default false not null,
  voided_reason text,
  voided_by text,
  voided_at timestamp with time zone
);

create table settlements (
  id uuid default gen_random_uuid() not null,
  employee_id uuid not null,
  last_working_day date not null,
  reason text,
  computed_salary bigint default 0 not null,
  balance_before bigint default 0 not null,
  manual_items jsonb default '[]'::jsonb not null,
  final_amount bigint default 0 not null,
  status text default 'draft'::text not null,
  created_by text not null,
  created_at timestamp with time zone default now() not null,
  finalized_at timestamp with time zone,
  finalized_by text
);

-- الدفتر. كل حركة على حساب أي عامل بتتسجل هنا، والرصيد = مجموع
-- الحركات مش عمود محفوظ — عشان مايحصلش اختلاف بين الرصيد والتفاصيل.
create table ledger_entries (
  id uuid default gen_random_uuid() not null,
  employee_id uuid not null,
  entry_type entry_type not null,
  amount bigint not null,
  entry_date date not null,
  description text,
  payroll_run_id uuid,
  repayment_plan_id uuid,
  batch_id uuid,
  settlement_id uuid,
  recorded_by text not null,
  recorded_at timestamp with time zone default now() not null,
  is_voided boolean default false not null,
  voided_reason text,
  voided_by text,
  voided_at timestamp with time zone
);

-- كل أرقام القسيمة snapshot وقت الإقفال. ممنوع تحسب مرتب شهر قديم
-- من الراتب الحالي — القسيمة اللي العامل وقّع عليها لازم تفضل هي هي.
create table payslips (
  id uuid default gen_random_uuid() not null,
  payroll_run_id uuid not null,
  employee_id uuid not null,
  components_snapshot jsonb default '[]'::jsonb not null,
  gross_earned bigint default 0 not null,
  days_present numeric(6,2) default 0 not null,
  days_absent_excused integer default 0 not null,
  days_absent_unexcused integer default 0 not null,
  overtime_hours numeric(6,2) default 0 not null,
  overtime_amount bigint default 0 not null,
  absence_deduction bigint default 0 not null,
  other_deductions bigint default 0 not null,
  net_earned bigint not null,
  balance_before bigint not null,
  balance_after bigint not null,
  created_at timestamp with time zone default now() not null
);

create table settings (
  key text not null,
  value text not null,
  updated_at timestamp with time zone default now() not null,
  updated_by text
);

create table audit_log (
  id uuid default gen_random_uuid() not null,
  table_name text not null,
  record_id uuid,
  action text not null,
  old_value jsonb,
  new_value jsonb,
  performed_by text,
  performed_at timestamp with time zone default now() not null
);

-- ---------------------------------------------------------------------
-- ٣. المفاتيح
-- ---------------------------------------------------------------------
alter table app_users add constraint app_users_pkey PRIMARY KEY (user_id);
alter table attendance add constraint attendance_pkey PRIMARY KEY (id);
alter table audit_log add constraint audit_log_pkey PRIMARY KEY (id);
alter table bonus_batches add constraint bonus_batches_pkey PRIMARY KEY (id);
alter table employee_salary_components add constraint employee_salary_components_pkey PRIMARY KEY (employee_id, component_type_id);
alter table employees add constraint employees_pkey PRIMARY KEY (id);
alter table ledger_entries add constraint ledger_entries_pkey PRIMARY KEY (id);
alter table payroll_runs add constraint payroll_runs_pkey PRIMARY KEY (id);
alter table payslips add constraint payslips_pkey PRIMARY KEY (id);
alter table repayment_plans add constraint repayment_plans_pkey PRIMARY KEY (id);
alter table salary_component_types add constraint salary_component_types_pkey PRIMARY KEY (id);
alter table settings add constraint settings_pkey PRIMARY KEY (key);
alter table settlements add constraint settlements_pkey PRIMARY KEY (id);

alter table app_users add constraint app_users_email_key UNIQUE (email);
-- تسجيل واحد بس لكل عامل في اليوم — بيمنع التكرار لو النت قطع
-- والتسجيل اترفع مرتين
alter table attendance add constraint attendance_employee_id_date_key UNIQUE (employee_id, date);
alter table payroll_runs add constraint payroll_runs_month_year_key UNIQUE (month, year);
alter table payslips add constraint payslips_payroll_run_id_employee_id_key UNIQUE (payroll_run_id, employee_id);
alter table salary_component_types add constraint salary_component_types_name_key UNIQUE (name);

-- ---------------------------------------------------------------------
-- ٤. قيود الصحة
-- ---------------------------------------------------------------------
alter table app_users add constraint app_users_role_check CHECK ((role = ANY (ARRAY['editor'::text, 'viewer'::text])));
alter table attendance add constraint attendance_hours_worked_check CHECK (((hours_worked >= (0)::numeric) AND (hours_worked <= (24)::numeric)));
alter table attendance add constraint attendance_overtime_hours_check CHECK (((overtime_hours >= (0)::numeric) AND (overtime_hours <= (24)::numeric)));
alter table employee_salary_components add constraint employee_salary_components_amount_check CHECK ((amount >= 0));

-- الإشارة بتتفرض في الداتابيز نفسها: مستحيل تتسجل سلفة بمبلغ موجب
-- أو مرتب بمبلغ سالب مهما كان اللي بيكتب في الكود.
alter table ledger_entries add constraint amount_sign_matches_type CHECK (
CASE entry_type
    WHEN 'salary_earned'::entry_type THEN (amount > 0)
    WHEN 'overtime'::entry_type THEN (amount > 0)
    WHEN 'bonus'::entry_type THEN (amount > 0)
    WHEN 'cash_in'::entry_type THEN (amount > 0)
    WHEN 'cash_out'::entry_type THEN (amount < 0)
    WHEN 'absence_deduction'::entry_type THEN (amount < 0)
    WHEN 'other_deduction'::entry_type THEN (amount < 0)
    WHEN 'opening_balance'::entry_type THEN true
    ELSE NULL::boolean
END);

-- إلغاء من غير سبب مكتوب ممنوع — الكشف لازم يفضل قابل للتصديق
alter table ledger_entries add constraint void_requires_reason CHECK (((NOT is_voided) OR ((voided_reason IS NOT NULL) AND (length(btrim(voided_reason)) > 0))));

alter table payroll_runs add constraint payroll_runs_month_check CHECK (((month >= 1) AND (month <= 12)));
alter table payroll_runs add constraint payroll_runs_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'finalized'::text])));
alter table payroll_runs add constraint payroll_runs_year_check CHECK (((year >= 2000) AND (year <= 2100)));
alter table repayment_plans add constraint repayment_plans_monthly_amount_check CHECK ((monthly_amount > 0));
alter table repayment_plans add constraint repayment_plans_months_check CHECK (((months >= 1) AND (months <= 3)));
alter table repayment_plans add constraint repayment_plans_status_check CHECK ((status = ANY (ARRAY['active'::text, 'completed'::text, 'cancelled'::text])));
alter table repayment_plans add constraint repayment_plans_total_amount_check CHECK ((total_amount > 0));
alter table settlements add constraint settlements_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'finalized'::text])));

-- ---------------------------------------------------------------------
-- ٥. العلاقات
-- ---------------------------------------------------------------------
alter table app_users add constraint app_users_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table attendance add constraint attendance_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE;
alter table employee_salary_components add constraint employee_salary_components_component_type_id_fkey FOREIGN KEY (component_type_id) REFERENCES salary_component_types(id);
alter table employee_salary_components add constraint employee_salary_components_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE;
alter table ledger_entries add constraint ledger_entries_batch_id_fkey FOREIGN KEY (batch_id) REFERENCES bonus_batches(id);
-- ملحوظة: مفيش ON DELETE CASCADE على حركات الدفتر عن قصد — مسح عامل
-- ليه حركات لازم يفشل بدل ما يمسح تاريخه المالي.
alter table ledger_entries add constraint ledger_entries_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES employees(id);
alter table ledger_entries add constraint ledger_entries_payroll_run_id_fkey FOREIGN KEY (payroll_run_id) REFERENCES payroll_runs(id);
alter table ledger_entries add constraint ledger_entries_repayment_plan_id_fkey FOREIGN KEY (repayment_plan_id) REFERENCES repayment_plans(id);
alter table ledger_entries add constraint ledger_entries_settlement_id_fkey FOREIGN KEY (settlement_id) REFERENCES settlements(id);
alter table payslips add constraint payslips_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES employees(id);
alter table payslips add constraint payslips_payroll_run_id_fkey FOREIGN KEY (payroll_run_id) REFERENCES payroll_runs(id) ON DELETE CASCADE;
alter table repayment_plans add constraint repayment_plans_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES employees(id);
alter table settlements add constraint settlements_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES employees(id);

-- ---------------------------------------------------------------------
-- ٦. الفهارس
-- ---------------------------------------------------------------------
CREATE INDEX idx_attendance_date ON public.attendance USING btree (date);
CREATE INDEX idx_attendance_emp_date ON public.attendance USING btree (employee_id, date);
CREATE INDEX idx_audit_record ON public.audit_log USING btree (table_name, record_id);
CREATE INDEX idx_esc_employee ON public.employee_salary_components USING btree (employee_id);
CREATE INDEX idx_ledger_active ON public.ledger_entries USING btree (employee_id) WHERE (NOT is_voided);
CREATE INDEX idx_ledger_batch ON public.ledger_entries USING btree (batch_id);
CREATE INDEX idx_ledger_employee_date ON public.ledger_entries USING btree (employee_id, entry_date);
CREATE INDEX idx_ledger_run ON public.ledger_entries USING btree (payroll_run_id);
CREATE INDEX idx_ledger_settlement ON public.ledger_entries USING btree (settlement_id);
CREATE INDEX idx_payslips_employee ON public.payslips USING btree (employee_id);
CREATE INDEX idx_payslips_run ON public.payslips USING btree (payroll_run_id);
CREATE INDEX idx_repayment_employee ON public.repayment_plans USING btree (employee_id) WHERE (status = 'active'::text);
CREATE INDEX idx_settlements_employee ON public.settlements USING btree (employee_id);

-- مكوّن أساسي واحد بس في النظام كله — خصم الغياب بيتحسب منه
CREATE UNIQUE INDEX one_basic_component_only ON public.salary_component_types USING btree (is_basic) WHERE is_basic;
-- مسوّدة تصفية واحدة بس لكل عامل
CREATE UNIQUE INDEX one_draft_settlement_per_employee ON public.settlements USING btree (employee_id) WHERE (status = 'draft'::text);

-- ---------------------------------------------------------------------
-- ٧. الرصيد
-- ---------------------------------------------------------------------
create view employee_balances as
  SELECT e.id,
    e.name,
    e.is_active,
    COALESCE(sum(l.amount) FILTER (WHERE NOT l.is_voided), 0::numeric)::bigint AS balance
   FROM employees e
     LEFT JOIN ledger_entries l ON l.employee_id = e.id
  GROUP BY e.id, e.name, e.is_active;

-- ---------------------------------------------------------------------
-- ٨. الدوال
-- ---------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.money_round(v numeric)
 RETURNS bigint
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  select round(v)::bigint          -- round() في postgres half-up بعيد عن الصفر
$function$;

CREATE OR REPLACE FUNCTION public.is_app_user()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (select 1 from app_users where user_id = auth.uid())
$function$;

CREATE OR REPLACE FUNCTION public.is_editor()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (
    select 1 from app_users
    where user_id = auth.uid() and role = 'editor'
  );
$function$;

CREATE OR REPLACE FUNCTION public.fn_audit()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  actor text := coalesce(
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'email',
    current_user
  );
begin
  if tg_op = 'INSERT' then
    insert into audit_log(table_name, record_id, action, new_value, performed_by)
    values (tg_table_name, new.id, tg_op, to_jsonb(new), actor);
    return new;
  elsif tg_op = 'UPDATE' then
    insert into audit_log(table_name, record_id, action, old_value, new_value, performed_by)
    values (tg_table_name, new.id, tg_op, to_jsonb(old), to_jsonb(new), actor);
    return new;
  else
    insert into audit_log(table_name, record_id, action, old_value, performed_by)
    values (tg_table_name, old.id, tg_op, to_jsonb(old), actor);
    return old;
  end if;
end $function$;

CREATE OR REPLACE FUNCTION public.fn_audit_components()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  actor text := coalesce(
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'email',
    current_user
  );
begin
  if tg_op = 'DELETE' then
    insert into audit_log(table_name, record_id, action, old_value, performed_by)
    values (tg_table_name, old.employee_id, tg_op, to_jsonb(old), actor);
    return old;
  end if;
  insert into audit_log(table_name, record_id, action, old_value, new_value, performed_by)
  values (tg_table_name, new.employee_id, tg_op,
          case when tg_op = 'UPDATE' then to_jsonb(old) end, to_jsonb(new), actor);
  return new;
end $function$;

-- دوال الـ triggers مالهاش أي داعي تتنده مباشرة من الـ API
revoke execute on function public.fn_audit() from public, anon, authenticated;
revoke execute on function public.fn_audit_components() from public, anon, authenticated;
revoke execute on function public.is_app_user() from public, anon;
grant execute on function public.is_app_user() to authenticated;
revoke execute on function public.is_editor() from public, anon;
grant execute on function public.is_editor() to authenticated;

CREATE OR REPLACE FUNCTION public.compute_payroll(p_month integer, p_year integer)
 RETURNS TABLE(employee_id uuid, employee_name text, components_snapshot jsonb, gross_earned bigint, days_present numeric, days_absent_excused integer, days_absent_unexcused integer, overtime_hours numeric, overtime_amount bigint, absence_deduction bigint, net_earned bigint, balance_before bigint, balance_after bigint, installment bigint, suggested_payout bigint)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
AS $function$
declare
  s                 jsonb;
  v_day_divisor     numeric;
  v_shift_hours     numeric;
  v_working_days    numeric;
  v_excused_days    numeric;
  v_unexcused_days  numeric;
  v_ot_mode         text;
  v_ot_fixed        numeric;
  v_start           date := make_date(p_year, p_month, 1);
  v_end             date := (make_date(p_year, p_month, 1) + interval '1 month - 1 day')::date;
begin
  select jsonb_object_agg(key, value) into s from settings;

  v_day_divisor    := coalesce((s->>'day_divisor')::numeric, 30);
  v_shift_hours    := coalesce((s->>'standard_shift_hours')::numeric, 8);
  v_working_days   := coalesce((s->>'standard_working_days')::numeric, 26);
  v_excused_days   := coalesce((s->>'absence_excused_days')::numeric, 1);
  v_unexcused_days := coalesce((s->>'absence_unexcused_days')::numeric, 2);
  v_ot_mode        := coalesce(s->>'overtime_mode', 'auto');
  v_ot_fixed       := coalesce((s->>'overtime_fixed_rate')::numeric, 0);

  if v_day_divisor = 0 then v_day_divisor := 30; end if;
  if v_shift_hours = 0 then v_shift_hours := 8;  end if;

  return query
  with att as (
    select a.employee_id,
           -- نسبة اليوم: بتغطي نص الوردية وأي جزء تاني، ومحدودة بيوم كامل
           sum(case when a.status = 'present'
                    then least(a.hours_worked, v_shift_hours) / v_shift_hours
                    else 0 end)                                    as day_fraction_sum,
           count(*) filter (where a.status = 'absent_excused')::int   as excused,
           count(*) filter (where a.status = 'absent_unexcused')::int as unexcused,
           sum(a.overtime_hours)                                   as ot_hours
      from attendance a
     where a.date between v_start and v_end
     group by a.employee_id
  ),
  emp as (
    select e.id, e.name,
           coalesce(a.day_fraction_sum, 0) as day_fraction_sum,
           coalesce(a.excused, 0)          as excused,
           coalesce(a.unexcused, 0)        as unexcused,
           coalesce(a.ot_hours, 0)         as ot_hours
      from employees e
      left join att a on a.employee_id = e.id
     where e.is_active
  ),
  basic as (
    select esc.employee_id,
           -- الأساسي الشهري: اليومي بيتحوّل بضربه في أيام العمل القياسية
           case when t.accrual = 'monthly' then esc.amount::numeric
                else esc.amount::numeric * v_working_days end as basic_monthly,
           t.accrual as basic_accrual
      from employee_salary_components esc
      join salary_component_types t on t.id = esc.component_type_id
     where t.is_basic and t.is_active
  ),
  earned as (
    select esc.employee_id,
           t.name,
           t.accrual,
           esc.amount,
           case when t.accrual = 'monthly'
                then esc.amount::numeric
                else esc.amount::numeric * emp.day_fraction_sum end as component_earned
      from employee_salary_components esc
      join salary_component_types t on t.id = esc.component_type_id
      join emp on emp.id = esc.employee_id
     where t.is_active
  ),
  snap as (
    select earned.employee_id,
           jsonb_agg(jsonb_build_object(
             'name',    earned.name,
             'accrual', earned.accrual,
             'rate',    earned.amount,
             'earned',  money_round(earned.component_earned)
           ) order by earned.name)                          as components,
           sum(money_round(earned.component_earned))::bigint as gross
      from earned
     group by earned.employee_id
  ),
  plan as (
    select rp.employee_id, sum(rp.monthly_amount)::bigint as installment
      from repayment_plans rp
     where rp.status = 'active'
       and v_start >= date_trunc('month', rp.start_month)::date
       and v_start <  (date_trunc('month', rp.start_month) + (rp.months || ' months')::interval)::date
     group by rp.employee_id
  ),
  bal as (
    select l.employee_id, sum(l.amount)::bigint as balance
      from ledger_entries l
     where not l.is_voided
     group by l.employee_id
  ),
  calc as (
    select emp.id, emp.name,
           coalesce(snap.components, '[]'::jsonb) as components,
           coalesce(snap.gross, 0)                as gross,
           emp.day_fraction_sum, emp.excused, emp.unexcused, emp.ot_hours,
           coalesce(b.basic_monthly, 0)           as basic_monthly,
           b.basic_accrual,
           coalesce(bal.balance, 0)               as balance_before,
           coalesce(plan.installment, 0)          as installment
      from emp
      left join snap on snap.employee_id = emp.id
      left join basic b on b.employee_id = emp.id
      left join bal  on bal.employee_id  = emp.id
      left join plan on plan.employee_id = emp.id
  ),
  final as (
    select calc.*,
           money_round(calc.basic_monthly / v_day_divisor) as day_value,
           case when v_ot_mode = 'fixed' then v_ot_fixed
                else money_round(calc.basic_monthly / v_day_divisor) / v_shift_hours
           end                                             as ot_rate
      from calc
  ),
  amounts as (
    select final.*,
           money_round(final.ot_rate * final.ot_hours) as ot_amount,
           -- خصم الغياب بيتحسب من الأساسي، وللشهري بس: العامل اليومي
           -- الغياب بطبيعته مش بيكسّبه فماينفعش يتخصم منه تاني.
           case when final.basic_accrual = 'monthly'
                then money_round(final.day_value *
                       (final.excused * v_excused_days + final.unexcused * v_unexcused_days))
                else 0 end                               as absence_ded
      from final
  )
  select
    amounts.id,
    amounts.name,
    amounts.components,
    amounts.gross,
    round(amounts.day_fraction_sum, 2),
    amounts.excused,
    amounts.unexcused,
    round(amounts.ot_hours, 2),
    amounts.ot_amount,
    amounts.absence_ded,
    (amounts.gross + amounts.ot_amount - amounts.absence_ded)::bigint,
    amounts.balance_before,
    (amounts.balance_before + amounts.gross + amounts.ot_amount - amounts.absence_ded)::bigint,
    amounts.installment,
    greatest(0,
      amounts.balance_before + amounts.gross + amounts.ot_amount
      - amounts.absence_ded - amounts.installment)::bigint
  from amounts
  order by amounts.name;
end $function$;

CREATE OR REPLACE FUNCTION public.finalize_payroll_run(p_month integer, p_year integer, p_by text)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare
  v_run uuid;
  v_status text;
  r record;
  v_date date := (make_date(p_year, p_month, 1) + interval '1 month - 1 day')::date;
begin
  select id, status into v_run, v_status
    from payroll_runs where month = p_month and year = p_year;

  if v_run is null then
    insert into payroll_runs (month, year) values (p_month, p_year) returning id into v_run;
  elsif v_status = 'finalized' then
    raise exception 'الشهر ده مقفول بالفعل';
  end if;

  for r in select * from compute_payroll(p_month, p_year) loop
    -- المرتب المستحق
    if r.gross_earned > 0 then
      insert into ledger_entries (employee_id, entry_type, amount, entry_date,
                                  description, payroll_run_id, recorded_by)
      values (r.employee_id, 'salary_earned', r.gross_earned, v_date,
              'مرتب ' || p_month || '/' || p_year, v_run, p_by);
    end if;

    if r.overtime_amount > 0 then
      insert into ledger_entries (employee_id, entry_type, amount, entry_date,
                                  description, payroll_run_id, recorded_by)
      values (r.employee_id, 'overtime', r.overtime_amount, v_date,
              'إضافي ' || r.overtime_hours || ' ساعة', v_run, p_by);
    end if;

    if r.absence_deduction > 0 then
      insert into ledger_entries (employee_id, entry_type, amount, entry_date,
                                  description, payroll_run_id, recorded_by)
      values (r.employee_id, 'absence_deduction', -r.absence_deduction, v_date,
              'خصم غياب: ' || r.days_absent_excused || ' بإذن، '
                           || r.days_absent_unexcused || ' بدون إذن', v_run, p_by);
    end if;

    -- كل أرقام القسيمة snapshot وقت الإقفال.
    -- ممنوع تحسب مرتب شهر قديم من الراتب الحالي.
    insert into payslips (
      payroll_run_id, employee_id, components_snapshot, gross_earned,
      days_present, days_absent_excused, days_absent_unexcused,
      overtime_hours, overtime_amount, absence_deduction,
      net_earned, balance_before, balance_after
    ) values (
      v_run, r.employee_id, r.components_snapshot, r.gross_earned,
      r.days_present, r.days_absent_excused, r.days_absent_unexcused,
      r.overtime_hours, r.overtime_amount, r.absence_deduction,
      r.net_earned, r.balance_before, r.balance_after
    );
  end loop;

  update payroll_runs
     set status = 'finalized', finalized_at = now(), finalized_by = p_by
   where id = v_run;

  return v_run;
end $function$;

CREATE OR REPLACE FUNCTION public.compute_settlement_salary(p_employee uuid, p_last_day date)
 RETURNS bigint
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
AS $function$
declare
  s              jsonb;
  v_shift        numeric;
  v_working_days numeric;
  v_divisor      numeric;
  v_excused      numeric;
  v_unexcused    numeric;
  v_start        date := date_trunc('month', p_last_day)::date;
  v_fraction     numeric := 0;
  v_excused_n    int := 0;
  v_unexcused_n  int := 0;
  v_gross        bigint := 0;
  v_basic        numeric := 0;
  v_basic_accrual text;
  v_deduction    bigint := 0;
begin
  select jsonb_object_agg(key, value) into s from settings;
  v_shift        := coalesce((s->>'standard_shift_hours')::numeric, 8);
  v_working_days := coalesce((s->>'standard_working_days')::numeric, 26);
  v_divisor      := coalesce((s->>'day_divisor')::numeric, 30);
  v_excused      := coalesce((s->>'absence_excused_days')::numeric, 1);
  v_unexcused    := coalesce((s->>'absence_unexcused_days')::numeric, 2);
  if v_shift = 0 then v_shift := 8; end if;
  if v_divisor = 0 then v_divisor := 30; end if;

  select coalesce(sum(case when status = 'present'
                           then least(hours_worked, v_shift) / v_shift else 0 end), 0),
         count(*) filter (where status = 'absent_excused'),
         count(*) filter (where status = 'absent_unexcused')
    into v_fraction, v_excused_n, v_unexcused_n
    from attendance
   where employee_id = p_employee and date between v_start and p_last_day;

  select case when t.accrual = 'monthly' then esc.amount::numeric
              else esc.amount::numeric * v_working_days end,
         t.accrual
    into v_basic, v_basic_accrual
    from employee_salary_components esc
    join salary_component_types t on t.id = esc.component_type_id
   where esc.employee_id = p_employee and t.is_basic and t.is_active;

  -- المكوّن الشهري بيتحسب بنسبة أيام الشهر اللي اشتغلها فعلاً،
  -- واللي بيوم الحضور بنسبة حضوره — عشان مايتحاسبش على شهر كامل
  -- وهو مشتغلش غير نص الشهر.
  select coalesce(sum(
    case when t.accrual = 'monthly'
         then round(esc.amount::numeric
                    * (extract(day from p_last_day)::numeric
                       / extract(day from (date_trunc('month', p_last_day)
                                           + interval '1 month - 1 day'))::numeric))
         else round(esc.amount::numeric * v_fraction) end
  ), 0)::bigint into v_gross
    from employee_salary_components esc
    join salary_component_types t on t.id = esc.component_type_id
   where esc.employee_id = p_employee and t.is_active;

  if coalesce(v_basic_accrual, 'monthly') = 'monthly' then
    v_deduction := money_round(
      money_round(coalesce(v_basic, 0) / v_divisor)
      * (v_excused_n * v_excused + v_unexcused_n * v_unexcused));
  end if;

  return greatest(0, v_gross - v_deduction);
end $function$;

CREATE OR REPLACE FUNCTION public.finalize_settlement(p_settlement uuid, p_by text)
 RETURNS bigint
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare
  st       settlements%rowtype;
  item     jsonb;
  v_date   date;
  v_bal    bigint;
  v_amount bigint;
begin
  select * into st from settlements where id = p_settlement;
  if st.id is null then raise exception 'التصفية مش موجودة'; end if;
  if st.status = 'finalized' then raise exception 'التصفية مقفولة بالفعل'; end if;

  v_date := st.last_working_day;

  -- مرتب الفترة
  if st.computed_salary > 0 then
    insert into ledger_entries (employee_id, entry_type, amount, entry_date,
                                description, settlement_id, recorded_by)
    values (st.employee_id, 'salary_earned', st.computed_salary, v_date,
            'مرتب فترة إنهاء الخدمة', p_settlement, p_by);
  end if;

  -- البنود اليدوية (مكافأة نهاية خدمة، رصيد إجازات، خصم عهدة…)
  for item in select * from jsonb_array_elements(coalesce(st.manual_items,'[]'::jsonb)) loop
    v_amount := (item->>'amount')::bigint;
    if v_amount = 0 then continue; end if;

    insert into ledger_entries (employee_id, entry_type, amount, entry_date,
                                description, settlement_id, recorded_by)
    values (st.employee_id,
            case when v_amount > 0 then 'bonus'::entry_type
                 else 'other_deduction'::entry_type end,
            v_amount, v_date,
            coalesce(nullif(btrim(item->>'label'), ''), 'بند تصفية'),
            p_settlement, p_by);
  end loop;

  -- الرصيد بعد كل البنود — ده اللي بيتصفّى
  select coalesce(sum(amount), 0) into v_bal
    from ledger_entries where employee_id = st.employee_id and not is_voided;

  if v_bal > 0 then
    -- المصنع بيدفع للعامل
    insert into ledger_entries (employee_id, entry_type, amount, entry_date,
                                description, settlement_id, recorded_by)
    values (st.employee_id, 'cash_out', -v_bal, v_date,
            'صرف مستحقات إنهاء الخدمة', p_settlement, p_by);
  elsif v_bal < 0 then
    -- العامل بيرد الباقي عليه
    insert into ledger_entries (employee_id, entry_type, amount, entry_date,
                                description, settlement_id, recorded_by)
    values (st.employee_id, 'cash_in', -v_bal, v_date,
            'تحصيل مديونية إنهاء الخدمة', p_settlement, p_by);
  end if;

  -- التأكد إن الحساب قفل على صفر بالظبط، وإلا الترانزاكشن كلها ترجع
  select coalesce(sum(amount), 0) into v_bal
    from ledger_entries where employee_id = st.employee_id and not is_voided;
  if v_bal <> 0 then
    raise exception 'التصفية ما قفلتش على صفر (الرصيد: %)', v_bal;
  end if;

  update settlements
     set status = 'finalized', final_amount = st.computed_salary,
         finalized_at = now(), finalized_by = p_by
   where id = p_settlement;

  update employees
     set is_active = false, end_date = st.last_working_day,
         termination_reason = st.reason
   where id = st.employee_id;

  return 0;
end $function$;

CREATE OR REPLACE FUNCTION public.create_bonus_batch(p_description text, p_entry_date date, p_recorded_by text, p_items jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare
  v_batch uuid;
  v_count int;
begin
  if p_description is null or btrim(p_description) = '' then
    raise exception 'وصف الدفعة مطلوب';
  end if;
  if p_items is null or jsonb_array_length(p_items) = 0 then
    raise exception 'مفيش موظفين في الدفعة';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_items) i
    where (i->>'amount')::bigint <= 0
  ) then
    raise exception 'كل المبالغ لازم تكون أكبر من صفر';
  end if;

  insert into bonus_batches (description, entry_date, created_by)
  values (btrim(p_description), p_entry_date, p_recorded_by)
  returning id into v_batch;

  insert into ledger_entries (
    employee_id, entry_type, amount, entry_date, description,
    batch_id, recorded_by
  )
  select (i->>'employee_id')::uuid, 'bonus', (i->>'amount')::bigint,
         p_entry_date, btrim(p_description), v_batch, p_recorded_by
  from jsonb_array_elements(p_items) i;

  get diagnostics v_count = row_count;
  if v_count = 0 then
    raise exception 'ما اتسجلتش أي حركة';
  end if;

  return v_batch;
end $function$;

CREATE OR REPLACE FUNCTION public.void_bonus_batch(p_batch uuid, p_reason text, p_by text)
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare v_count int;
begin
  if p_reason is null or btrim(p_reason) = '' then
    raise exception 'سبب الإلغاء مطلوب';
  end if;

  update bonus_batches
     set is_voided = true, voided_reason = btrim(p_reason),
         voided_by = p_by, voided_at = now()
   where id = p_batch and not is_voided;

  update ledger_entries
     set is_voided = true, voided_reason = btrim(p_reason),
         voided_by = p_by, voided_at = now()
   where batch_id = p_batch and not is_voided;

  get diagnostics v_count = row_count;
  return v_count;
end $function$;

-- ---------------------------------------------------------------------
-- ٩. الـ triggers
-- ---------------------------------------------------------------------
CREATE TRIGGER audit_employees AFTER INSERT OR DELETE OR UPDATE ON public.employees FOR EACH ROW EXECUTE FUNCTION fn_audit();
CREATE TRIGGER audit_ledger AFTER INSERT OR DELETE OR UPDATE ON public.ledger_entries FOR EACH ROW EXECUTE FUNCTION fn_audit();
CREATE TRIGGER audit_payroll_runs AFTER INSERT OR DELETE OR UPDATE ON public.payroll_runs FOR EACH ROW EXECUTE FUNCTION fn_audit();
CREATE TRIGGER audit_settlements AFTER INSERT OR DELETE OR UPDATE ON public.settlements FOR EACH ROW EXECUTE FUNCTION fn_audit();
CREATE TRIGGER audit_bonus_batches AFTER INSERT OR DELETE OR UPDATE ON public.bonus_batches FOR EACH ROW EXECUTE FUNCTION fn_audit();
CREATE TRIGGER audit_components AFTER INSERT OR DELETE OR UPDATE ON public.employee_salary_components FOR EACH ROW EXECUTE FUNCTION fn_audit_components();

-- ---------------------------------------------------------------------
-- ١٠. الصلاحيات (RLS)
--
-- ده مكان التنفيذ الحقيقي للأدوار — مش إخفاء الأزرار في الواجهة.
-- لو الأزرار اتخفت بس، أي حد يقدر يبعت طلب مباشر للـ API ويعدّل.
-- القراءة لأي عضو، والكتابة للمحرّر بس.
-- ---------------------------------------------------------------------
alter table app_users enable row level security;
alter table attendance enable row level security;
alter table audit_log enable row level security;
alter table bonus_batches enable row level security;
alter table employee_salary_components enable row level security;
alter table employees enable row level security;
alter table ledger_entries enable row level security;
alter table payroll_runs enable row level security;
alter table payslips enable row level security;
alter table repayment_plans enable row level security;
alter table salary_component_types enable row level security;
alter table settings enable row level security;
alter table settlements enable row level security;

-- العضو يشوف صفه هو بس — مفيش داعي يشوف باقي الأعضاء
create policy app_users_self_read on app_users as permissive for select to authenticated using ((user_id = auth.uid()));

-- السجل للقراءة بس، ومحدش بيكتب فيه غير الـ triggers
create policy audit_read_only on audit_log as permissive for select to authenticated using (is_app_user());

do $rls$
declare t text;
begin
  foreach t in array array[
    'attendance', 'bonus_batches', 'employee_salary_components', 'employees',
    'ledger_entries', 'payroll_runs', 'payslips', 'repayment_plans',
    'salary_component_types', 'settings', 'settlements'
  ] loop
    execute format('create policy app_user_read on public.%I for select to authenticated using (is_app_user())', t);
    execute format('create policy editor_insert on public.%I for insert to authenticated with check (is_editor())', t);
    execute format('create policy editor_update on public.%I for update to authenticated using (is_editor()) with check (is_editor())', t);
    execute format('create policy editor_delete on public.%I for delete to authenticated using (is_editor())', t);
  end loop;
end $rls$;

-- الدفتر append-only. RESTRICTIVE عشان تتجمع بـ AND مع الباقي —
-- لو كانت PERMISSIVE كانت هتتجمع بـ OR وما كانتش هتمنع حاجة.
create policy no_delete_ledger on ledger_entries as restrictive for delete to authenticated using (false);

-- ---------------------------------------------------------------------
-- ١١. البيانات المرجعية
-- النظام مايشتغلش من غيرها. مفيش أي بيانات عمال هنا.
-- ---------------------------------------------------------------------
insert into settings (key, value) values
  ('factory_name',           'المصنع'),
  ('company_address',        ''),
  ('company_phone',          ''),
  ('company_cr',             ''),
  ('company_tax',            ''),
  ('day_divisor',            '30'),
  ('standard_shift_hours',   '8'),
  ('standard_working_days',  '26'),
  ('absence_excused_days',   '1'),
  ('absence_unexcused_days', '2'),
  ('advance_cap_percent',    '50'),
  ('weekly_rest_days',       '5'),
  ('overtime_mode',          'auto'),
  ('overtime_fixed_rate',    '0'),
  ('opening_balances_done',  'false')
on conflict (key) do nothing;

insert into salary_component_types (name, accrual, is_basic, counts_toward_advance_cap, sort_order) values
  ('أساسي',         'monthly', true,  true, 1),
  ('بدل وجبة',      'monthly', false, true, 2),
  ('بدل انتقالات',  'monthly', false, true, 3)
on conflict (name) do nothing;

-- ---------------------------------------------------------------------
-- ١٢. حسابات الدخول
--
-- الحسابات نفسها بتتعمل من Supabase Auth (Dashboard → Authentication →
-- Users)، وبعدين بتتضاف هنا. من غير الصف ده الحساب مايشوفش أي داتا
-- مهما كان عنده حساب Auth.
--
-- مثال:
--   insert into app_users (user_id, email, display_name, role)
--   values ('<uuid من auth.users>', 'essam@example.com', 'عصام', 'editor');
-- ---------------------------------------------------------------------
