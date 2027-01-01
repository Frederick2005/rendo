import type { AuthContext } from './auth/auth-context.server'
import { withRendoRuntime } from './db.server'

export interface DemoSchool {
  school_id: string
  slug: string
  school_name: string
  district: string
  currency_code: string
  school_status: string
  student_count: number
  enrolled_count: number
  class_count: number
  academic_year: string | null
}

export interface DemoModule {
  module_key: string
  name: string
  description: string | null
  is_core: boolean
  enabled: boolean
  plan_entitled: boolean
}

export interface DemoSubscription {
  plan_key: string
  plan_name: string
  currency_code: string
  amount_minor: number
  billing_interval: string
  status: string
  current_period_end: string | null
  grace_ends_at: string | null
}

export interface DemoStudent {
  student_id: string
  student_number: string
  admission_number: string
  first_name: string
  last_name: string
  other_names: string | null
  student_status: string
  admission_date: string
  class_name: string | null
  class_code: string | null
  roll_number: string | null
  enrolment_status: string | null
}

function rows<T>(value: unknown): T[] {
  if (!Array.isArray(value)) throw new Error('Database query returned an invalid result')
  return value as T[]
}

export async function listDemoSchools(context: AuthContext): Promise<DemoSchool[]> {
  return withRendoRuntime(context, null, async (transaction) => {
    const result = await transaction.unsafe(
      'SELECT * FROM app_private.list_demo_schools_for_current_user()',
    )
    return rows<Omit<DemoSchool, 'student_count' | 'enrolled_count' | 'class_count'>>(result).map(
      (row) => {
        const value = row as unknown as Record<string, unknown>
        return {
          ...(value as unknown as DemoSchool),
          student_count: Number(value.student_count),
          enrolled_count: Number(value.enrolled_count),
          class_count: Number(value.class_count),
        }
      },
    )
  })
}

export async function listDemoStudents(
  context: AuthContext,
  input: { schoolId: string; search: string; limit: number; offset: number },
): Promise<DemoStudent[]> {
  return withRendoRuntime(context, input.schoolId, async (transaction) => {
    const result = await transaction.unsafe(
      'SELECT * FROM app_private.list_demo_students_for_current_user($1, $2, $3, $4)',
      [input.schoolId, input.search || null, input.limit, input.offset],
    )
    return rows<DemoStudent>(result)
  })
}

export async function listDemoModules(
  context: AuthContext,
  schoolId: string,
): Promise<DemoModule[]> {
  return withRendoRuntime(context, schoolId, async (transaction) => {
    const result = await transaction.unsafe(
      'SELECT module_key, name, description, is_core, enabled, plan_entitled FROM app_private.get_school_modules($1)',
      [schoolId],
    )
    return rows<DemoModule>(result)
  })
}

export async function getDemoSubscription(
  context: AuthContext,
  schoolId: string,
): Promise<DemoSubscription> {
  return withRendoRuntime(context, schoolId, async (transaction) => {
    const result = await transaction.unsafe(
      'SELECT plan_key, plan_name, currency_code, amount_minor, billing_interval, status, current_period_end, grace_ends_at FROM app_private.get_school_subscription($1)',
      [schoolId],
    )
    const value = rows<Record<string, unknown>>(result)[0]
    if (!value) throw new Error('School subscription was not found')
    return {
      plan_key: String(value.plan_key),
      plan_name: String(value.plan_name),
      currency_code: String(value.currency_code),
      amount_minor: Number(value.amount_minor),
      billing_interval: String(value.billing_interval),
      status: String(value.status),
      current_period_end:
        value.current_period_end === null ? null : String(value.current_period_end),
      grace_ends_at: value.grace_ends_at === null ? null : String(value.grace_ends_at),
    }
  })
}
