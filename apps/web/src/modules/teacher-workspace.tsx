import { useMemo, useState, type FormEvent } from 'react'
import '~/styles/teacher-workspace.css'

type TeacherTab = 'My classes' | 'Assignments' | 'Timetable' | 'Resources'
type Assignment = {
  id: string
  title: string
  subject: string
  className: string
  due: string
  status: 'Draft' | 'Published'
}
type Resource = { id: string; title: string; subject: string; kind: string; shared: string }

const initialAssignments: Assignment[] = [
  {
    id: 'ASN-204',
    title: 'Linear equations practice',
    subject: 'Mathematics',
    className: 'S.4 North',
    due: '05 Jan 2027',
    status: 'Published',
  },
  {
    id: 'ASN-201',
    title: 'Algebra revision questions',
    subject: 'Mathematics',
    className: 'S.3 East',
    due: '03 Jan 2027',
    status: 'Published',
  },
  {
    id: 'ASN-198',
    title: 'Holiday problem set',
    subject: 'Mathematics',
    className: 'S.2 West',
    due: '08 Jan 2027',
    status: 'Draft',
  },
]

const initialResources: Resource[] = [
  {
    id: 'RES-041',
    title: 'Quadratic equations notes',
    subject: 'Mathematics',
    kind: 'PDF notes',
    shared: '28 Dec 2026',
  },
  {
    id: 'RES-038',
    title: 'Algebra worked examples',
    subject: 'Mathematics',
    kind: 'Worksheet',
    shared: '22 Dec 2026',
  },
  {
    id: 'RES-032',
    title: 'End-of-topic revision',
    subject: 'Mathematics',
    kind: 'Practice set',
    shared: '18 Dec 2026',
  },
]

const classes = [
  {
    name: 'S.4 North',
    subject: 'Mathematics',
    learners: 38,
    next: 'Monday · Period 2',
    room: 'Room 12',
  },
  {
    name: 'S.3 East',
    subject: 'Mathematics',
    learners: 42,
    next: 'Monday · Period 4',
    room: 'Room 8',
  },
  {
    name: 'S.2 West',
    subject: 'Mathematics',
    learners: 36,
    next: 'Tuesday · Period 1',
    room: 'Room 6',
  },
]

const timetable = [
  {
    day: 'Monday',
    time: '08:00–08:40',
    subject: 'Mathematics',
    className: 'S.4 North',
    room: 'Room 12',
  },
  {
    day: 'Monday',
    time: '10:20–11:00',
    subject: 'Mathematics',
    className: 'S.3 East',
    room: 'Room 8',
  },
  {
    day: 'Tuesday',
    time: '08:00–08:40',
    subject: 'Mathematics',
    className: 'S.2 West',
    room: 'Room 6',
  },
  {
    day: 'Wednesday',
    time: '09:20–10:00',
    subject: 'Mathematics',
    className: 'S.4 North',
    room: 'Room 12',
  },
  {
    day: 'Thursday',
    time: '11:00–11:40',
    subject: 'Mathematics',
    className: 'S.3 East',
    room: 'Room 8',
  },
]

const learners = [
  { name: 'Amina Nambasa', id: 'REN-2401', state: 'Active' },
  { name: 'Brian Ochieng', id: 'REN-2388', state: 'Active' },
  { name: 'Cynthia Ayaa', id: 'REN-2374', state: 'Needs review' },
  { name: 'Daniel Mugisha', id: 'REN-2369', state: 'Active' },
]

export function TeacherWorkspace({ view }: { view: string }) {
  const initialTab: TeacherTab =
    view === 'Assignments' || view === 'Resources' || view === 'Timetable' ? view : 'My classes'
  const [tab, setTab] = useState<TeacherTab>(initialTab)
  const [selectedClass, setSelectedClass] = useState<string>(classes[0]?.name ?? '')
  const [assignments, setAssignments] = useState(initialAssignments)
  const [resources, setResources] = useState(initialResources)
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [title, setTitle] = useState('')
  const [subject, setSubject] = useState('Mathematics')
  const [className, setClassName] = useState<string>(classes[0]?.name ?? '')
  const [due, setDue] = useState('2027-01-05')
  const [notice, setNotice] = useState('')

  const filteredAssignments = useMemo(
    () =>
      assignments.filter((item) =>
        [item.title, item.subject, item.className, item.id]
          .join(' ')
          .toLowerCase()
          .includes(search.toLowerCase()),
      ),
    [assignments, search],
  )

  function createItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const id = (tab === 'Assignments' ? 'ASN-' : 'RES-') + String(Date.now()).slice(-5)
    if (tab === 'Assignments') {
      setAssignments((current) => [
        {
          id,
          title: title.trim(),
          subject,
          className,
          due: new Date(due + 'T00:00:00').toLocaleDateString('en-GB', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          }),
          status: 'Draft',
        },
        ...current,
      ])
      setNotice('Assignment draft added to this preview session only.')
    } else {
      setResources((current) => [
        { id, title: title.trim(), subject, kind: 'Shared resource', shared: 'Just now' },
        ...current,
      ])
      setNotice('Resource added to this preview session only.')
    }
    setTitle('')
    setShowForm(false)
  }

  return (
    <section className="teacher-workspace">
      <header className="teacher-heading">
        <div>
          <span className="teacher-eyebrow">TEACHER WORKSPACE / PREVIEW</span>
          <h1>{tab === 'My classes' ? 'My classes' : tab}</h1>
          <p>Agnes Nanyonga · Mathematics Department · Greenhill College</p>
        </div>
        {(tab === 'Assignments' || tab === 'Resources') && (
          <button className="teacher-primary" onClick={() => setShowForm(true)}>
            {tab === 'Assignments' ? '＋ Create assignment' : '＋ Share resource'}
          </button>
        )}
      </header>

      <div className="teacher-stats">
        <article>
          <span>Assigned classes</span>
          <strong>3</strong>
          <small>116 learners</small>
        </article>
        <article>
          <span>Lessons this week</span>
          <strong>18</strong>
          <small>Across 3 class groups</small>
        </article>
        <article>
          <span>Open assignments</span>
          <strong>{assignments.filter((item) => item.status === 'Published').length}</strong>
          <small>Published to learners</small>
        </article>
        <article>
          <span>Drafts to finish</span>
          <strong>{assignments.filter((item) => item.status === 'Draft').length}</strong>
          <small>Not yet visible to learners</small>
        </article>
      </div>

      <nav className="teacher-tabs" aria-label="Teacher workspace sections">
        {(['My classes', 'Assignments', 'Timetable', 'Resources'] as TeacherTab[]).map((item) => (
          <button
            key={item}
            className={tab === item ? 'active' : ''}
            aria-current={tab === item ? 'page' : undefined}
            onClick={() => {
              setTab(item)
              setSearch('')
              setNotice('')
            }}
          >
            {item}
          </button>
        ))}
      </nav>

      {tab === 'My classes' && (
        <div className="teacher-columns">
          <section className="teacher-panel">
            <div className="teacher-panel-heading">
              <div>
                <h2>Class groups</h2>
                <p>Your current teaching allocations</p>
              </div>
              <span>3 classes</span>
            </div>
            <div className="teacher-class-list">
              {classes.map((item) => (
                <button
                  key={item.name}
                  className={selectedClass === item.name ? 'selected' : ''}
                  onClick={() => setSelectedClass(item.name)}
                >
                  <span className="teacher-class-icon">CL</span>
                  <span className="teacher-class-copy">
                    <strong>{item.name}</strong>
                    <small>
                      {item.subject} · {item.learners} learners
                    </small>
                    <small>Next: {item.next}</small>
                  </span>
                  <span className="teacher-chevron">›</span>
                </button>
              ))}
            </div>
          </section>
          <section className="teacher-panel">
            <div className="teacher-panel-heading">
              <div>
                <h2>{selectedClass}</h2>
                <p>Class register · sample roster</p>
              </div>
              <span>{classes.find((item) => item.name === selectedClass)?.room}</span>
            </div>
            <div className="teacher-roster">
              {learners.map((learner) => (
                <div key={learner.id}>
                  <span className="teacher-avatar">
                    {learner.name
                      .split(' ')
                      .map((part) => part[0])
                      .join('')}
                  </span>
                  <span>
                    <strong>{learner.name}</strong>
                    <small>{learner.id}</small>
                  </span>
                  <em className={learner.state === 'Active' ? 'good' : 'review'}>
                    {learner.state}
                  </em>
                </div>
              ))}
            </div>
            <p className="teacher-hint">
              Only a sample of the class roster is shown in this preview.
            </p>
          </section>
        </div>
      )}

      {tab === 'Assignments' && (
        <section className="teacher-panel">
          <div className="teacher-panel-heading">
            <div>
              <h2>Assignments</h2>
              <p>Create drafts, publish work and track what has been shared with learners.</p>
            </div>
            <span>{filteredAssignments.length} items</span>
          </div>
          <div className="teacher-toolbar">
            <input
              aria-label="Search assignments"
              placeholder="Search assignments, classes or reference..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <div className="teacher-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Assignment</th>
                  <th>Class</th>
                  <th>Due date</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredAssignments.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <strong>{item.title}</strong>
                      <small>
                        {item.subject} · {item.id}
                      </small>
                    </td>
                    <td>{item.className}</td>
                    <td>{item.due}</td>
                    <td>
                      <span className={'teacher-pill ' + item.status.toLowerCase()}>
                        {item.status}
                      </span>
                    </td>
                    <td>
                      <button
                        onClick={() => {
                          setAssignments((current) =>
                            current.map((row) =>
                              row.id === item.id
                                ? { ...row, status: row.status === 'Draft' ? 'Published' : 'Draft' }
                                : row,
                            ),
                          )
                          setNotice('Assignment status changed in this preview only.')
                        }}
                      >
                        {item.status === 'Draft' ? 'Publish preview' : 'Move to draft'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filteredAssignments.length === 0 && (
              <p className="teacher-empty">No assignments match your search.</p>
            )}
          </div>
        </section>
      )}

      {tab === 'Timetable' && (
        <section className="teacher-panel">
          <div className="teacher-panel-heading">
            <div>
              <h2>My teaching timetable</h2>
              <p>Weekly lesson plan and assigned classrooms</p>
            </div>
            <span>Term III · 2026</span>
          </div>
          <div className="teacher-schedule">
            {timetable.map((item, index) => (
              <article key={item.day + item.time}>
                <span className="teacher-period">{String(index + 1).padStart(2, '0')}</span>
                <div>
                  <strong>{item.subject}</strong>
                  <small>
                    {item.className} · {item.room}
                  </small>
                </div>
                <span className="teacher-schedule-time">
                  {item.day}
                  <strong>{item.time}</strong>
                </span>
              </article>
            ))}
          </div>
        </section>
      )}

      {tab === 'Resources' && (
        <section className="teacher-panel">
          <div className="teacher-panel-heading">
            <div>
              <h2>Teaching resources</h2>
              <p>Materials shared with your assigned classes</p>
            </div>
            <span>{resources.length} resources</span>
          </div>
          <div className="teacher-resource-list">
            {resources.map((item) => (
              <article key={item.id}>
                <span className="teacher-resource-icon">DOC</span>
                <div>
                  <strong>{item.title}</strong>
                  <small>
                    {item.subject} · {item.kind} · {item.id}
                  </small>
                </div>
                <span>{item.shared}</span>
                <button
                  onClick={() =>
                    setNotice('Resource preview opened. File storage is not connected yet.')
                  }
                >
                  Open
                </button>
              </article>
            ))}
          </div>
        </section>
      )}

      <aside className="teacher-preview-note">
        <strong>Preview data only</strong>
        <span>
          These teacher workflows use fictional sample data and temporary in-session state.
          Assignment and resource changes are not saved to a school database, and no learner records
          are being changed.
        </span>
      </aside>
      {notice && (
        <div className="teacher-toast" role="status">
          {notice}
          <button onClick={() => setNotice('')}>Dismiss</button>
        </div>
      )}
      {showForm && (
        <div
          className="teacher-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setShowForm(false)
          }}
        >
          <form
            className="teacher-form"
            role="dialog"
            aria-modal="true"
            aria-labelledby="teacher-form-title"
            onSubmit={createItem}
          >
            <div className="teacher-form-heading">
              <div>
                <span className="teacher-eyebrow">TEACHER PREVIEW</span>
                <h2 id="teacher-form-title">
                  {tab === 'Assignments' ? 'Create assignment' : 'Share teaching resource'}
                </h2>
              </div>
              <button type="button" aria-label="Close form" onClick={() => setShowForm(false)}>
                ×
              </button>
            </div>
            <label>
              Title
              <input
                required
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Enter a clear title"
              />
            </label>
            <label>
              Subject
              <input
                required
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
              />
            </label>
            <label>
              Class
              <select value={className} onChange={(event) => setClassName(event.target.value)}>
                {classes.map((item) => (
                  <option key={item.name}>{item.name}</option>
                ))}
              </select>
            </label>
            {tab === 'Assignments' && (
              <label>
                Due date
                <input
                  type="date"
                  required
                  value={due}
                  onChange={(event) => setDue(event.target.value)}
                />
              </label>
            )}
            <div className="teacher-form-actions">
              <span>Local preview only</span>
              <button type="button" onClick={() => setShowForm(false)}>
                Cancel
              </button>
              <button className="teacher-primary" type="submit">
                Save preview
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  )
}
