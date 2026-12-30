// prettier-ignore
import { describe, expect, it } from 'vitest'
// prettier-ignore
import {
  canTransitionMessage,
  isWithinQuietHours,
  resolveEligibleRecipients,
  summarizeDeliveries,
  validateMessageRequest,
  type CommunicationRecipient,
  type MessageRequest,
} from '~/modules/communications/messaging'

// prettier-ignore
const request = (overrides: Partial<MessageRequest> = {}): MessageRequest => ({
  id: 'message-1',
  idempotencyKey: 'send-1',
  schoolId: 'school-1',
  createdBy: 'user-1',
  channel: 'sms',
  body: 'School closes early today.',
  ...overrides,
})

// prettier-ignore
const recipient = (overrides: Partial<CommunicationRecipient> = {}): CommunicationRecipient => ({
  id: 'guardian-1',
  schoolId: 'school-1',
  address: '+256700000000',
  channel: 'sms',
  optedIn: true,
  verified: true,
  linkedToSchool: true,
  ...overrides,
})

// prettier-ignore
describe('school communications', () => {
  it('validates required message fields and channel limits', () => {
    expect(validateMessageRequest(request())).toEqual([])
    const issues = validateMessageRequest(request({ body: ' '.repeat(2), idempotencyKey: '', scheduledAt: 'tomorrow' }))
    expect(issues.map((issue) => issue.code)).toContain('empty_body')
    expect(issues.map((issue) => issue.code)).toContain('missing_identifier')
    expect(issues.map((issue) => issue.code)).toContain('invalid_schedule')
    expect(validateMessageRequest(request({ body: 'x'.repeat(1001) })).map((issue) => issue.code)).toContain('body_too_long')
  })

  it('suppresses opted-out, unverified, unlinked and cross-school recipients', () => {
    const result = resolveEligibleRecipients(request(), [
      recipient(),
      recipient({ id: 'opted-out', optedIn: false }),
      recipient({ id: 'unverified', verified: false }),
      recipient({ id: 'unlinked', linkedToSchool: false }),
      recipient({ id: 'no-address', address: '' }),
      recipient({ id: 'other-school', schoolId: 'school-2' }),
    ])
    expect(result.eligible.map((item) => item.id)).toEqual(['guardian-1'])
    expect(result.suppressed).toHaveLength(5)
    expect(result.issues.map((issue) => issue.code)).toEqual([
      'recipient_opted_out', 'recipient_not_verified', 'recipient_not_linked', 'recipient_missing_address', 'cross_school_recipient',
    ])
  })

  it('does not select recipients who are subscribed to another channel', () => {
    const result = resolveEligibleRecipients(request(), [recipient({ channel: 'email' })])
    expect(result.eligible).toEqual([])
    expect(result.suppressed).toEqual([])
  })

  it('rejects duplicate recipient IDs rather than sending twice', () => {
    const result = resolveEligibleRecipients(request(), [recipient(), recipient()])
    expect(result.eligible).toHaveLength(1)
    expect(result.issues.map((issue) => issue.code)).toContain('duplicate_recipient')
  })

  it('handles quiet hours that cross midnight', () => {
    const quiet = { startMinute: 21 * 60, endMinute: 7 * 60, timezone: 'Africa/Kampala' }
    expect(isWithinQuietHours(22 * 60, quiet)).toBe(true)
    expect(isWithinQuietHours(6 * 60, quiet)).toBe(true)
    expect(isWithinQuietHours(12 * 60, quiet)).toBe(false)
    expect(() => isWithinQuietHours(1440, quiet)).toThrow(RangeError)
  })

  it('enforces the message lifecycle', () => {
    expect(canTransitionMessage('draft', 'queued')).toBe(true)
    expect(canTransitionMessage('queued', 'sending')).toBe(true)
    expect(canTransitionMessage('sent', 'queued')).toBe(false)
    expect(canTransitionMessage('cancelled', 'sending')).toBe(false)
  })

  it('summarizes delivery attempts by state', () => {
    expect(summarizeDeliveries([
      { recipientId: 'a', state: 'sent' },
      { recipientId: 'b', state: 'failed' },
      { recipientId: 'c', state: 'suppressed' },
      { recipientId: 'd', state: 'queued' },
    ])).toEqual({ queued: 1, sent: 1, failed: 1, suppressed: 1 })
  })
})
