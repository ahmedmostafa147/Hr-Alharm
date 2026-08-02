import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./supabase/database.types";
import { toBigInt } from "./money";
import { orThrow } from "./db";
import type { SalaryComponent } from "./ledger";

export type DB = SupabaseClient<Database>;

export interface ComponentType {
  id: string;
  name: string;
  accrual: "monthly" | "per_attended_day";
  isBasic: boolean;
  countsTowardAdvanceCap: boolean;
  sortOrder: number;
}

export interface EmployeeComponent extends SalaryComponent {
  typeId: string;
}

export async function loadComponentTypes(
  supabase: DB,
  includeInactive = false,
): Promise<ComponentType[]> {
  let q = supabase
    .from("salary_component_types")
    .select(
      "id, name, accrual, is_basic, counts_toward_advance_cap, sort_order",
    )
    .order("sort_order")
    .order("name");

  if (!includeInactive) q = q.eq("is_active", true);

  const data = orThrow(await q, "أنواع مكوّنات المرتب");
  return (data ?? []).map((t) => ({
    id: t.id,
    name: t.name,
    accrual: t.accrual,
    isBasic: t.is_basic,
    countsTowardAdvanceCap: t.counts_toward_advance_cap,
    sortOrder: t.sort_order,
  }));
}

/** مكوّنات مرتب عامل واحد */
export async function loadEmployeeComponents(
  supabase: DB,
  employeeId: string,
): Promise<EmployeeComponent[]> {
  const data = orThrow(
    await supabase
      .from("employee_salary_components")
      .select(
        "component_type_id, amount, salary_component_types(id, name, accrual, is_basic, counts_toward_advance_cap, sort_order, is_active)",
      )
      .eq("employee_id", employeeId),
    "مكوّنات مرتب العامل",
  );

  return (data ?? [])
    .filter((r) => r.salary_component_types?.is_active)
    .map((r) => ({
      typeId: r.component_type_id,
      name: r.salary_component_types!.name,
      amount: toBigInt(r.amount),
      accrual: r.salary_component_types!.accrual,
      isBasic: r.salary_component_types!.is_basic,
      countsTowardAdvanceCap:
        r.salary_component_types!.counts_toward_advance_cap,
    }))
    .sort((a, b) => Number(b.isBasic) - Number(a.isBasic));
}

/** مكوّنات كل الموظفين مرة واحدة — للوحات اللي بتعرض الكل */
export async function loadAllComponents(
  supabase: DB,
): Promise<Map<string, EmployeeComponent[]>> {
  const data = orThrow(
    await supabase
      .from("employee_salary_components")
      .select(
        "employee_id, component_type_id, amount, salary_component_types(name, accrual, is_basic, counts_toward_advance_cap, is_active)",
      ),
    "مكوّنات المرتبات",
  );

  const map = new Map<string, EmployeeComponent[]>();
  for (const r of data ?? []) {
    const t = r.salary_component_types;
    if (!t?.is_active) continue;
    const list = map.get(r.employee_id) ?? [];
    list.push({
      typeId: r.component_type_id,
      name: t.name,
      amount: toBigInt(r.amount),
      accrual: t.accrual,
      isBasic: t.is_basic,
      countsTowardAdvanceCap: t.counts_toward_advance_cap,
    });
    map.set(r.employee_id, list);
  }
  return map;
}

export async function loadBalances(supabase: DB): Promise<Map<string, bigint>> {
  const data = orThrow(
    await supabase.from("employee_balances").select("id, balance"),
    "أرصدة العمال",
  );
  const map = new Map<string, bigint>();
  for (const r of data ?? []) {
    if (r.id) map.set(r.id, toBigInt(r.balance ?? 0));
  }
  return map;
}

export async function loadBalance(
  supabase: DB,
  employeeId: string,
): Promise<bigint> {
  const data = orThrow(
    await supabase
      .from("employee_balances")
      .select("balance")
      .eq("id", employeeId)
      .maybeSingle(),
    "رصيد العامل",
  );
  return toBigInt(data?.balance ?? 0);
}

export const ACCRUAL_LABEL: Record<ComponentType["accrual"], string> = {
  monthly: "شهري ثابت",
  per_attended_day: "بيوم الحضور",
};

/** الوحدة اللي المبلغ متخزن بيها — بيتعرض في الشاشة عشان مفيش لبس */
export const ACCRUAL_UNIT: Record<ComponentType["accrual"], string> = {
  monthly: "جنيه/شهر",
  per_attended_day: "جنيه/يوم حضور",
};
