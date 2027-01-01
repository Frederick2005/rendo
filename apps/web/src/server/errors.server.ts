export interface SafeServerError {
  status: number
  message: string
}

/**
 * Log diagnostic details on the server and return a deliberately generic
 * response. Never pass provider, SQL, filesystem, or stack messages to clients.
 */
export function safeServerError(error: unknown, scope: string): SafeServerError {
  console.error(`[rendo] ${scope} failed`, error)

  const record =
    typeof error === 'object' && error !== null
      ? (error as { code?: unknown; message?: unknown })
      : null
  const code = record?.code
  const detail = typeof record?.message === 'string' ? record.message : ''

  if (code === '42501' || detail.includes('permission denied')) {
    return { status: 403, message: 'You do not have permission to perform this operation.' }
  }
  if (code === '23505') {
    return { status: 409, message: 'The requested record already exists.' }
  }
  if (detail.toLowerCase().includes('temporarily unavailable')) {
    return { status: 503, message: 'The service is temporarily unavailable. Please retry.' }
  }
  if (detail.includes('Authentication is required')) {
    return { status: 401, message: 'Authentication is required.' }
  }
  return { status: 400, message: 'The request could not be completed. Check the supplied details.' }
}
