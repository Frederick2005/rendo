export type ApiRecord = Record<string, unknown>

export function isApiRecord(value: unknown): value is ApiRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export async function postWorkspaceCommand(
  action: string,
  payload: Record<string, unknown> = {},
): Promise<unknown> {
  const response = await fetch('/api/commands', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ action, ...payload }),
    cache: 'no-store',
  })
  const data: unknown = await response.json()
  if (!response.ok) {
    const message =
      isApiRecord(data) && typeof data.error === 'string'
        ? data.error
        : 'The request could not be completed'
    throw new Error(message)
  }
  return data
}

export function apiRows(value: unknown): ApiRecord[] {
  if (!Array.isArray(value)) return []
  return value.filter(isApiRecord)
}

export function apiString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

export function apiNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' ? value : Number(value ?? fallback)
}
