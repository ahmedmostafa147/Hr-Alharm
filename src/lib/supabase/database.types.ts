/**
 * أنواع قاعدة البيانات — مولّدة من السكيما عن طريق Supabase.
 * لإعادة التوليد بعد أي migration استخدم `generate_typescript_types`.
 * متعدّلش الملف ده بإيدك.
 *
 * ملاحظة على الفلوس: أعمدة BIGINT بترجع من PostgREST كـ JSON number.
 * الكود بيحوّلها لـ bigint فورًا عند الحدود عن طريق toBigInt()
 * وكل الحسابات بتتم بـ bigint.
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "14.15"
  }
  public: {
    Tables: {
      customers: {
        Row: {
          address: string | null
          created_at: string
          id: string
          is_active: boolean
          is_vat: boolean
          name: string
          notes: string | null
          phone: string | null
          tax_number: string | null
        }
        Insert: {
          address?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          is_vat?: boolean
          name: string
          notes?: string | null
          phone?: string | null
          tax_number?: string | null
        }
        Update: {
          address?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          is_vat?: boolean
          name?: string
          notes?: string | null
          phone?: string | null
          tax_number?: string | null
        }
        Relationships: []
      }
      product_items: {
        Row: {
          category: string
          created_at: string
          id: string
          is_active: boolean
          name: string
          sort_order: number
        }
        Insert: {
          category: string
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          sort_order?: number
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      invoices: {
        Row: {
          created_at: string
          created_by: string
          customer_id: string
          id: string
          invoice_date: string
          is_voided: boolean
          kind: string
          notes: string | null
          number: number
          subtotal: number
          total: number
          vat_amount: number
          vat_rate: number
          voided_at: string | null
          voided_by: string | null
          voided_reason: string | null
        }
        Insert: {
          created_at?: string
          created_by: string
          customer_id: string
          id?: string
          invoice_date: string
          is_voided?: boolean
          kind: string
          notes?: string | null
          number: number
          subtotal?: number
          total?: number
          vat_amount?: number
          vat_rate?: number
          voided_at?: string | null
          voided_by?: string | null
          voided_reason?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string
          customer_id?: string
          id?: string
          invoice_date?: string
          is_voided?: boolean
          kind?: string
          notes?: string | null
          number?: number
          subtotal?: number
          total?: number
          vat_amount?: number
          vat_rate?: number
          voided_at?: string | null
          voided_by?: string | null
          voided_reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invoices_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customer_balances"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_items: {
        Row: {
          description: string | null
          id: string
          invoice_id: string
          item_id: string
          line_total: number
          quantity_kg: number
          size: string | null
          sort_order: number
          unit_price: number
        }
        Insert: {
          description?: string | null
          id?: string
          invoice_id: string
          item_id: string
          line_total: number
          quantity_kg: number
          size?: string | null
          sort_order?: number
          unit_price: number
        }
        Update: {
          description?: string | null
          id?: string
          invoice_id?: string
          item_id?: string
          line_total?: number
          quantity_kg?: number
          size?: string | null
          sort_order?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "invoice_items_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_items_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "product_items"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_ledger: {
        Row: {
          amount: number
          customer_id: string
          description: string | null
          entry_date: string
          entry_type: string
          id: string
          invoice_id: string | null
          is_voided: boolean
          recorded_at: string
          recorded_by: string
          voided_at: string | null
          voided_by: string | null
          voided_reason: string | null
        }
        Insert: {
          amount: number
          customer_id: string
          description?: string | null
          entry_date: string
          entry_type: string
          id?: string
          invoice_id?: string | null
          is_voided?: boolean
          recorded_at?: string
          recorded_by: string
          voided_at?: string | null
          voided_by?: string | null
          voided_reason?: string | null
        }
        Update: {
          amount?: number
          customer_id?: string
          description?: string | null
          entry_date?: string
          entry_type?: string
          id?: string
          invoice_id?: string | null
          is_voided?: boolean
          recorded_at?: string
          recorded_by?: string
          voided_at?: string | null
          voided_by?: string | null
          voided_reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "customer_ledger_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_ledger_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customer_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_ledger_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      suppliers: {
        Row: { address: string | null; created_at: string; id: string; is_active: boolean; is_vat: boolean; name: string; notes: string | null; phone: string | null; tax_number: string | null }
        Insert: { address?: string | null; created_at?: string; id?: string; is_active?: boolean; is_vat?: boolean; name: string; notes?: string | null; phone?: string | null; tax_number?: string | null }
        Update: { address?: string | null; created_at?: string; id?: string; is_active?: boolean; is_vat?: boolean; name?: string; notes?: string | null; phone?: string | null; tax_number?: string | null }
        Relationships: []
      }
      material_items: {
        Row: { category: string; created_at: string; id: string; is_active: boolean; name: string; sort_order: number; unit: string }
        Insert: { category: string; created_at?: string; id?: string; is_active?: boolean; name: string; sort_order?: number; unit?: string }
        Update: { category?: string; created_at?: string; id?: string; is_active?: boolean; name?: string; sort_order?: number; unit?: string }
        Relationships: []
      }
      purchase_invoices: {
        Row: { created_at: string; created_by: string; id: string; invoice_date: string; is_voided: boolean; kind: string; notes: string | null; number: number; subtotal: number; supplier_id: string; supplier_ref: string | null; total: number; vat_amount: number; vat_rate: number; voided_at: string | null; voided_by: string | null; voided_reason: string | null }
        Insert: { created_at?: string; created_by: string; id?: string; invoice_date: string; is_voided?: boolean; kind: string; notes?: string | null; number: number; subtotal?: number; supplier_id: string; supplier_ref?: string | null; total?: number; vat_amount?: number; vat_rate?: number; voided_at?: string | null; voided_by?: string | null; voided_reason?: string | null }
        Update: { created_at?: string; created_by?: string; id?: string; invoice_date?: string; is_voided?: boolean; kind?: string; notes?: string | null; number?: number; subtotal?: number; supplier_id?: string; supplier_ref?: string | null; total?: number; vat_amount?: number; vat_rate?: number; voided_at?: string | null; voided_by?: string | null; voided_reason?: string | null }
        Relationships: [
          { foreignKeyName: "purchase_invoices_supplier_id_fkey"; columns: ["supplier_id"]; isOneToOne: false; referencedRelation: "suppliers"; referencedColumns: ["id"] },
          { foreignKeyName: "purchase_invoices_supplier_id_fkey"; columns: ["supplier_id"]; isOneToOne: false; referencedRelation: "supplier_balances"; referencedColumns: ["id"] },
        ]
      }
      purchase_items: {
        Row: { description: string | null; id: string; line_total: number; material_id: string; purchase_id: string; quantity_kg: number; sort_order: number; unit_price: number }
        Insert: { description?: string | null; id?: string; line_total: number; material_id: string; purchase_id: string; quantity_kg: number; sort_order?: number; unit_price: number }
        Update: { description?: string | null; id?: string; line_total?: number; material_id?: string; purchase_id?: string; quantity_kg?: number; sort_order?: number; unit_price?: number }
        Relationships: [
          { foreignKeyName: "purchase_items_purchase_id_fkey"; columns: ["purchase_id"]; isOneToOne: false; referencedRelation: "purchase_invoices"; referencedColumns: ["id"] },
          { foreignKeyName: "purchase_items_material_id_fkey"; columns: ["material_id"]; isOneToOne: false; referencedRelation: "material_items"; referencedColumns: ["id"] },
        ]
      }
      supplier_ledger: {
        Row: { amount: number; description: string | null; entry_date: string; entry_type: string; id: string; is_voided: boolean; purchase_id: string | null; recorded_at: string; recorded_by: string; supplier_id: string; voided_at: string | null; voided_by: string | null; voided_reason: string | null }
        Insert: { amount: number; description?: string | null; entry_date: string; entry_type: string; id?: string; is_voided?: boolean; purchase_id?: string | null; recorded_at?: string; recorded_by: string; supplier_id: string; voided_at?: string | null; voided_by?: string | null; voided_reason?: string | null }
        Update: { amount?: number; description?: string | null; entry_date?: string; entry_type?: string; id?: string; is_voided?: boolean; purchase_id?: string | null; recorded_at?: string; recorded_by?: string; supplier_id?: string; voided_at?: string | null; voided_by?: string | null; voided_reason?: string | null }
        Relationships: [
          { foreignKeyName: "supplier_ledger_supplier_id_fkey"; columns: ["supplier_id"]; isOneToOne: false; referencedRelation: "suppliers"; referencedColumns: ["id"] },
          { foreignKeyName: "supplier_ledger_supplier_id_fkey"; columns: ["supplier_id"]; isOneToOne: false; referencedRelation: "supplier_balances"; referencedColumns: ["id"] },
          { foreignKeyName: "supplier_ledger_purchase_id_fkey"; columns: ["purchase_id"]; isOneToOne: false; referencedRelation: "purchase_invoices"; referencedColumns: ["id"] },
        ]
      }
      app_users: {
        Row: {
          created_at: string
          display_name: string
          email: string
          role: string
          user_id: string
        }
        Insert: {
          created_at?: string
          display_name: string
          email: string
          role?: string
          user_id: string
        }
        Update: {
          created_at?: string
          display_name?: string
          email?: string
          role?: string
          user_id?: string
        }
        Relationships: []
      }
      attendance: {
        Row: {
          date: string
          employee_id: string
          hours_worked: number
          id: string
          note: string | null
          overtime_hours: number
          recorded_at: string
          recorded_by: string
          status: Database["public"]["Enums"]["attendance_status"]
        }
        Insert: {
          date: string
          employee_id: string
          hours_worked?: number
          id?: string
          note?: string | null
          overtime_hours?: number
          recorded_at?: string
          recorded_by: string
          status: Database["public"]["Enums"]["attendance_status"]
        }
        Update: {
          date?: string
          employee_id?: string
          hours_worked?: number
          id?: string
          note?: string | null
          overtime_hours?: number
          recorded_at?: string
          recorded_by?: string
          status?: Database["public"]["Enums"]["attendance_status"]
        }
        Relationships: [
          {
            foreignKeyName: "attendance_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employee_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          id: string
          new_value: Json | null
          old_value: Json | null
          performed_at: string
          performed_by: string | null
          record_id: string | null
          table_name: string
        }
        Insert: {
          action: string
          id?: string
          new_value?: Json | null
          old_value?: Json | null
          performed_at?: string
          performed_by?: string | null
          record_id?: string | null
          table_name: string
        }
        Update: {
          action?: string
          id?: string
          new_value?: Json | null
          old_value?: Json | null
          performed_at?: string
          performed_by?: string | null
          record_id?: string | null
          table_name?: string
        }
        Relationships: []
      }
      bonus_batches: {
        Row: {
          created_at: string
          created_by: string
          description: string
          entry_date: string
          id: string
          is_voided: boolean
          voided_at: string | null
          voided_by: string | null
          voided_reason: string | null
        }
        Insert: {
          created_at?: string
          created_by: string
          description: string
          entry_date: string
          id?: string
          is_voided?: boolean
          voided_at?: string | null
          voided_by?: string | null
          voided_reason?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string
          description?: string
          entry_date?: string
          id?: string
          is_voided?: boolean
          voided_at?: string | null
          voided_by?: string | null
          voided_reason?: string | null
        }
        Relationships: []
      }
      employee_salary_components: {
        Row: {
          amount: number
          component_type_id: string
          employee_id: string
        }
        Insert: {
          amount: number
          component_type_id: string
          employee_id: string
        }
        Update: {
          amount?: number
          component_type_id?: string
          employee_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "employee_salary_components_component_type_id_fkey"
            columns: ["component_type_id"]
            isOneToOne: false
            referencedRelation: "salary_component_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_salary_components_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employee_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_salary_components_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      employees: {
        Row: {
          created_at: string
          end_date: string | null
          id: string
          is_active: boolean
          job_title: string | null
          name: string
          national_id: string | null
          phone: string | null
          start_date: string
          termination_reason: string | null
        }
        Insert: {
          created_at?: string
          end_date?: string | null
          id?: string
          is_active?: boolean
          job_title?: string | null
          name: string
          national_id?: string | null
          phone?: string | null
          start_date: string
          termination_reason?: string | null
        }
        Update: {
          created_at?: string
          end_date?: string | null
          id?: string
          is_active?: boolean
          job_title?: string | null
          name?: string
          national_id?: string | null
          phone?: string | null
          start_date?: string
          termination_reason?: string | null
        }
        Relationships: []
      }
      ledger_entries: {
        Row: {
          amount: number
          batch_id: string | null
          description: string | null
          employee_id: string
          entry_date: string
          entry_type: Database["public"]["Enums"]["entry_type"]
          id: string
          is_voided: boolean
          payroll_run_id: string | null
          recorded_at: string
          recorded_by: string
          repayment_plan_id: string | null
          settlement_id: string | null
          voided_at: string | null
          voided_by: string | null
          voided_reason: string | null
        }
        Insert: {
          amount: number
          batch_id?: string | null
          description?: string | null
          employee_id: string
          entry_date: string
          entry_type: Database["public"]["Enums"]["entry_type"]
          id?: string
          is_voided?: boolean
          payroll_run_id?: string | null
          recorded_at?: string
          recorded_by: string
          repayment_plan_id?: string | null
          settlement_id?: string | null
          voided_at?: string | null
          voided_by?: string | null
          voided_reason?: string | null
        }
        Update: {
          amount?: number
          batch_id?: string | null
          description?: string | null
          employee_id?: string
          entry_date?: string
          entry_type?: Database["public"]["Enums"]["entry_type"]
          id?: string
          is_voided?: boolean
          payroll_run_id?: string | null
          recorded_at?: string
          recorded_by?: string
          repayment_plan_id?: string | null
          settlement_id?: string | null
          voided_at?: string | null
          voided_by?: string | null
          voided_reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ledger_entries_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "bonus_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ledger_entries_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employee_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ledger_entries_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ledger_entries_payroll_run_id_fkey"
            columns: ["payroll_run_id"]
            isOneToOne: false
            referencedRelation: "payroll_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ledger_entries_repayment_plan_id_fkey"
            columns: ["repayment_plan_id"]
            isOneToOne: false
            referencedRelation: "repayment_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ledger_entries_settlement_id_fkey"
            columns: ["settlement_id"]
            isOneToOne: false
            referencedRelation: "settlements"
            referencedColumns: ["id"]
          },
        ]
      }
      payroll_runs: {
        Row: {
          created_at: string
          finalized_at: string | null
          finalized_by: string | null
          id: string
          month: number
          status: string
          year: number
        }
        Insert: {
          created_at?: string
          finalized_at?: string | null
          finalized_by?: string | null
          id?: string
          month: number
          status?: string
          year: number
        }
        Update: {
          created_at?: string
          finalized_at?: string | null
          finalized_by?: string | null
          id?: string
          month?: number
          status?: string
          year?: number
        }
        Relationships: []
      }
      payslips: {
        Row: {
          absence_deduction: number
          balance_after: number
          balance_before: number
          components_snapshot: Json
          created_at: string
          days_absent_excused: number
          days_absent_unexcused: number
          days_present: number
          employee_id: string
          gross_earned: number
          id: string
          net_earned: number
          other_deductions: number
          overtime_amount: number
          overtime_hours: number
          payroll_run_id: string
        }
        Insert: {
          absence_deduction?: number
          balance_after: number
          balance_before: number
          components_snapshot?: Json
          created_at?: string
          days_absent_excused?: number
          days_absent_unexcused?: number
          days_present?: number
          employee_id: string
          gross_earned?: number
          id?: string
          net_earned: number
          other_deductions?: number
          overtime_amount?: number
          overtime_hours?: number
          payroll_run_id: string
        }
        Update: {
          absence_deduction?: number
          balance_after?: number
          balance_before?: number
          components_snapshot?: Json
          created_at?: string
          days_absent_excused?: number
          days_absent_unexcused?: number
          days_present?: number
          employee_id?: string
          gross_earned?: number
          id?: string
          net_earned?: number
          other_deductions?: number
          overtime_amount?: number
          overtime_hours?: number
          payroll_run_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payslips_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employee_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payslips_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payslips_payroll_run_id_fkey"
            columns: ["payroll_run_id"]
            isOneToOne: false
            referencedRelation: "payroll_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      repayment_plans: {
        Row: {
          created_at: string
          created_by: string
          employee_id: string
          id: string
          monthly_amount: number
          months: number
          start_month: string
          status: string
          total_amount: number
        }
        Insert: {
          created_at?: string
          created_by: string
          employee_id: string
          id?: string
          monthly_amount: number
          months: number
          start_month: string
          status?: string
          total_amount: number
        }
        Update: {
          created_at?: string
          created_by?: string
          employee_id?: string
          id?: string
          monthly_amount?: number
          months?: number
          start_month?: string
          status?: string
          total_amount?: number
        }
        Relationships: [
          {
            foreignKeyName: "repayment_plans_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employee_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "repayment_plans_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      salary_component_types: {
        Row: {
          accrual: Database["public"]["Enums"]["accrual_method"]
          counts_toward_advance_cap: boolean
          created_at: string
          id: string
          is_active: boolean
          is_basic: boolean
          name: string
          sort_order: number
        }
        Insert: {
          accrual: Database["public"]["Enums"]["accrual_method"]
          counts_toward_advance_cap?: boolean
          created_at?: string
          id?: string
          is_active?: boolean
          is_basic?: boolean
          name: string
          sort_order?: number
        }
        Update: {
          accrual?: Database["public"]["Enums"]["accrual_method"]
          counts_toward_advance_cap?: boolean
          created_at?: string
          id?: string
          is_active?: boolean
          is_basic?: boolean
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      settings: {
        Row: {
          key: string
          updated_at: string
          updated_by: string | null
          value: string
        }
        Insert: {
          key: string
          updated_at?: string
          updated_by?: string | null
          value: string
        }
        Update: {
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: string
        }
        Relationships: []
      }
      settlements: {
        Row: {
          balance_before: number
          computed_salary: number
          created_at: string
          created_by: string
          employee_id: string
          final_amount: number
          finalized_at: string | null
          finalized_by: string | null
          id: string
          last_working_day: string
          manual_items: Json
          reason: string | null
          status: string
        }
        Insert: {
          balance_before?: number
          computed_salary?: number
          created_at?: string
          created_by: string
          employee_id: string
          final_amount?: number
          finalized_at?: string | null
          finalized_by?: string | null
          id?: string
          last_working_day: string
          manual_items?: Json
          reason?: string | null
          status?: string
        }
        Update: {
          balance_before?: number
          computed_salary?: number
          created_at?: string
          created_by?: string
          employee_id?: string
          final_amount?: number
          finalized_at?: string | null
          finalized_by?: string | null
          id?: string
          last_working_day?: string
          manual_items?: Json
          reason?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "settlements_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employee_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "settlements_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      customer_balances: {
        Row: {
          balance: number | null
          id: string | null
          is_active: boolean | null
          name: string | null
          oldest_invoice_date: string | null
        }
        Relationships: []
      }
      supplier_balances: {
        Row: { balance: number | null; id: string | null; is_active: boolean | null; name: string | null; oldest_purchase_date: string | null }
        Relationships: []
      }
      employee_balances: {
        Row: {
          balance: number | null
          id: string | null
          is_active: boolean | null
          name: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      is_app_user: { Args: never; Returns: boolean }
      next_document_number: { Args: { p_sequence: string }; Returns: number }
      is_editor: { Args: never; Returns: boolean }
      create_bonus_batch: {
        Args: {
          p_description: string
          p_entry_date: string
          p_recorded_by: string
          p_items: Json
        }
        Returns: string
      }
      void_bonus_batch: {
        Args: { p_batch: string; p_reason: string; p_by: string }
        Returns: number
      }
      compute_payroll: {
        Args: { p_month: number; p_year: number }
        Returns: {
          employee_id: string
          employee_name: string
          components_snapshot: Json
          gross_earned: number
          days_present: number
          days_absent_excused: number
          days_absent_unexcused: number
          overtime_hours: number
          overtime_amount: number
          absence_deduction: number
          net_earned: number
          balance_before: number
          balance_after: number
          installment: number
          suggested_payout: number
        }[]
      }
      finalize_payroll_run: {
        Args: { p_month: number; p_year: number; p_by: string }
        Returns: string
      }
      compute_settlement_salary: {
        Args: { p_employee: string; p_last_day: string }
        Returns: number
      }
      finalize_settlement: {
        Args: { p_settlement: string; p_by: string }
        Returns: number
      }
    }
    Enums: {
      accrual_method: "monthly" | "per_attended_day"
      attendance_status:
        | "present"
        | "absent_excused"
        | "absent_unexcused"
        | "leave"
        | "holiday"
      entry_type:
        | "salary_earned"
        | "overtime"
        | "bonus"
        | "cash_in"
        | "cash_out"
        | "absence_deduction"
        | "other_deduction"
        | "opening_balance"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">
type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<T extends keyof DefaultSchema["Tables"]> =
  DefaultSchema["Tables"][T]["Row"]
export type TablesInsert<T extends keyof DefaultSchema["Tables"]> =
  DefaultSchema["Tables"][T]["Insert"]
export type TablesUpdate<T extends keyof DefaultSchema["Tables"]> =
  DefaultSchema["Tables"][T]["Update"]
export type Views<T extends keyof DefaultSchema["Views"]> =
  DefaultSchema["Views"][T]["Row"]
export type Enums<T extends keyof DefaultSchema["Enums"]> =
  DefaultSchema["Enums"][T]

export type AccrualMethod = Enums<"accrual_method">
export type AttendanceStatus = Enums<"attendance_status">
export type EntryType = Enums<"entry_type">
