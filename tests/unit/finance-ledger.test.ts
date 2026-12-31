// prettier-ignore
import { describe, expect, it } from 'vitest'
// prettier-ignore
import { deriveInvoiceStatus, invoiceBalance, invoiceTotal, validateInvoice, validatePaymentAllocation, type Invoice, type Payment } from '~/modules/finance/ledger'

// prettier-ignore
const invoice: Invoice = { invoiceId: 'inv-1', schoolId: 'school-1', studentId: 'student-1', currency: 'UGX', status: 'issued', dueOn: '2027-02-01', lines: [{ description: 'Tuition', quantity: 1, unitAmount: 500000 }, { description: 'Development fee', quantity: 1, unitAmount: 100000 }] }
// prettier-ignore
const payment: Payment = { paymentId: 'pay-1', schoolId: 'school-1', studentId: 'student-1', currency: 'UGX', amount: 400000, status: 'succeeded', provider: 'mobile_money_provider', providerReference: 'TXN-123' }

describe('school fee ledger', () => {
  it('calculates invoice totals using integer currency units', () => {
    expect(invoiceTotal(invoice.lines)).toBe(600000)
    expect(validateInvoice(invoice)).toEqual([])
  })
  it('allocates only settled provider payments to matching learner invoices', () => {
    expect(validatePaymentAllocation(payment, invoice, [], 400000)).toEqual([])
    expect(
      validatePaymentAllocation({ ...payment, status: 'pending' }, invoice, [], 400000).map(
        (x) => x.code,
      ),
    ).toContain('payment_not_settled')
    expect(
      validatePaymentAllocation({ ...payment, studentId: 'other' }, invoice, [], 400000).map(
        (x) => x.code,
      ),
    ).toContain('scope_mismatch')
  })
  it('prevents allocations beyond payment amount or invoice balance', () => {
    const previous = [{ paymentId: 'pay-1', invoiceId: 'inv-1', amount: 350000 }]
    expect(
      validatePaymentAllocation(payment, invoice, previous, 100000).map((x) => x.code),
    ).toContain('allocation_exceeds_payment')
    expect(
      validatePaymentAllocation({ ...payment, amount: 900000 }, invoice, previous, 300000).map(
        (x) => x.code,
      ),
    ).toContain('allocation_exceeds_balance')
  })
  it('derives partial and paid invoice states from allocations', () => {
    expect(deriveInvoiceStatus(600000, 0)).toBe('issued')
    expect(deriveInvoiceStatus(600000, 200000)).toBe('part_paid')
    expect(deriveInvoiceStatus(600000, 600000)).toBe('paid')
    expect(
      invoiceBalance(invoice, [{ paymentId: 'pay-1', invoiceId: 'inv-1', amount: 250000 }]),
    ).toBe(350000)
  })
})
