import postgres from 'postgres'
import type { AuthContext } from './auth/auth-context.server'

export type RuntimeTransaction = postgres.TransactionSql

let database: ReturnType<typeof postgres> | undefined

function getDatabase() {
  if (database) return database
  const connectionString = process.env.SUPABASE_DB_URL
  if (!connectionString) {
    throw new Error('SUPABASE_DB_URL must be configured on the server')
  }

  const parsed = new URL(connectionString)
  const local =
    parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1' || parsed.hostname === '::1'

  database = postgres(connectionString, {
    max: 8,
    idle_timeout: 20,
    connect_timeout: 10,
    prepare: false,
    ssl: local ? false : 'require',
  })
  return database
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
}

/**
 * Execute one trusted server operation as the restricted runtime role.
 *
 * The caller must obtain AuthContext through loadAuthContext first. The JWT
 * subject/AAL and verified contact claims are copied only from the Auth-verified
 * session. Every GUC and SET ROLE is transaction-local to prevent pool leakage.
 */
export async function withRendoRuntime<T>(
  context: AuthContext,
  requestedSchoolId: string | null,
  operation: (transaction: RuntimeTransaction) => Promise<T>,
): Promise<T> {
  if (requestedSchoolId !== null && !isUuid(requestedSchoolId)) {
    throw new Error('Invalid school identifier')
  }

  const sql = getDatabase()
  const result = await sql.begin(async (transaction) => {
    await transaction.unsafe('SET LOCAL ROLE rendo_runtime')
    await transaction.unsafe("SET LOCAL search_path = ''")
    await transaction.unsafe("SELECT set_config('statement_timeout', '10s', true)")
    await transaction.unsafe("SELECT set_config('lock_timeout', '3s', true)")
    await transaction.unsafe(
      "SELECT set_config('idle_in_transaction_session_timeout', '15s', true)",
    )

    const claims = JSON.stringify({
      sub: context.user.id,
      role: 'authenticated',
      aal: context.claims.aal,
    })

    await transaction.unsafe("SELECT set_config('request.jwt.claim.sub', $1, true)", [
      context.user.id,
    ])
    await transaction.unsafe("SELECT set_config('request.jwt.claim.aal', $1, true)", [
      context.claims.aal,
    ])
    await transaction.unsafe("SELECT set_config('request.jwt.claims', $1, true)", [claims])
    await transaction.unsafe("SELECT set_config('request.headers', '{}', true)")
    await transaction.unsafe("SELECT set_config('app.requested_school_id', $1, true)", [
      requestedSchoolId ?? '',
    ])
    await transaction.unsafe("SELECT set_config('app.auth_email_verified', $1, true)", [
      context.user.emailConfirmedAt ? 'true' : 'false',
    ])
    await transaction.unsafe("SELECT set_config('app.auth_phone_verified', $1, true)", [
      context.user.phoneConfirmedAt ? 'true' : 'false',
    ])
    await transaction.unsafe("SELECT set_config('app.verified_email', $1, true)", [
      context.user.emailConfirmedAt ? (context.user.email ?? '') : '',
    ])
    await transaction.unsafe("SELECT set_config('app.verified_phone', $1, true)", [
      context.user.phoneConfirmedAt ? (context.user.phone ?? '') : '',
    ])

    return operation(transaction)
  })
  return result as unknown as T
}

/**
 * Execute a provider-verified payment operation as the restricted runtime role.
 * This path has no user JWT and is only used after the server verifies the
 * provider webhook signature and independently verifies the transaction.
 */
export async function withRendoPaymentRuntime<T>(
  operation: (transaction: RuntimeTransaction) => Promise<T>,
  providerVerified = false,
  providerKey = 'flutterwave',
): Promise<T> {
  const sql = getDatabase()
  const result = await sql.begin(async (transaction) => {
    await transaction.unsafe('SET LOCAL ROLE rendo_runtime')
    await transaction.unsafe("SET LOCAL search_path = ''")
    await transaction.unsafe("SELECT set_config('statement_timeout', '10s', true)")
    await transaction.unsafe("SELECT set_config('lock_timeout', '3s', true)")
    await transaction.unsafe(
      "SELECT set_config('idle_in_transaction_session_timeout', '15s', true)",
    )
    await transaction.unsafe("SELECT set_config('app.payment_worker', 'true', true)")
    await transaction.unsafe("SELECT set_config('app.payment_provider_verified', $1, true)", [
      providerVerified ? 'true' : 'false',
    ])
    await transaction.unsafe("SELECT set_config('app.payment_provider_key', $1, true)", [
      providerKey,
    ])
    return operation(transaction)
  })
  return result as unknown as T
}

export async function closeRendoDatabase() {
  if (!database) return
  const current = database
  database = undefined
  await current.end({ timeout: 5 })
}
