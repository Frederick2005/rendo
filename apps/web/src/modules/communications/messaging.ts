// prettier-ignore
export type DeliveryChannel = 'email' | 'sms' | 'push'
// prettier-ignore
export type MessageState = 'draft' | 'queued' | 'sending' | 'sent' | 'partially_failed' | 'failed' | 'cancelled'

// prettier-ignore
export type CommunicationRecipient = Readonly<{
  id: string
  schoolId: string
  address: string
  channel: DeliveryChannel
  optedIn: boolean
  verified: boolean
  linkedToSchool: boolean
  quietHours?: Readonly<{ startMinute: number; endMinute: number; timezone: string }>
}>

// prettier-ignore
export type MessageRequest = Readonly<{
  id: string
  idempotencyKey: string
  schoolId: string
  createdBy: string
  channel: DeliveryChannel
  body: string
  scheduledAt?: string
}>

// prettier-ignore
export type DeliveryAttempt = Readonly<{
  recipientId: string
  state: 'queued' | 'sent' | 'failed' | 'suppressed'
  providerReference?: string
  failureCode?: string
}>

// prettier-ignore
export type CommunicationIssueCode =
  | 'missing_identifier'
  | 'invalid_channel'
  | 'empty_body'
  | 'body_too_long'
  | 'invalid_schedule'
  | 'duplicate_idempotency_key'
  | 'cross_school_recipient'
  | 'recipient_not_linked'
  | 'recipient_not_verified'
  | 'recipient_opted_out'
  | 'recipient_missing_address'
  | 'invalid_quiet_hours'
  | 'duplicate_recipient'
  | 'invalid_transition'

// prettier-ignore
export type CommunicationIssue = Readonly<{ code: CommunicationIssueCode; message: string; recipientId?: string }>

// prettier-ignore
const CHANNEL_LIMITS: Record<DeliveryChannel, number> = { email: 10000, sms: 1000, push: 2000 }

// prettier-ignore
function validIso(value: string): boolean {
  if (!value.trim()) return false
  const date = new Date(value)
  return Number.isFinite(date.getTime()) && date.toISOString() === value
}

// prettier-ignore
export function validateMessageRequest(request: MessageRequest): CommunicationIssue[] {
  const issues: CommunicationIssue[] = []
  if (!request.id.trim() || !request.idempotencyKey.trim() || !request.schoolId.trim() || !request.createdBy.trim()) {
    issues.push({ code: 'missing_identifier', message: 'A message requires an ID, idempotency key, school and creator.' })
  }
  if (!(request.channel in CHANNEL_LIMITS)) issues.push({ code: 'invalid_channel', message: 'Unsupported delivery channel.' })
  if (!request.body.trim()) issues.push({ code: 'empty_body', message: 'Message body cannot be empty.' })
  if (request.channel in CHANNEL_LIMITS && request.body.length > CHANNEL_LIMITS[request.channel]) {
    issues.push({ code: 'body_too_long', message: 'Message exceeds the channel character limit.' })
  }
  if (request.scheduledAt !== undefined && !validIso(request.scheduledAt)) {
    issues.push({ code: 'invalid_schedule', message: 'Scheduled time must be a valid ISO-8601 timestamp.' })
  }
  return issues
}

// prettier-ignore
export function resolveEligibleRecipients(
  request: MessageRequest,
  recipients: readonly CommunicationRecipient[],
): { eligible: CommunicationRecipient[]; suppressed: DeliveryAttempt[]; issues: CommunicationIssue[] } {
  const eligible: CommunicationRecipient[] = []
  const suppressed: DeliveryAttempt[] = []
  const issues: CommunicationIssue[] = []
  const seen = new Set<string>()

  for (const recipient of recipients) {
    if (seen.has(recipient.id)) {
      issues.push({ code: 'duplicate_recipient', message: 'Recipient appears more than once.', recipientId: recipient.id })
      continue
    }
    seen.add(recipient.id)

    let reason: CommunicationIssueCode | undefined
    if (recipient.schoolId !== request.schoolId) reason = 'cross_school_recipient'
    else if (!recipient.linkedToSchool) reason = 'recipient_not_linked'
    else if (!recipient.verified) reason = 'recipient_not_verified'
    else if (!recipient.optedIn) reason = 'recipient_opted_out'
    else if (!recipient.address.trim()) reason = 'recipient_missing_address'
    else if (recipient.channel !== request.channel) continue

    if (reason) {
      issues.push({ code: reason, message: 'Recipient is not eligible for this school message.', recipientId: recipient.id })
      suppressed.push({ recipientId: recipient.id, state: 'suppressed', failureCode: reason })
    } else {
      eligible.push(recipient)
    }
  }

  return { eligible, suppressed, issues }
}

// prettier-ignore
export function isWithinQuietHours(
  minuteOfDay: number,
  quietHours: NonNullable<CommunicationRecipient['quietHours']>,
): boolean {
  if (!Number.isInteger(minuteOfDay) || minuteOfDay < 0 || minuteOfDay >= 1440) {
    throw new RangeError('Minute of day must be between 0 and 1439.')
  }
  const { startMinute, endMinute } = quietHours
  if (!quietHours.timezone.trim() || !Number.isInteger(startMinute) || !Number.isInteger(endMinute) ||
    startMinute < 0 || startMinute >= 1440 || endMinute < 0 || endMinute >= 1440 || startMinute === endMinute) {
    throw new RangeError('Quiet hours require a timezone and distinct valid minute boundaries.')
  }
  return startMinute < endMinute
    ? minuteOfDay >= startMinute && minuteOfDay < endMinute
    : minuteOfDay >= startMinute || minuteOfDay < endMinute
}

// prettier-ignore
const ALLOWED_TRANSITIONS: Record<MessageState, readonly MessageState[]> = {
  draft: ['queued', 'cancelled'],
  queued: ['sending', 'cancelled'],
  sending: ['sent', 'partially_failed', 'failed'],
  sent: [],
  partially_failed: ['sending', 'cancelled'],
  failed: ['queued', 'cancelled'],
  cancelled: [],
}

// prettier-ignore
export function canTransitionMessage(from: MessageState, to: MessageState): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to)
}

// prettier-ignore
export function summarizeDeliveries(attempts: readonly DeliveryAttempt[]): {
  queued: number
  sent: number
  failed: number
  suppressed: number
} {
  return attempts.reduce((summary, attempt) => {
    summary[attempt.state] += 1
    return summary
  }, { queued: 0, sent: 0, failed: 0, suppressed: 0 })
}
