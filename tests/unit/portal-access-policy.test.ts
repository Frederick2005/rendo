// prettier-ignore
import { describe, expect, it } from 'vitest'
// prettier-ignore
import {
  canAccessPortalResource,
  type GuardianLearnerLink,
  type PortalActor,
  type PortalResource,
} from '~/modules/portals/access-policy'

// prettier-ignore
const guardian: PortalActor = { userId: 'guardian-1', schoolId: 'school-1', kind: 'guardian' }
// prettier-ignore
const student: PortalActor = { userId: 'student-user-1', schoolId: 'school-1', kind: 'student', learnerId: 'learner-1' }
// prettier-ignore
const link: GuardianLearnerLink = {
  schoolId: 'school-1',
  guardianUserId: 'guardian-1',
  learnerId: 'learner-1',
  state: 'verified',
  verifiedAt: '2026-12-01T08:00:00.000Z',
}
// prettier-ignore
const resource = (overrides: Partial<PortalResource> = {}): PortalResource => ({
  schoolId: 'school-1',
  learnerId: 'learner-1',
  kind: 'report_card',
  visibility: 'published',
  ...overrides,
})

// prettier-ignore
describe('student and guardian portal access policy', () => {
  it('allows a verified guardian to access published learner reports', () => {
    expect(canAccessPortalResource(guardian, resource(), [link])).toEqual({ allowed: true, reason: 'allowed' })
  })

  it('denies guardian access without a verified relationship', () => {
    expect(canAccessPortalResource(guardian, resource(), []).reason).toBe('guardian_link_missing')
    expect(canAccessPortalResource(guardian, resource(), [{ ...link, state: 'pending', verifiedAt: undefined }]).reason).toBe('guardian_link_unverified')
    expect(canAccessPortalResource(guardian, resource(), [{ ...link, state: 'revoked', revokedAt: '2026-12-02T00:00:00.000Z' }]).reason).toBe('guardian_link_revoked')
  })

  it('denies invalid verification timestamps', () => {
    expect(canAccessPortalResource(guardian, resource(), [{ ...link, verifiedAt: 'yesterday' }]).reason).toBe('guardian_link_unverified')
  })

  it('denies unpublished and restricted resources', () => {
    expect(canAccessPortalResource(guardian, resource({ visibility: 'draft' }), [link]).reason).toBe('not_published')
    expect(canAccessPortalResource(guardian, resource({ kind: 'support_plan', visibility: 'restricted' }), [link]).reason).toBe('restricted_resource')
  })

  it('does not expose behaviour, support or medical records through the ordinary guardian portal', () => {
    expect(canAccessPortalResource(guardian, resource({ kind: 'behaviour_case' }), [link]).reason).toBe('resource_not_shared')
    expect(canAccessPortalResource(guardian, resource({ kind: 'support_plan' }), [link]).reason).toBe('resource_not_shared')
    expect(canAccessPortalResource(guardian, resource({ kind: 'medical_record' }), [link]).reason).toBe('resource_not_shared')
  })

  it('allows a learner to view their own published results but not another learner record', () => {
    expect(canAccessPortalResource(student, resource({ kind: 'published_result' }), [])).toEqual({ allowed: true, reason: 'allowed' })
    expect(canAccessPortalResource(student, resource({ learnerId: 'learner-2' }), []).reason).toBe('not_self')
  })

  it('restricts learner access to the ordinary published portal resource set', () => {
    expect(canAccessPortalResource(student, resource({ kind: 'medical_record' }), []).reason).toBe('resource_not_shared')
    expect(canAccessPortalResource(student, resource({ kind: 'invoice' }), []).reason).toBe('resource_not_shared')
  })

  it('allows school announcements without a learner link but never across schools', () => {
    expect(canAccessPortalResource(guardian, resource({ learnerId: undefined, kind: 'announcement' }), [])).toEqual({ allowed: true, reason: 'allowed' })
    expect(canAccessPortalResource(guardian, resource({ schoolId: 'school-2' }), [link]).reason).toBe('school_mismatch')
  })
})
