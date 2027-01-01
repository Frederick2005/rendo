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

function config() {
  const url = process.env.SUPABASE_URL?.replace(/\/$/, '')
  const key = process.env.SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) {
    throw new Error('SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY must be configured on the server')
  }
  return { url, key }
}

async function rpc<T>(name: string, body: Record<string, unknown>): Promise<T> {
  const { url, key } = config()
  let response: Response
  try {
    response = await fetch(`${url}/rest/v1/rpc/${name}`, {
      method: 'POST',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(body),
      cache: 'no-store',
    })
  } catch {
    throw new Error('Demo data service is temporarily unavailable')
  }

  if (!response.ok) {
    throw new Error('Demo data could not be loaded')
  }

  return (await response.json()) as T
}

export async function listDemoSchools(): Promise<DemoSchool[]> {
  const rows = await rpc<unknown>('rendo_demo_schools', {})
  if (!Array.isArray(rows)) throw new Error('Demo school response was invalid')
  return rows.map((value) => {
    if (typeof value !== 'object' || value === null) {
      throw new Error('Demo school response was invalid')
    }
    const row = value as Record<string, unknown>
    if (
      typeof row.school_id !== 'string' ||
      typeof row.slug !== 'string' ||
      typeof row.school_name !== 'string' ||
      typeof row.district !== 'string' ||
      typeof row.currency_code !== 'string' ||
      typeof row.school_status !== 'string' ||
      typeof row.student_count !== 'number' ||
      typeof row.enrolled_count !== 'number' ||
      typeof row.class_count !== 'number' ||
      (row.academic_year !== null && typeof row.academic_year !== 'string')
    ) {
      throw new Error('Demo school response was invalid')
    }
    return row as unknown as DemoSchool
  })
}

export async function listDemoStudents(input: {
  schoolId: string
  search: string
  limit: number
  offset: number
}): Promise<DemoStudent[]> {
  const rows = await rpc<unknown>('rendo_demo_students', {
    p_school_id: input.schoolId,
    p_search: input.search || null,
    p_limit: input.limit,
    p_offset: input.offset,
  })
  if (!Array.isArray(rows)) throw new Error('Demo student response was invalid')
  return rows.map((value) => {
    if (typeof value !== 'object' || value === null) {
      throw new Error('Demo student response was invalid')
    }
    const row = value as Record<string, unknown>
    if (
      typeof row.student_id !== 'string' ||
      typeof row.student_number !== 'string' ||
      typeof row.admission_number !== 'string' ||
      typeof row.first_name !== 'string' ||
      typeof row.last_name !== 'string' ||
      (row.other_names !== null && typeof row.other_names !== 'string') ||
      typeof row.student_status !== 'string' ||
      typeof row.admission_date !== 'string' ||
      (row.class_name !== null && typeof row.class_name !== 'string') ||
      (row.class_code !== null && typeof row.class_code !== 'string') ||
      (row.roll_number !== null && typeof row.roll_number !== 'string') ||
      (row.enrolment_status !== null && typeof row.enrolment_status !== 'string')
    ) {
      throw new Error('Demo student response was invalid')
    }
    return row as unknown as DemoStudent
  })
}

export async function listDemoModules(schoolId: string): Promise<DemoModule[]> {
  const rows = await rpc<unknown>('rendo_demo_modules', { p_school_id: schoolId })
  if (!Array.isArray(rows)) throw new Error('Demo module response was invalid')
  return rows.map((value) => {
    if (typeof value !== 'object' || value === null) {
      throw new Error('Demo module response was invalid')
    }
    const row = value as Record<string, unknown>
    if (
      typeof row.module_key !== 'string' ||
      typeof row.name !== 'string' ||
      (row.description !== null && typeof row.description !== 'string') ||
      typeof row.is_core !== 'boolean' ||
      typeof row.enabled !== 'boolean' ||
      typeof row.plan_entitled !== 'boolean'
    ) {
      throw new Error('Demo module response was invalid')
    }
    return row as unknown as DemoModule
  })
}

export async function getDemoSubscription(schoolId: string): Promise<DemoSubscription> {
  const rows = await rpc<unknown>('rendo_demo_subscription', { p_school_id: schoolId })
  if (!Array.isArray(rows) || rows.length !== 1) {
    throw new Error('Demo subscription response was invalid')
  }
  const value = rows[0]
  if (typeof value !== 'object' || value === null) {
    throw new Error('Demo subscription response was invalid')
  }
  const row = value as Record<string, unknown>
  if (
    typeof row.plan_key !== 'string' ||
    typeof row.plan_name !== 'string' ||
    typeof row.currency_code !== 'string' ||
    typeof row.amount_minor !== 'number' ||
    typeof row.billing_interval !== 'string' ||
    typeof row.status !== 'string' ||
    (row.current_period_end !== null && typeof row.current_period_end !== 'string') ||
    (row.grace_ends_at !== null && typeof row.grace_ends_at !== 'string')
  ) {
    throw new Error('Demo subscription response was invalid')
  }
  return row as unknown as DemoSubscription
}
