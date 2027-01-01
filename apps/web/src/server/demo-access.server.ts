export function isDemoAccessEnabled(): boolean {
  return process.env.RENDO_DEMO_ACCESS_ENABLED === 'true'
}
