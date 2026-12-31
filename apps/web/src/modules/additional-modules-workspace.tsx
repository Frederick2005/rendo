import { useMemo, useState, type FormEvent } from 'react'
import '~/styles/additional-modules.css'

type ExtraModule = 'Behaviour' | 'School calendar' | 'Individual needs' | 'Facilities'

type Item = {
  id: string
  title: string
  subtitle: string
  status: 'Open' | 'In progress' | 'Review' | 'Completed'
  detail: string
}

const moduleData: Record<
  ExtraModule,
  {
    description: string
    tabs: string[]
    stats: [string, string, string][]
    fields: string[]
    rows: Item[]
  }
> = {
  Behaviour: {
    description:
      'Record, review and follow up student behaviour and safeguarding concerns with controlled access.',
    tabs: ['All cases', 'Open cases', 'Follow-up', 'Closed cases'],
    stats: [
      ['12', 'Cases this term', 'Sample school data'],
      ['4', 'Open cases', 'Require follow-up'],
      ['3', 'Awaiting review', 'Restricted access'],
      ['5', 'Closed', 'With recorded outcomes'],
    ],
    fields: ['Learner name', 'Case category', 'Incident date', 'Assigned staff member', 'Summary'],
    rows: [
      {
        id: 'BEH-024',
        title: 'Repeated lateness',
        subtitle: 'Amina Nambasa · Senior 4 North',
        status: 'In progress',
        detail:
          'Follow-up meeting requested. Restricted case information is visible only to authorised staff.',
      },
      {
        id: 'BEH-021',
        title: 'Classroom disruption',
        subtitle: 'Senior 2 West · Teacher referral',
        status: 'Review',
        detail: 'Referral submitted for authorised review.',
      },
      {
        id: 'BEH-018',
        title: 'Positive recognition',
        subtitle: 'Brian Ochieng · Senior 3 East',
        status: 'Completed',
        detail: 'Recognition recorded and shared with the authorised school team.',
      },
    ],
  },
  'School calendar': {
    description:
      'Coordinate term dates, school events, holidays, closures and important school activities.',
    tabs: ['All events', 'Academic dates', 'Events', 'Holidays & closures'],
    stats: [
      ['18', 'Events this term', 'Sample calendar'],
      ['3', 'Upcoming this week', 'Next 7 days'],
      ['2', 'School closures', 'Published dates'],
      ['2027', 'Next academic year', 'Setup preview'],
    ],
    fields: ['Event title', 'Event type', 'Start date', 'End date', 'Audience', 'Location'],
    rows: [
      {
        id: 'CAL-031',
        title: 'Parent–teacher meeting',
        subtitle: '08 January 2027 · Main hall',
        status: 'Open',
        detail: 'Published event for parents, teachers and school leadership.',
      },
      {
        id: 'CAL-028',
        title: 'Term opening',
        subtitle: '01 February 2027 · All school',
        status: 'In progress',
        detail: 'Academic opening date awaiting final confirmation.',
      },
      {
        id: 'CAL-024',
        title: 'Public holiday',
        subtitle: '26 January 2027 · School closed',
        status: 'Completed',
        detail: 'Published school closure.',
      },
    ],
  },
  'Individual needs': {
    description:
      'Coordinate learner support plans, accommodations, reviews and authorised staff follow-up.',
    tabs: ['Support plans', 'Reviews due', 'Accommodations', 'Archived'],
    stats: [
      ['16', 'Active plans', 'Sample school data'],
      ['5', 'Reviews due', 'Next 30 days'],
      ['9', 'Accommodations', 'Across 6 learners'],
      ['2', 'Awaiting approval', 'Restricted information'],
    ],
    fields: ['Learner name', 'Support category', 'Plan owner', 'Review date', 'Support actions'],
    rows: [
      {
        id: 'SUP-016',
        title: 'Learning support plan',
        subtitle: 'Cynthia Ayaa · Senior 2 West',
        status: 'In progress',
        detail:
          'Teacher accommodations and review schedule. Access is restricted to authorised staff.',
      },
      {
        id: 'SUP-012',
        title: 'Assessment accommodation',
        subtitle: 'Senior 4 North · Review due 12 Jan',
        status: 'Review',
        detail: 'Assessment support arrangement awaiting review.',
      },
      {
        id: 'SUP-009',
        title: 'Attendance support',
        subtitle: 'Senior 1 East · Reviewed 18 Dec',
        status: 'Completed',
        detail: 'Support review completed and recorded.',
      },
    ],
  },
  Facilities: {
    description:
      'Manage school spaces, equipment, reservations, capacity and maintenance requests.',
    tabs: ['Bookings', 'Facilities', 'Maintenance', 'Availability'],
    stats: [
      ['24', 'Bookable resources', 'Sample school data'],
      ['8', 'Bookings today', 'Across 5 locations'],
      ['3', 'Maintenance tasks', 'Need attention'],
      ['2', 'Booking conflicts', 'Awaiting resolution'],
    ],
    fields: [
      'Resource name',
      'Booking purpose',
      'Requested by',
      'Start date & time',
      'End date & time',
    ],
    rows: [
      {
        id: 'FAC-042',
        title: 'Science laboratory',
        subtitle: 'Agnes Nanyonga · 10:00–11:30',
        status: 'Open',
        detail: 'Capacity 40. Booking request awaiting facilities confirmation.',
      },
      {
        id: 'FAC-039',
        title: 'Main hall',
        subtitle: 'School assembly · 14:00–15:00',
        status: 'In progress',
        detail: 'Approved booking. Capacity 350.',
      },
      {
        id: 'FAC-035',
        title: 'Computer laboratory',
        subtitle: 'Maintenance · ICT department',
        status: 'Review',
        detail: 'Equipment inspection required before the next booking.',
      },
    ],
  },
}

export function AdditionalModulesWorkspace({ module }: { module: ExtraModule }) {
  const config = moduleData[module]
  const [tab, setTab] = useState<string>(config.tabs[0] ?? '')
  const [query, setQuery] = useState('')
  const [rows, setRows] = useState(config.rows)
  const [selected, setSelected] = useState<Item | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [values, setValues] = useState<Record<string, string>>({})
  const [notice, setNotice] = useState('')
  const visible = useMemo(
    () =>
      rows.filter(
        (item) =>
          (tab === config.tabs[0] ||
            (tab.toLowerCase().includes('open') && item.status !== 'Completed') ||
            (tab.toLowerCase().includes('review') && item.status === 'Review') ||
            (tab.toLowerCase().includes('closed') && item.status === 'Completed') ||
            (!tab.toLowerCase().includes('open') &&
              !tab.toLowerCase().includes('review') &&
              !tab.toLowerCase().includes('closed'))) &&
          [item.id, item.title, item.subtitle]
            .join(' ')
            .toLowerCase()
            .includes(query.toLowerCase()),
      ),
    [rows, tab, query, config.tabs],
  )
  function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const title = values[config.fields[0] ?? '']?.trim()
    if (!title) return
    const item: Item = {
      id: module.slice(0, 3).toUpperCase() + '-' + String(Date.now()).slice(-5),
      title,
      subtitle:
        config.fields
          .slice(1, 3)
          .map((field) => values[field])
          .filter(Boolean)
          .join(' · ') || 'New preview item',
      status: 'Open',
      detail: Object.entries(values)
        .map(([key, value]) => key + ': ' + value)
        .join('\n'),
    }
    setRows((current) => [item, ...current])
    setSelected(item)
    setValues({})
    setFormOpen(false)
    setNotice(
      'Preview item created on this device only. It has not been saved to a school database.',
    )
  }
  return (
    <section className="extra-workspace">
      <header className="extra-heading">
        <div>
          <span className="extra-eyebrow">RENDO MODULE PREVIEW</span>
          <h1>{module}</h1>
          <p>{config.description}</p>
        </div>
        <button className="extra-primary" onClick={() => setFormOpen(true)}>
          ＋ New{' '}
          {module === 'School calendar'
            ? 'event'
            : module === 'Facilities'
              ? 'booking'
              : module === 'Behaviour'
                ? 'case'
                : 'support plan'}
        </button>
      </header>
      <div className="extra-stats">
        {config.stats.map(([value, label, note]) => (
          <article key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
            <small>{note}</small>
          </article>
        ))}
      </div>
      <section className="extra-panel">
        <nav className="extra-tabs" aria-label={module + ' sections'}>
          {config.tabs.map((item) => (
            <button
              key={item}
              className={tab === item ? 'active' : ''}
              onClick={() => setTab(item)}
            >
              {item}
            </button>
          ))}
        </nav>
        <div className="extra-tools">
          <input
            aria-label={'Search ' + module}
            placeholder={'Search ' + module.toLowerCase() + '...'}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <span>{visible.length} records</span>
        </div>
        <div className="extra-table-wrap">
          <table>
            <thead>
              <tr>
                <th>Record</th>
                <th>Reference</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {visible.map((item) => (
                <tr key={item.id}>
                  <td>
                    <strong>{item.title}</strong>
                    <small>{item.subtitle}</small>
                  </td>
                  <td>{item.id}</td>
                  <td>
                    <span
                      className={'extra-status ' + item.status.toLowerCase().replaceAll(' ', '-')}
                    >
                      {item.status}
                    </span>
                  </td>
                  <td>
                    <button onClick={() => setSelected(item)}>Details</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {visible.length === 0 && (
            <p className="extra-empty">No matching records. Try another search or section.</p>
          )}
        </div>
      </section>
      <aside className="extra-notice">
        <strong>Preview data only</strong>
        <span>
          These screens let you explore the proposed workflows. Sample records are fictional;
          changes are temporary and are not written to the live school database. Confidential
          learner information must be protected by server-side permissions before launch.
        </span>
      </aside>
      {selected && (
        <div className="extra-detail">
          <button
            className="extra-close"
            onClick={() => setSelected(null)}
            aria-label="Close details"
          >
            ×
          </button>
          <span className="extra-eyebrow">RECORD DETAILS · {selected.id}</span>
          <h2>{selected.title}</h2>
          <p>{selected.subtitle}</p>
          <p>{selected.detail}</p>
          <span className={'extra-status ' + selected.status.toLowerCase().replaceAll(' ', '-')}>
            {selected.status}
          </span>
        </div>
      )}
      {notice && (
        <div className="extra-toast" role="status">
          {notice}
          <button onClick={() => setNotice('')}>Dismiss</button>
        </div>
      )}
      {formOpen && (
        <div
          className="extra-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setFormOpen(false)
          }}
        >
          <form className="extra-form" onSubmit={create}>
            <div className="extra-form-head">
              <div>
                <span className="extra-eyebrow">NEW {module.toUpperCase()} ITEM</span>
                <h2>
                  Create{' '}
                  {module === 'School calendar'
                    ? 'event'
                    : module === 'Facilities'
                      ? 'booking'
                      : module === 'Behaviour'
                        ? 'case'
                        : 'support plan'}
                </h2>
              </div>
              <button type="button" onClick={() => setFormOpen(false)} aria-label="Close form">
                ×
              </button>
            </div>
            {config.fields.map((field) => (
              <label key={field}>
                {field}
                <input
                  required={field === config.fields[0]}
                  value={values[field] ?? ''}
                  onChange={(event) =>
                    setValues((current) => ({ ...current, [field]: event.target.value }))
                  }
                />
              </label>
            ))}
            <div className="extra-form-actions">
              <span>Local preview only</span>
              <button type="button" onClick={() => setFormOpen(false)}>
                Cancel
              </button>
              <button className="extra-primary" type="submit">
                Create preview
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  )
}
