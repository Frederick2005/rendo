// prettier-ignore
export type SubscriptionState = 'trial' | 'active' | 'past_due' | 'suspended' | 'cancelled'
// prettier-ignore
export type ModuleEntitlement = Readonly<{
  moduleKey: string
  enabled: boolean
  startsAt: string
  endsAt?: string
}>

// prettier-ignore
export type SchoolSubscription = Readonly<{
  id: string
  schoolId: string
  planKey: string
  state: SubscriptionState
  startsAt: string
  trialEndsAt?: string
  currentPeriodEndsAt?: string
  gracePeriodEndsAt?: string
  entitlements: readonly ModuleEntitlement[]
}>

// prettier-ignore
export type SubscriptionIssueCode =
  | 'missing_identifier'
  | 'invalid_timestamp'
  | 'invalid_period'
  | 'duplicate_module'
  | 'invalid_module_key'
  | 'invalid_entitlement_period'
  | 'subscription_inactive'
  | 'module_disabled'
  | 'outside_entitlement_period'

// prettier-ignore
export type SubscriptionIssue = Readonly<{ code: SubscriptionIssueCode; message: string }>

// prettier-ignore
function validIso(value: string): boolean {
  if (!value.trim()) return false
  const date = new Date(value)
  return Number.isFinite(date.getTime()) && date.toISOString() === value
}

// prettier-ignore
export function validateSchoolSubscription(subscription: SchoolSubscription): SubscriptionIssue[] {
  const issues: SubscriptionIssue[] = []
  if (!subscription.id.trim() || !subscription.schoolId.trim() || !subscription.planKey.trim()) {
    issues.push({ code: 'missing_identifier', message: 'Subscription requires school, plan and subscription identifiers.' })
  }
  const dates = [subscription.startsAt, subscription.trialEndsAt, subscription.currentPeriodEndsAt, subscription.gracePeriodEndsAt]
    .filter((value): value is string => value !== undefined)
  if (dates.some((value) => !validIso(value))) {
    issues.push({ code: 'invalid_timestamp', message: 'Subscription dates must be valid ISO-8601 timestamps.' })
  }
  if (validIso(subscription.startsAt) &&
    [subscription.trialEndsAt, subscription.currentPeriodEndsAt, subscription.gracePeriodEndsAt]
      .some((value) => value !== undefined && validIso(value) && Date.parse(value) < Date.parse(subscription.startsAt))) {
    issues.push({ code: 'invalid_period', message: 'Subscription period boundaries cannot precede the start date.' })
  }

  const modules = new Set<string>()
  for (const entitlement of subscription.entitlements) {
    if (!entitlement.moduleKey.trim()) issues.push({ code: 'invalid_module_key', message: 'Module entitlement key cannot be empty.' })
    if (modules.has(entitlement.moduleKey)) issues.push({ code: 'duplicate_module', message: 'A subscription can contain only one entitlement per module.' })
    modules.add(entitlement.moduleKey)
    if (!validIso(entitlement.startsAt) || (entitlement.endsAt !== undefined && !validIso(entitlement.endsAt))) {
      issues.push({ code: 'invalid_timestamp', message: 'Entitlement dates must be valid ISO-8601 timestamps.' })
    } else if (entitlement.endsAt && Date.parse(entitlement.endsAt) < Date.parse(entitlement.startsAt)) {
      issues.push({ code: 'invalid_entitlement_period', message: 'Entitlement end cannot precede its start.' })
    }
  }
  return issues
}

// prettier-ignore
export function canUseModule(
  subscription: SchoolSubscription,
  moduleKey: string,
  at: string,
): { allowed: boolean; issue?: SubscriptionIssue } {
  if (!validIso(at)) {
    return { allowed: false, issue: { code: 'invalid_timestamp', message: 'Evaluation time must be a valid ISO-8601 timestamp.' } }
  }
  const time = Date.parse(at)
  const started = validIso(subscription.startsAt) && time >= Date.parse(subscription.startsAt)
  const trialValid = subscription.state === 'trial' && !!subscription.trialEndsAt &&
    validIso(subscription.trialEndsAt) && time <= Date.parse(subscription.trialEndsAt)
  const activeValid = subscription.state === 'active' && (
    !subscription.currentPeriodEndsAt ||
    (validIso(subscription.currentPeriodEndsAt) && time <= Date.parse(subscription.currentPeriodEndsAt))
  )
  const graceValid = subscription.state === 'past_due' && !!subscription.gracePeriodEndsAt &&
    validIso(subscription.gracePeriodEndsAt) && time <= Date.parse(subscription.gracePeriodEndsAt)

  if (!started || !(trialValid || activeValid || graceValid)) {
    return { allowed: false, issue: { code: 'subscription_inactive', message: 'School subscription does not permit module access at this time.' } }
  }

  const entitlement = subscription.entitlements.find((item) => item.moduleKey === moduleKey)
  if (!entitlement?.enabled) {
    return { allowed: false, issue: { code: 'module_disabled', message: 'This module is not enabled for the school.' } }
  }
  if (!validIso(entitlement.startsAt) || (entitlement.endsAt !== undefined && !validIso(entitlement.endsAt))) {
    return { allowed: false, issue: { code: 'invalid_timestamp', message: 'Module entitlement dates are invalid.' } }
  }
  if (time < Date.parse(entitlement.startsAt) ||
    (entitlement.endsAt && time > Date.parse(entitlement.endsAt))) {
    return { allowed: false, issue: { code: 'outside_entitlement_period', message: 'Module entitlement is outside its effective period.' } }
  }
  return { allowed: true }
}
