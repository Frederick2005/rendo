import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ModuleWorkspace } from '~/modules/module-workspace'

describe('Rendo module workspaces', () => {
  it('renders the student information workspace with synthetic records and actions', () => {
    const html = renderToStaticMarkup(<ModuleWorkspace role="owner" view="Students" />)
    expect(html).toContain('Student information')
    expect(html).toContain('Amina Nambasa')
    expect(html).toContain('Export CSV')
    expect(html).toContain('New student')
    expect(html).toContain('Preview environment')
  })

  it('renders finance records with explicit payment status and amount', () => {
    const html = renderToStaticMarkup(<ModuleWorkspace role="bursar" view="Fee collection" />)
    expect(html).toContain('Finance &amp; bursary')
    expect(html).toContain('PAY-84301')
    expect(html).toContain('UGX 850,000')
    expect(html).toContain('Pending')
  })

  it('renders a separate approval centre for headteacher approvals', () => {
    const html = renderToStaticMarkup(<ModuleWorkspace role="headteacher" view="Approvals" />)
    expect(html).toContain('Approval centre')
    expect(html).toContain('APR-081')
    expect(html).toContain('S.4 Mathematics marks')
  })

  it('renders additional school operations modules', () => {
    const library = renderToStaticMarkup(<ModuleWorkspace role="owner" view="Library" />)
    const transport = renderToStaticMarkup(<ModuleWorkspace role="owner" view="Transport" />)
    const boarding = renderToStaticMarkup(<ModuleWorkspace role="owner" view="Boarding" />)
    const inventory = renderToStaticMarkup(<ModuleWorkspace role="owner" view="Inventory" />)
    expect(library).toContain('Library management')
    expect(transport).toContain('Transport management')
    expect(boarding).toContain('Boarding management')
    expect(inventory).toContain('Inventory &amp; procurement')
  })
  it('renders a working attendance register preview', () => {
    const html = renderToStaticMarkup(<ModuleWorkspace role="teacher" view="Attendance" />)
    expect(html).toContain('LIVE REGISTER PREVIEW')
    expect(html).toContain('Amina Nambasa')
    expect(html).toContain('Submit register')
  })

  it('renders marks entry and moderation controls', () => {
    const html = renderToStaticMarkup(<ModuleWorkspace role="teacher" view="Marks entry" />)
    expect(html).toContain('ASSESSMENT WORKSPACE')
    expect(html).toContain('Senior 4 Mathematics')
    expect(html).toContain('Submit for review')
    expect(html).toContain('Import CSV')
    expect(html).toContain('Download template')
    expect(html).toContain('data-mark-input="true"')
    expect(html).toContain('value="scored"')
  })

  it('renders payment reconciliation and verification controls', () => {
    const html = renderToStaticMarkup(<ModuleWorkspace role="bursar" view="Payments" />)
    expect(html).toContain('PAYMENT VERIFICATION')
    expect(html).toContain('Provider reference')
    expect(html).toContain('Match transaction')
  })

  it('renders admissions review and approval decision workflows', () => {
    const admissions = renderToStaticMarkup(<ModuleWorkspace role="registrar" view="Admissions" />)
    const approvals = renderToStaticMarkup(<ModuleWorkspace role="headteacher" view="Approvals" />)
    expect(admissions).toContain('APPLICATION REVIEW')
    expect(admissions).toContain('Update application')
    expect(approvals).toContain('DECISION WORKSPACE')
    expect(approvals).toContain('Record decision')
  })

  it('keeps the assessment design and moderation tabs reachable', () => {
    const head = renderToStaticMarkup(<ModuleWorkspace role="headteacher" view="Examinations" />)
    const teacher = renderToStaticMarkup(<ModuleWorkspace role="teacher" view="Marks entry" />)
    for (const tab of ['Assessment plans', 'Moderation', 'Rubrics']) expect(head).toContain(tab)
    expect(teacher).toContain('Rubrics')
  })
})
