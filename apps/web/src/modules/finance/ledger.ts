// prettier-ignore
export type InvoiceStatus = 'draft' | 'issued' | 'part_paid' | 'paid' | 'void'
// prettier-ignore
export type PaymentStatus = 'initiated' | 'pending' | 'succeeded' | 'failed' | 'reversed'
// prettier-ignore
export type InvoiceLine = Readonly<{ description: string; quantity: number; unitAmount: number }>
// prettier-ignore
export type Invoice = Readonly<{ invoiceId: string; schoolId: string; studentId: string; currency: string; status: InvoiceStatus; lines: readonly InvoiceLine[]; dueOn: string }>
// prettier-ignore
export type Payment = Readonly<{ paymentId: string; schoolId: string; studentId: string; currency: string; amount: number; status: PaymentStatus; provider: string; providerReference: string }>
// prettier-ignore
export type PaymentAllocation = Readonly<{ paymentId: string; invoiceId: string; amount: number }>
// prettier-ignore
export type FinanceIssueCode = 'invalid_currency' | 'invalid_line' | 'invalid_due_date' | 'invalid_amount' | 'invoice_not_payable' | 'payment_not_settled' | 'scope_mismatch' | 'currency_mismatch' | 'allocation_exceeds_payment' | 'allocation_exceeds_balance' | 'provider_reference_required'
// prettier-ignore
export type FinanceIssue = Readonly<{ code: FinanceIssueCode; message: string }>
// prettier-ignore
function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(value + 'T00:00:00Z')
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}
// prettier-ignore
export function invoiceTotal(lines: readonly InvoiceLine[]): number {
  return lines.reduce((total, line) => total + Math.round(line.quantity * line.unitAmount), 0)
}
// prettier-ignore
export function validateInvoice(invoice: Invoice): FinanceIssue[] {
  const issues: FinanceIssue[] = []
  if (!/^[A-Z]{3}$/.test(invoice.currency)) issues.push({ code: 'invalid_currency', message: 'Use a three-letter ISO currency code.' })
  if (!validDate(invoice.dueOn)) issues.push({ code: 'invalid_due_date', message: 'Enter a real invoice due date.' })
  if (invoice.lines.length === 0 || invoice.lines.some(line => !line.description.trim() || !Number.isInteger(line.quantity) || line.quantity < 1 || !Number.isSafeInteger(line.unitAmount) || line.unitAmount < 0)) issues.push({ code: 'invalid_line', message: 'Invoices need valid descriptions, positive whole quantities and non-negative whole-unit amounts.' })
  if (!Number.isSafeInteger(invoiceTotal(invoice.lines)) || invoiceTotal(invoice.lines) <= 0) issues.push({ code: 'invalid_amount', message: 'Invoice total must be a positive safe integer.' })
  return issues
}
// prettier-ignore
export function invoiceBalance(invoice: Invoice, allocations: readonly PaymentAllocation[]): number {
  return Math.max(0, invoiceTotal(invoice.lines) - allocations.filter(a => a.invoiceId === invoice.invoiceId).reduce((sum, a) => sum + a.amount, 0))
}
// prettier-ignore
export function validatePaymentAllocation(payment: Payment, invoice: Invoice, allocations: readonly PaymentAllocation[], amount: number): FinanceIssue[] {
  const issues: FinanceIssue[] = []
  if (payment.status !== 'succeeded') issues.push({ code: 'payment_not_settled', message: 'Only confirmed successful provider payments can be allocated.' })
  if (invoice.status !== 'issued' && invoice.status !== 'part_paid') issues.push({ code: 'invoice_not_payable', message: 'Only issued or part-paid invoices can receive allocations.' })
  if (payment.schoolId !== invoice.schoolId || payment.studentId !== invoice.studentId) issues.push({ code: 'scope_mismatch', message: 'Payment and invoice must belong to the same school and learner.' })
  if (payment.currency !== invoice.currency) issues.push({ code: 'currency_mismatch', message: 'Payment and invoice currencies must match.' })
  if (!Number.isSafeInteger(amount) || amount <= 0) issues.push({ code: 'invalid_amount', message: 'Allocation must be a positive whole-unit amount.' })
  const alreadyAllocated = allocations.filter(a => a.paymentId === payment.paymentId).reduce((sum, a) => sum + a.amount, 0)
  if (alreadyAllocated + amount > payment.amount) issues.push({ code: 'allocation_exceeds_payment', message: 'Allocations cannot exceed the confirmed payment amount.' })
  if (amount > invoiceBalance(invoice, allocations)) issues.push({ code: 'allocation_exceeds_balance', message: 'Allocation cannot exceed the outstanding invoice balance.' })
  if (!payment.provider.trim() || !payment.providerReference.trim()) issues.push({ code: 'provider_reference_required', message: 'A provider and provider transaction reference are required.' })
  return issues
}
// prettier-ignore
export function deriveInvoiceStatus(total: number, allocated: number): InvoiceStatus {
  if (allocated <= 0) return 'issued'
  if (allocated >= total) return 'paid'
  return 'part_paid'
}
