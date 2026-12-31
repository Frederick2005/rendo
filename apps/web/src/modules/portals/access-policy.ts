// prettier-ignore
export type PortalActorKind = 'guardian' | 'student'
// prettier-ignore
export type PortalResourceKind =
  | 'attendance_summary'
  | 'published_result'
  | 'report_card'
  | 'invoice'
  | 'fee_balance'
  | 'assignment'
  | 'announcement'
  | 'behaviour_case'
  | 'support_plan'
  | 'medical_record'
// prettier-ignore
export type GuardianLinkState = 'pending' | 'verified' | 'revoked'

// prettier-ignore
export type PortalActor = Readonly<{
  userId: string
  schoolId: string
  kind: PortalActorKind
  learnerId?: string | undefined
}>

// prettier-ignore
export type GuardianLearnerLink = Readonly<{
  schoolId: string
  guardianUserId: string
  learnerId: string
  state: GuardianLinkState
  verifiedAt?: string | undefined
  revokedAt?: string
}>

// prettier-ignore
export type PortalResource = Readonly<{
  schoolId: string
  learnerId?: string | undefined
  kind: PortalResourceKind
  visibility: 'draft' | 'published' | 'restricted'
}>

// prettier-ignore
export type PortalAccessDecision = Readonly<{
  allowed: boolean
  reason:
    | 'allowed'
    | 'school_mismatch'
    | 'not_published'
    | 'restricted_resource'
    | 'missing_learner'
    | 'not_self'
    | 'guardian_link_missing'
    | 'guardian_link_unverified'
    | 'guardian_link_revoked'
    | 'resource_not_shared'
}>

// prettier-ignore
const studentShareable = new Set<PortalResourceKind>([
  'attendance_summary',
  'published_result',
  'report_card',
  'assignment',
  'announcement',
])

// prettier-ignore
const guardianShareable = new Set<PortalResourceKind>([
  'attendance_summary',
  'published_result',
  'report_card',
  'invoice',
  'fee_balance',
  'assignment',
  'announcement',
])

// prettier-ignore
export function canAccessPortalResource(
  actor: PortalActor,
  resource: PortalResource,
  guardianLinks: readonly GuardianLearnerLink[],
): PortalAccessDecision {
  if (actor.schoolId !== resource.schoolId) return { allowed: false, reason: 'school_mismatch' }
  if (resource.visibility !== 'published') {
    return { allowed: false, reason: resource.visibility === 'restricted' ? 'restricted_resource' : 'not_published' }
  }
  if (!resource.learnerId) {
    if (resource.kind === 'announcement') return { allowed: true, reason: 'allowed' }
    return { allowed: false, reason: 'missing_learner' }
  }

  if (actor.kind === 'student') {
    if (!studentShareable.has(resource.kind)) return { allowed: false, reason: 'resource_not_shared' }
    return actor.learnerId === resource.learnerId
      ? { allowed: true, reason: 'allowed' }
      : { allowed: false, reason: 'not_self' }
  }

  if (!guardianShareable.has(resource.kind)) {
    return { allowed: false, reason: 'resource_not_shared' }
  }

  const link = guardianLinks.find((item) =>
    item.schoolId === actor.schoolId &&
    item.guardianUserId === actor.userId &&
    item.learnerId === resource.learnerId,
  )
  if (!link) return { allowed: false, reason: 'guardian_link_missing' }
  if (link.state === 'revoked') return { allowed: false, reason: 'guardian_link_revoked' }
  if (link.state !== 'verified' || !link.verifiedAt || !Number.isFinite(Date.parse(link.verifiedAt)) || new Date(link.verifiedAt).toISOString() !== link.verifiedAt) {
    return { allowed: false, reason: 'guardian_link_unverified' }
  }
  return { allowed: true, reason: 'allowed' }
}
