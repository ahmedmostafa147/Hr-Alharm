export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.15"
  }
  public: {
    Tables: {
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
            referencedRelation: "customer_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_ledger_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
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
            referencedRelation: "customer_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      ledger_entries: {
        Row: {
          amount: number
          batch_id: string | null
          cap_override: Json | null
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
          cap_override?: Json | null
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
          cap_override?: Json | null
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
      machines: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          name: string
          notes: string | null
          sort_order: number
          stage: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          notes?: string | null
          sort_order?: number
          stage: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          notes?: string | null
          sort_order?: number
          stage?: string
        }
        Relationships: []
      }
      material_items: {
        Row: {
          category: string
          created_at: string
          id: string
          is_active: boolean
          name: string
          sort_order: number
          unit: string
        }
        Insert: {
          category: string
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          sort_order?: number
          unit?: string
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          sort_order?: number
          unit?: string
        }
        Relationships: []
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
      purchase_invoices: {
        Row: {
          created_at: string
          created_by: string
          id: string
          invoice_date: string
          is_voided: boolean
          kind: string
          notes: string | null
          number: number
          subtotal: number
          supplier_id: string
          supplier_ref: string | null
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
          id?: string
          invoice_date: string
          is_voided?: boolean
          kind: string
          notes?: string | null
          number: number
          subtotal?: number
          supplier_id: string
          supplier_ref?: string | null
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
          id?: string
          invoice_date?: string
          is_voided?: boolean
          kind?: string
          notes?: string | null
          number?: number
          subtotal?: number
          supplier_id?: string
          supplier_ref?: string | null
          total?: number
          vat_amount?: number
          vat_rate?: number
          voided_at?: string | null
          voided_by?: string | null
          voided_reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "purchase_invoices_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "supplier_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_invoices_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_items: {
        Row: {
          description: string | null
          id: string
          line_total: number
          material_id: string
          purchase_id: string
          quantity_kg: number
          sort_order: number
          unit_price: number
        }
        Insert: {
          description?: string | null
          id?: string
          line_total: number
          material_id: string
          purchase_id: string
          quantity_kg: number
          sort_order?: number
          unit_price: number
        }
        Update: {
          description?: string | null
          id?: string
          line_total?: number
          material_id?: string
          purchase_id?: string
          quantity_kg?: number
          sort_order?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "purchase_items_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "material_avg_cost"
            referencedColumns: ["material_id"]
          },
          {
            foreignKeyName: "purchase_items_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "material_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_items_purchase_id_fkey"
            columns: ["purchase_id"]
            isOneToOne: false
            referencedRelation: "purchase_invoices"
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
      stock_movements: {
        Row: {
          description: string | null
          id: string
          invoice_id: string | null
          is_third_party: boolean
          is_voided: boolean
          material_id: string | null
          movement_date: string
          movement_type: string
          product_item_id: string | null
          purchase_id: string | null
          quantity_kg: number
          recorded_at: string
          recorded_by: string
          run_id: string | null
          unit_cost: number | null
          voided_at: string | null
          voided_by: string | null
          voided_reason: string | null
          work_order_id: string | null
        }
        Insert: {
          description?: string | null
          id?: string
          invoice_id?: string | null
          is_third_party?: boolean
          is_voided?: boolean
          material_id?: string | null
          movement_date: string
          movement_type: string
          product_item_id?: string | null
          purchase_id?: string | null
          quantity_kg: number
          recorded_at?: string
          recorded_by: string
          run_id?: string | null
          unit_cost?: number | null
          voided_at?: string | null
          voided_by?: string | null
          voided_reason?: string | null
          work_order_id?: string | null
        }
        Update: {
          description?: string | null
          id?: string
          invoice_id?: string | null
          is_third_party?: boolean
          is_voided?: boolean
          material_id?: string | null
          movement_date?: string
          movement_type?: string
          product_item_id?: string | null
          purchase_id?: string | null
          quantity_kg?: number
          recorded_at?: string
          recorded_by?: string
          run_id?: string | null
          unit_cost?: number | null
          voided_at?: string | null
          voided_by?: string | null
          voided_reason?: string | null
          work_order_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stock_movements_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "material_avg_cost"
            referencedColumns: ["material_id"]
          },
          {
            foreignKeyName: "stock_movements_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "material_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_product_item_id_fkey"
            columns: ["product_item_id"]
            isOneToOne: false
            referencedRelation: "product_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_purchase_id_fkey"
            columns: ["purchase_id"]
            isOneToOne: false
            referencedRelation: "purchase_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "work_order_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_work_order_id_fkey"
            columns: ["work_order_id"]
            isOneToOne: false
            referencedRelation: "work_order_cost"
            referencedColumns: ["work_order_id"]
          },
          {
            foreignKeyName: "stock_movements_work_order_id_fkey"
            columns: ["work_order_id"]
            isOneToOne: false
            referencedRelation: "work_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      stocktake_lines: {
        Row: {
          book_kg: number
          counted_kg: number | null
          id: string
          is_third_party: boolean
          material_id: string | null
          note: string | null
          product_item_id: string | null
          stocktake_id: string
        }
        Insert: {
          book_kg?: number
          counted_kg?: number | null
          id?: string
          is_third_party?: boolean
          material_id?: string | null
          note?: string | null
          product_item_id?: string | null
          stocktake_id: string
        }
        Update: {
          book_kg?: number
          counted_kg?: number | null
          id?: string
          is_third_party?: boolean
          material_id?: string | null
          note?: string | null
          product_item_id?: string | null
          stocktake_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stocktake_lines_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "material_avg_cost"
            referencedColumns: ["material_id"]
          },
          {
            foreignKeyName: "stocktake_lines_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "material_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stocktake_lines_product_item_id_fkey"
            columns: ["product_item_id"]
            isOneToOne: false
            referencedRelation: "product_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stocktake_lines_stocktake_id_fkey"
            columns: ["stocktake_id"]
            isOneToOne: false
            referencedRelation: "stocktakes"
            referencedColumns: ["id"]
          },
        ]
      }
      stocktakes: {
        Row: {
          created_at: string
          created_by: string
          id: string
          kind: string
          notes: string | null
          posted_at: string | null
          posted_by: string | null
          status: string
          taken_on: string
        }
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          kind?: string
          notes?: string | null
          posted_at?: string | null
          posted_by?: string | null
          status?: string
          taken_on: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          kind?: string
          notes?: string | null
          posted_at?: string | null
          posted_by?: string | null
          status?: string
          taken_on?: string
        }
        Relationships: []
      }
      supplier_ledger: {
        Row: {
          amount: number
          description: string | null
          entry_date: string
          entry_type: string
          id: string
          is_voided: boolean
          purchase_id: string | null
          recorded_at: string
          recorded_by: string
          supplier_id: string
          voided_at: string | null
          voided_by: string | null
          voided_reason: string | null
        }
        Insert: {
          amount: number
          description?: string | null
          entry_date: string
          entry_type: string
          id?: string
          is_voided?: boolean
          purchase_id?: string | null
          recorded_at?: string
          recorded_by: string
          supplier_id: string
          voided_at?: string | null
          voided_by?: string | null
          voided_reason?: string | null
        }
        Update: {
          amount?: number
          description?: string | null
          entry_date?: string
          entry_type?: string
          id?: string
          is_voided?: boolean
          purchase_id?: string | null
          recorded_at?: string
          recorded_by?: string
          supplier_id?: string
          voided_at?: string | null
          voided_by?: string | null
          voided_reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "supplier_ledger_purchase_id_fkey"
            columns: ["purchase_id"]
            isOneToOne: false
            referencedRelation: "purchase_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_ledger_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "supplier_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_ledger_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      suppliers: {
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
      work_order_recipe: {
        Row: {
          id: string
          material_id: string
          planned_kg: number
          sort_order: number
          work_order_id: string
        }
        Insert: {
          id?: string
          material_id: string
          planned_kg: number
          sort_order?: number
          work_order_id: string
        }
        Update: {
          id?: string
          material_id?: string
          planned_kg?: number
          sort_order?: number
          work_order_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "work_order_recipe_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "material_avg_cost"
            referencedColumns: ["material_id"]
          },
          {
            foreignKeyName: "work_order_recipe_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "material_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_order_recipe_work_order_id_fkey"
            columns: ["work_order_id"]
            isOneToOne: false
            referencedRelation: "work_order_cost"
            referencedColumns: ["work_order_id"]
          },
          {
            foreignKeyName: "work_order_recipe_work_order_id_fkey"
            columns: ["work_order_id"]
            isOneToOne: false
            referencedRelation: "work_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      work_order_runs: {
        Row: {
          id: string
          input_item_id: string | null
          input_kg: number
          machine_id: string | null
          notes: string | null
          output_item_id: string
          output_kg: number
          recorded_at: string
          recorded_by: string
          run_date: string
          shift: string
          stage: string
          waste_kg: number
          work_order_id: string
        }
        Insert: {
          id?: string
          input_item_id?: string | null
          input_kg?: number
          machine_id?: string | null
          notes?: string | null
          output_item_id: string
          output_kg: number
          recorded_at?: string
          recorded_by: string
          run_date: string
          shift?: string
          stage: string
          waste_kg?: number
          work_order_id: string
        }
        Update: {
          id?: string
          input_item_id?: string | null
          input_kg?: number
          machine_id?: string | null
          notes?: string | null
          output_item_id?: string
          output_kg?: number
          recorded_at?: string
          recorded_by?: string
          run_date?: string
          shift?: string
          stage?: string
          waste_kg?: number
          work_order_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "work_order_runs_input_item_id_fkey"
            columns: ["input_item_id"]
            isOneToOne: false
            referencedRelation: "product_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_order_runs_machine_id_fkey"
            columns: ["machine_id"]
            isOneToOne: false
            referencedRelation: "machines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_order_runs_output_item_id_fkey"
            columns: ["output_item_id"]
            isOneToOne: false
            referencedRelation: "product_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_order_runs_work_order_id_fkey"
            columns: ["work_order_id"]
            isOneToOne: false
            referencedRelation: "work_order_cost"
            referencedColumns: ["work_order_id"]
          },
          {
            foreignKeyName: "work_order_runs_work_order_id_fkey"
            columns: ["work_order_id"]
            isOneToOne: false
            referencedRelation: "work_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      work_orders: {
        Row: {
          cancelled_reason: string | null
          closed_at: string | null
          closed_by: string | null
          created_at: string
          created_by: string
          customer_id: string | null
          description: string | null
          id: string
          kind: string
          notes: string | null
          number: number
          order_date: string
          product_item_id: string
          status: string
          target_kg: number
          tolerance_percent: number
          tolling_invoice_id: string | null
          tolling_purchase_id: string | null
          tolling_rate: number | null
          tolling_supplier_id: string | null
        }
        Insert: {
          cancelled_reason?: string | null
          closed_at?: string | null
          closed_by?: string | null
          created_at?: string
          created_by: string
          customer_id?: string | null
          description?: string | null
          id?: string
          kind?: string
          notes?: string | null
          number: number
          order_date: string
          product_item_id: string
          status?: string
          target_kg: number
          tolerance_percent?: number
          tolling_invoice_id?: string | null
          tolling_purchase_id?: string | null
          tolling_rate?: number | null
          tolling_supplier_id?: string | null
        }
        Update: {
          cancelled_reason?: string | null
          closed_at?: string | null
          closed_by?: string | null
          created_at?: string
          created_by?: string
          customer_id?: string | null
          description?: string | null
          id?: string
          kind?: string
          notes?: string | null
          number?: number
          order_date?: string
          product_item_id?: string
          status?: string
          target_kg?: number
          tolerance_percent?: number
          tolling_invoice_id?: string | null
          tolling_purchase_id?: string | null
          tolling_rate?: number | null
          tolling_supplier_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "work_orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customer_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_orders_product_item_id_fkey"
            columns: ["product_item_id"]
            isOneToOne: false
            referencedRelation: "product_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_orders_tolling_invoice_id_fkey"
            columns: ["tolling_invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_orders_tolling_purchase_id_fkey"
            columns: ["tolling_purchase_id"]
            isOneToOne: false
            referencedRelation: "purchase_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_orders_tolling_supplier_id_fkey"
            columns: ["tolling_supplier_id"]
            isOneToOne: false
            referencedRelation: "supplier_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_orders_tolling_supplier_id_fkey"
            columns: ["tolling_supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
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
      employee_balances: {
        Row: {
          balance: number | null
          id: string | null
          is_active: boolean | null
          name: string | null
        }
        Relationships: []
      }
      material_avg_cost: {
        Row: {
          avg_unit_cost: number | null
          material_id: string | null
          name: string | null
        }
        Relationships: []
      }
      stock_balances: {
        Row: {
          balance_kg: number | null
          category: string | null
          is_third_party: boolean | null
          item_id: string | null
          item_kind: string | null
          item_name: string | null
        }
        Relationships: []
      }
      supplier_balances: {
        Row: {
          balance: number | null
          id: string | null
          is_active: boolean | null
          name: string | null
          oldest_purchase_date: string | null
        }
        Relationships: []
      }
      work_order_cost: {
        Row: {
          finished_kg: number | null
          issued_kg: number | null
          kind: string | null
          material_cost: number | null
          number: number | null
          target_kg: number | null
          waste_kg: number | null
          work_order_id: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      compute_payroll: {
        Args: { p_month: number; p_year: number }
        Returns: {
          absence_deduction: number
          balance_after: number
          balance_before: number
          components_snapshot: Json
          days_absent_excused: number
          days_absent_unexcused: number
          days_present: number
          employee_id: string
          employee_name: string
          gross_earned: number
          installment: number
          net_earned: number
          overtime_amount: number
          overtime_hours: number
          suggested_payout: number
        }[]
      }
      compute_settlement_salary: {
        Args: { p_employee: string; p_last_day: string }
        Returns: number
      }
      create_bonus_batch: {
        Args: {
          p_description: string
          p_entry_date: string
          p_items: Json
          p_recorded_by: string
        }
        Returns: string
      }
      finalize_payroll_run: {
        Args: { p_by: string; p_month: number; p_year: number }
        Returns: string
      }
      finalize_settlement: {
        Args: { p_by: string; p_settlement: string }
        Returns: number
      }
      is_app_user: { Args: never; Returns: boolean }
      is_editor: { Args: never; Returns: boolean }
      money_round: { Args: { v: number }; Returns: number }
      next_document_number: { Args: { p_sequence: string }; Returns: number }
      post_stocktake: {
        Args: { p_by: string; p_stocktake_id: string }
        Returns: number
      }
      save_stocktake_counts: {
        Args: { p_lines: Json; p_stocktake_id: string }
        Returns: number
      }
      void_bonus_batch: {
        Args: { p_batch: string; p_by: string; p_reason: string }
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
        | "cash_out"
        | "absence_deduction"
        | "other_deduction"
        | "opening_balance"
        | "cash_in"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      accrual_method: ["monthly", "per_attended_day"],
      attendance_status: [
        "present",
        "absent_excused",
        "absent_unexcused",
        "leave",
        "holiday",
      ],
      entry_type: [
        "salary_earned",
        "overtime",
        "bonus",
        "cash_out",
        "absence_deduction",
        "other_deduction",
        "opening_balance",
        "cash_in",
      ],
    },
  },
} as const

// ---------------------------------------------------------------
// اختصارات المشروع. الجينيريتور مابيطلعهاش، فبتتكتب هنا بالإيد
// وبتتنقل مع كل إعادة توليد.
// ---------------------------------------------------------------
export type Views<T extends keyof DefaultSchema["Views"]> =
  DefaultSchema["Views"][T]["Row"]

export type AccrualMethod = Enums<"accrual_method">
export type AttendanceStatus = Enums<"attendance_status">
export type EntryType = Enums<"entry_type">
