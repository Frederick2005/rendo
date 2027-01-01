import { useEffect, useState } from 'react'
import { useWorkspace } from './app-shell'

interface DemoStudent {
  student_id: string
  student_number: string
  admission_number: string
  first_name: string
  last_name: string
  other_names: string | null
  student_status: string
  admission_date: string
  class_name: string | null
  class_code: string | null
  roll_number: string | null
  enrolment_status: string | null
}

function useDemoStudents(schoolId: string | null, search: string, page: number, pageSize: number) {
  const [students, setStudents] = useState<DemoStudent[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!schoolId) return

    const controller = new AbortController()
    const params = new URLSearchParams({
      schoolId,
      search,
      limit: String(pageSize),
      offset: String((page - 1) * pageSize),
    })

    void Promise.resolve().then(() => {
      if (controller.signal.aborted) return
      setLoading(true)
      setError(null)
      return fetch(`/api/demo-students?${params.toString()}`, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      })
        .then(async (response) => {
          const body: unknown = await response.json()
          if (!response.ok || typeof body !== 'object' || body === null || !('students' in body)) {
            throw new Error('Learner records could not be loaded.')
          }
          const rows = (body as { students: unknown }).students
          if (!Array.isArray(rows)) throw new Error('Learner records response was invalid.')
          setStudents(rows as DemoStudent[])
        })
        .catch((reason: unknown) => {
          if (reason instanceof DOMException && reason.name === 'AbortError') return
          setError(
            reason instanceof Error ? reason.message : 'Learner records could not be loaded.',
          )
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false)
        })
    })

    return () => controller.abort()
  }, [schoolId, search, page, pageSize])

  return {
    students: schoolId ? students : [],
    loading: schoolId ? loading : false,
    error: schoolId ? error : null,
  }
}

function Metric({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <article className="metric-card">
      <div className="metric-top">
        <span>{label}</span>
      </div>
      <strong className="metric-value">{value}</strong>
      <div className="metric-foot">
        <span>{note}</span>
      </div>
    </article>
  )
}

export function LiveDemoOverview() {
  const { school, schools, schoolId, setSchoolId, status, retry, setView } = useWorkspace()
  const { students, loading, error } = useDemoStudents(schoolId, '', 1, 8)

  if (status === 'loading') {
    return (
      <section className="module-empty">
        <strong>Loading demo schools…</strong>
        <span>Connecting to the Rendo database.</span>
      </section>
    )
  }
  if (status === 'error') {
    return (
      <section className="module-empty">
        <strong>Demo data is unavailable</strong>
        <span>Rendo could not connect to the demo database.</span>
        <button className="module-button secondary" onClick={retry}>
          Retry connection
        </button>
      </section>
    )
  }
  if (!school) {
    return (
      <section className="module-empty">
        <strong>No demo schools found</strong>
        <span>The database returned no active synthetic demo schools.</span>
      </section>
    )
  }

  return (
    <>
      <div className="welcome-row">
        <div>
          <div className="eyebrow">LIVE SUPABASE DEMO / {school.district.toUpperCase()}</div>
          <h1>{school.school_name}</h1>
          <p>Live school records loaded from the Rendo database. This public demo is read-only.</p>
        </div>
        <div className="welcome-actions">
          <label className="table-search" aria-label="Choose demo school">
            <select
              value={schoolId ?? ''}
              onChange={(event) => setSchoolId(event.target.value)}
              aria-label="Select demo school"
            >
              {schools.map((item) => (
                <option key={item.school_id} value={item.school_id}>
                  {item.school_name.replace('Rendo Demo: ', '')}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
      <div className="metric-grid">
        <Metric
          label="Total learners"
          value={school.student_count.toLocaleString()}
          note="Live database count"
        />
        <Metric
          label="Enrolled learners"
          value={school.enrolled_count.toLocaleString()}
          note="Active enrolments"
        />
        <Metric
          label="Classes"
          value={school.class_count.toLocaleString()}
          note="Configured classes"
        />
        <Metric
          label="Academic year"
          value={school.academic_year ?? 'Not configured'}
          note="Current active year"
        />
      </div>
      <div className="dashboard-grid">
        <div className="dashboard-main">
          <section className="panel table-panel">
            <div className="panel-head">
              <div>
                <h2>Recently registered learners</h2>
                <p>Actual synthetic records from this demo school</p>
              </div>
              <button className="text-link" onClick={() => setView('Students')}>
                Open student directory →
              </button>
            </div>
            {error ? (
              <div className="empty-state">{error}</div>
            ) : loading ? (
              <div className="empty-state">Loading learners…</div>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>STUDENT</th>
                      <th>CLASS</th>
                      <th>STUDENT NUMBER</th>
                      <th>STATUS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {students.map((student) => (
                      <tr key={student.student_id}>
                        <td>
                          <strong>
                            {[student.first_name, student.other_names, student.last_name]
                              .filter(Boolean)
                              .join(' ')}
                          </strong>
                        </td>
                        <td>{student.class_name ?? 'Not allocated'}</td>
                        <td className="muted-cell">{student.student_number}</td>
                        <td>
                          <span className="status-pill present">
                            <i />
                            {student.student_status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {students.length === 0 && (
                  <div className="empty-state">No learners are available for this school.</div>
                )}
              </div>
            )}
          </section>
        </div>
        <aside className="dashboard-rail">
          <section className="panel priorities-panel">
            <div className="panel-head">
              <div>
                <h2>School information</h2>
                <p>Loaded from Supabase</p>
              </div>
            </div>
            <div className="priority-item">
              <div>
                <strong>District</strong>
                <p>{school.district}</p>
              </div>
            </div>
            <div className="priority-item">
              <div>
                <strong>Currency</strong>
                <p>{school.currency_code}</p>
              </div>
            </div>
            <div className="priority-item">
              <div>
                <strong>School status</strong>
                <p>{school.school_status}</p>
              </div>
            </div>
            <div className="priority-item">
              <div>
                <strong>Database reference</strong>
                <p>{school.slug}</p>
              </div>
            </div>
          </section>
        </aside>
      </div>
    </>
  )
}

export function LiveStudentDirectory() {
  const { school, schoolId, status } = useWorkspace()
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const pageSize = 25
  const { students, loading, error } = useDemoStudents(schoolId, search, page, pageSize)
  const hasNext = students.length === pageSize

  if (status === 'loading')
    return (
      <section className="module-empty">
        <strong>Loading student directory…</strong>
        <span>Connecting to Supabase.</span>
      </section>
    )
  if (status === 'error')
    return (
      <section className="module-empty">
        <strong>Database connection failed</strong>
        <span>Return to Overview and retry the connection.</span>
      </section>
    )
  if (!school)
    return (
      <section className="module-empty">
        <strong>Select a demo school</strong>
        <span>Choose a school to view its learners.</span>
      </section>
    )

  return (
    <section className="module-workspace">
      <div className="module-heading">
        <div>
          <div className="module-eyebrow">LIVE DATABASE / STUDENTS</div>
          <h1>Student directory</h1>
          <p>
            {school.school_name} · {school.student_count.toLocaleString()} learner records
          </p>
        </div>
      </div>
      <section className="module-panel">
        <div className="module-toolbar">
          <label className="module-search" aria-label="Search learners">
            <span aria-hidden="true">⌕</span>
            <input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value)
                setPage(1)
              }}
              placeholder="Search name, student number, admission number or class…"
            />
          </label>
          <span className="module-result-count">{loading ? 'Loading…' : `Page ${page}`}</span>
        </div>
        {error ? (
          <div className="module-empty">
            <strong>Could not load learners</strong>
            <span>{error}</span>
          </div>
        ) : loading ? (
          <div className="module-empty">
            <strong>Loading learner records…</strong>
            <span>Please wait.</span>
          </div>
        ) : (
          <div className="module-table-wrap">
            <table className="module-table" aria-label="Live student records">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Class</th>
                  <th>Student number</th>
                  <th>Admission number</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {students.map((student) => (
                  <tr key={student.student_id}>
                    <td>
                      <strong>
                        {[student.first_name, student.other_names, student.last_name]
                          .filter(Boolean)
                          .join(' ')}
                      </strong>
                      <small>Admitted {student.admission_date}</small>
                    </td>
                    <td>{student.class_name ?? 'Not allocated'}</td>
                    <td className="module-reference">{student.student_number}</td>
                    <td className="module-reference">{student.admission_number}</td>
                    <td>
                      <span
                        className={
                          student.student_status === 'enrolled' ? 'status-active' : 'status-pending'
                        }
                      >
                        {student.student_status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {students.length === 0 && (
              <div className="module-empty">
                <strong>No matching learners</strong>
                <span>Try a different name, number or class.</span>
              </div>
            )}
          </div>
        )}
        <div className="module-pagination">
          <span>
            {search
              ? 'Search results are paginated from the database.'
              : `Showing up to ${pageSize} of ${school.student_count.toLocaleString()} learners per page.`}
          </span>
          <div>
            <button disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)}>
              Previous
            </button>
            <span>Page {page}</span>
            <button disabled={!hasNext || loading} onClick={() => setPage((value) => value + 1)}>
              Next
            </button>
          </div>
        </div>
      </section>
      <div className="module-preview-note">
        <span>i</span>
        <p>
          <strong>Live demo data.</strong> These learner records are fetched from Supabase. The
          public demo is read-only; create/update actions require an authenticated school membership
          and will be enabled through the secured command layer.
        </p>
      </div>
    </section>
  )
}
