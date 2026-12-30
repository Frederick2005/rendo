// prettier-ignore
import { describe, expect, it } from 'vitest'
// prettier-ignore
import {
  canUseModule,
  validateSchoolSubscription,
  type SchoolSubscription,
} from '~/modules/platform/subscriptions'

// prettier-ignore
const subscription = (overrides: Partial<SchoolSubscription> = {}): SchoolSubscription => ({
  id: 'subscription-1',
  schoolId: 'school-1',
  planKey: 'standard',
  state: 'active',
  startsAt: '2026-01-01T00:00:00.000Z',
  currentPeriodEndsAt: '2027-01-01T00:00:00.000Z',
  entitlements: [
    { moduleKey: 'attendance', enabled: true, startsAt: '2026-01-01T00:00:00.000Z' },
    { moduleKey: 'library', enabled: false, startsAt: '2026-01-01T00:00:00.000Z' },
  ],
  ...overrides,
})

// prettier-ignore
describe('school subscriptions and module entitlements', () => {
  it('validates subscription identity, dates and unique module entitlements', () => {
    expect(validateSchoolSubscription(subscription())).toEqual([])
    const issues = validateSchoolSubscription(subscription({
      entitlements: [
        { moduleKey: 'attendance', enabled: true, startsAt: '2026-01-01T00:00:00.000Z' },
        { moduleKey: 'attendance', enabled: false, startsAt: '2026-01-01T00:00:00.000Z' },
      ],
    }))
    expect(issues.map((issue) => issue.code)).toContain('duplicate_module')
  })

  it('allows enabled modules on an active subscription within the billing period', () => {
    expect(canUseModule(subscription(), 'attendance', '2026-12-01T00:00:00.000Z')).toEqual({ allowed: true })
  })

  it('denies modules that are disabled or outside their entitlement dates', () => {
    expect(canUseModule(subscription(), 'library', '2026-12-01T00:00:00.000Z').issue?.code).toBe('module_disabled')
    const future = subscription({
      entitlements: [{ moduleKey: 'attendance', enabled: true, startsAt: '2026-12-15T00:00:00.000Z' }],
    })
    expect(canUseModule(future, 'attendance', '2026-12-01T00:00:00.000Z').issue?.code).toBe('outside_entitlement_period')
  })

  it('allows trial access only through the trial expiry', () => {
    const trial = subscription({ state: 'trial', trialEndsAt: '2026-06-30T23:59:59.000Z' })
    expect(canUseModule(trial, 'attendance', '2026-06-01T00:00:00.000Z').allowed).toBe(true)
    expect(canUseModule(trial, 'attendance', '2026-07-01T00:00:00.000Z').allowed).toBe(false)
  })

  it('allows past-due access only within the configured grace period', () => {
    const overdue = subscription({ state: 'past_due', gracePeriodEndsAt: '2026-12-10T00:00:00.000Z' })
    expect(canUseModule(overdue, 'attendance', '2026-12-05T00:00:00.000Z').allowed).toBe(true)
    expect(canUseModule(overdue, 'attendance', '2026-12-11T00:00:00.000Z').allowed).toBe(false)
  })

  it('fails closed when module entitlement dates are malformed', () => {
    const malformed = subscription({ entitlements: [{ moduleKey: 'attendance', enabled: true, startsAt: 'not-a-date' }] })
    expect(canUseModule(malformed, 'attendance', '2026-12-01T00:00:00.000Z').allowed).toBe(false)
    expect(canUseModule(malformed, 'attendance', '2026-12-01T00:00:00.000Z').issue?.code).toBe('invalid_timestamp')
  })

  it('denies suspended and cancelled subscriptions', () => {
    expect(canUseModule(subscription({ state: 'suspended' }), 'attendance', '2026-12-01T00:00:00.000Z').allowed).toBe(false)
    expect(canUseModule(subscription({ state: 'cancelled' }), 'attendance', '2026-12-01T00:00:00.000Z').allowed).toBe(false)
  })
})
