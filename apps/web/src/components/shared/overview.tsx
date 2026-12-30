import { useMemo, useState, type ReactNode } from 'react'
import { roleConfigs, useWorkspace, type RoleId } from './app-shell'
import { ModuleWorkspace } from '~/modules/module-workspace'
import { StudentIdCardsWorkspace } from '~/modules/students/student-id-cards-workspace'
import { AdditionalModulesWorkspace } from '~/modules/additional-modules-workspace'
import { TeacherWorkspace } from '~/modules/teacher-workspace'

function Icon({ name, size = 18 }: { name: string; size?: number }) {
  const paths: Record<string, ReactNode> = {
    plus: <path d="M12 5v14M5 12h14" />,
    arrow: <path d="M5 12h14m-6-6 6 6-6 6" />,
    more: (
      <>
        <circle cx="5" cy="12" r="1" />
        <circle cx="12" cy="12" r="1" />
        <circle cx="19" cy="12" r="1" />
      </>
    ),
    search: (
      <>
        <circle cx="10.5" cy="10.5" r="6.5" />
        <path d="m16 16 5 5" />
      </>
    ),
    download: (
      <>
        <path d="M12 3v12m-4-4 4 4 4-4" />
        <path d="M4 17v4h16v-4" />
      </>
    ),
    trend: (
      <>
        <path d="m3 16 6-6 4 4 8-9" />
        <path d="M15 5h6v6" />
      </>
    ),
    users: (
      <>
        <path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
        <circle cx="10" cy="7" r="4" />
        <path d="M20 21v-2a4 4 0 0 0-3-3.87" />
      </>
    ),
    wallet: (
      <>
        <rect x="3" y="5" width="18" height="15" rx="2" />
        <path d="M3 8h18M16 14h.01" />
      </>
    ),
    calendar: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M16 3v4M8 3v4M3 10h18" />
      </>
    ),
    book: (
      <>
        <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 1 4 17.5z" />
        <path d="M4 17.5A2.5 2.5 0 0 1 6.5 15H20" />
      </>
    ),
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </>
    ),
    award: (
      <>
        <circle cx="12" cy="8" r="6" />
        <path d="m8 13-1 8 5-3 5 3-1-8" />
      </>
    ),
    file: (
      <>
        <path d="M6 3h8l5 5v13H6z" />
        <path d="M14 3v5h5" />
      </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
    alert: (
      <>
        <path d="M12 9v4m0 4h.01" />
        <path d="M10.3 3.9 2.6 17.2A2 2 0 0 0 4.3 20h15.4a2 2 0 0 0 1.7-2.8L13.7 3.9a2 2 0 0 0-3.4 0Z" />
      </>
    ),
    message: (
      <>
        <path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8A8.5 8.5 0 0 1 8.7 3.9a8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z" />
      </>
    ),
    chevron: <path d="m7 10 5 5 5-5" />,
    filter: (
      <>
        <path d="M4 6h16M7 12h10m-7 6h4" />
      </>
    ),
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name] ?? paths.file}
    </svg>
  )
}

const students = [
  {
    name: 'Amina Nambasa',
    id: 'GH-2401',
    className: 'S.4 North',
    status: 'Present',
    initials: 'AN',
    tone: 'lilac',
  },
  {
    name: 'Brian Ochieng',
    id: 'GH-2388',
    className: 'S.3 East',
    status: 'Present',
    initials: 'BO',
    tone: 'peach',
  },
  {
    name: 'Cynthia Ayaa',
    id: 'GH-2374',
    className: 'S.2 West',
    status: 'Late',
    initials: 'CA',
    tone: 'mint',
  },
  {
    name: 'Daniel Mugisha',
    id: 'GH-2369',
    className: 'S.5 North',
    status: 'Absent',
    initials: 'DM',
    tone: 'blue',
  },
]

function Metric({
  label,
  value,
  change,
  icon,
  tone,
  detail,
}: {
  label: string
  value: string
  change: string
  icon: string
  tone: string
  detail: string
}) {
  return (
    <article className="metric-card">
      <div className="metric-top">
        <span>{label}</span>
        <span className={`metric-icon ${tone}`}>
          <Icon name={icon} />
        </span>
      </div>
      <strong className="metric-value">{value}</strong>
      <div className="metric-foot">
        <span className="trend-up">
          <Icon name="trend" size={14} />
          {change}
        </span>
        <span>{detail}</span>
      </div>
    </article>
  )
}

function Chart({ title, subtitle }: { title: string; subtitle: string }) {
  const [period, setPeriod] = useState('This term')
  return (
    <section className="panel chart-panel">
      <div className="panel-head">
        <div>
          <h2>{title}</h2>
          <p>{subtitle}</p>
        </div>
        <select className="small-select" value={period} onChange={(e) => setPeriod(e.target.value)}>
          <option>This term</option>
          <option>Last term</option>
          <option>This year</option>
        </select>
      </div>
      <div className="chart-legend">
        <span>
          <i className="legend-blue" />
          Present
        </span>
        <span>
          <i className="legend-mint" />
          Target
        </span>
      </div>
      <div className="chart-wrap">
        <div className="chart-y">
          <span>100%</span>
          <span>75%</span>
          <span>50%</span>
          <span>25%</span>
          <span>0%</span>
        </div>
        <svg
          viewBox="0 0 650 210"
          preserveAspectRatio="none"
          role="img"
          aria-label="Illustrative attendance trend chart"
        >
          <defs>
            <linearGradient id="chart-fill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="#4b71e8" stopOpacity=".19" />
              <stop offset="100%" stopColor="#4b71e8" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[15, 58, 101, 144, 187].map((y) => (
            <line key={y} x1="0" y1={y} x2="650" y2={y} stroke="#e9edf3" strokeDasharray="4 5" />
          ))}
          <path
            d="M0 78 C35 74 55 86 90 72 S145 58 180 68 S235 92 270 70 S330 45 360 58 S420 62 450 43 S510 51 540 36 S610 39 650 25 L650 187 L0 187Z"
            fill="url(#chart-fill)"
          />
          <path
            d="M0 78 C35 74 55 86 90 72 S145 58 180 68 S235 92 270 70 S330 45 360 58 S420 62 450 43 S510 51 540 36 S610 39 650 25"
            fill="none"
            stroke="#4b71e8"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M0 60 L650 60"
            fill="none"
            stroke="#35b79b"
            strokeWidth="2"
            strokeDasharray="5 6"
          />
          <circle cx="540" cy="36" r="5" fill="#fff" stroke="#4b71e8" strokeWidth="3" />
        </svg>
      </div>
      <div className="chart-x">
        <span>Week 1</span>
        <span>Week 2</span>
        <span>Week 3</span>
        <span>Week 4</span>
        <span>Week 5</span>
        <span>Week 6</span>
      </div>
    </section>
  )
}

function OverviewDashboard({
  role,
  onCreate,
  onNavigate,
}: {
  role: RoleId
  onCreate: () => void
  onNavigate: (view: string) => void
}) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('All classes')
  const filtered = useMemo(
    () =>
      students.filter(
        (s) =>
          (s.name.toLowerCase().includes(query.toLowerCase()) ||
            s.id.toLowerCase().includes(query.toLowerCase())) &&
          (filter === 'All classes' || s.className === filter),
      ),
    [query, filter],
  )
  const metrics: Record<
    RoleId,
    { label: string; value: string; change: string; icon: string; tone: string; detail: string }[]
  > = {
    platform: [
      {
        label: 'Active schools',
        value: '248',
        change: '+12.8%',
        icon: 'users',
        tone: 'blue',
        detail: 'vs last month',
      },
      {
        label: 'Learners on Rendo',
        value: '186,420',
        change: '+8.2%',
        icon: 'book',
        tone: 'mint',
        detail: 'across all schools',
      },
      {
        label: 'Monthly recurring revenue',
        value: 'UGX 42.8M',
        change: '+6.4%',
        icon: 'wallet',
        tone: 'peach',
        detail: 'vs last month',
      },
      {
        label: 'Platform availability',
        value: '99.98%',
        change: '+0.02%',
        icon: 'activity',
        tone: 'lilac',
        detail: 'last 30 days',
      },
    ],
    owner: [
      {
        label: 'Total students',
        value: '1,284',
        change: '+4.8%',
        icon: 'users',
        tone: 'blue',
        detail: 'this term',
      },
      {
        label: 'Staff members',
        value: '86',
        change: '+2.4%',
        icon: 'briefcase',
        tone: 'mint',
        detail: 'vs last term',
      },
      {
        label: 'Fees collected',
        value: 'UGX 286.4M',
        change: '+12.6%',
        icon: 'wallet',
        tone: 'peach',
        detail: 'this term',
      },
      {
        label: 'Attendance today',
        value: '94.2%',
        change: '+1.8%',
        icon: 'calendar',
        tone: 'lilac',
        detail: 'vs last week',
      },
    ],
    headteacher: [
      {
        label: 'Learners present',
        value: '1,209',
        change: '+2.1%',
        icon: 'users',
        tone: 'blue',
        detail: 'of 1,284 students',
      },
      {
        label: 'Attendance rate',
        value: '94.2%',
        change: '+1.8%',
        icon: 'calendar',
        tone: 'mint',
        detail: 'vs last week',
      },
      {
        label: 'Classes running',
        value: '32 / 34',
        change: '94%',
        icon: 'book',
        tone: 'peach',
        detail: 'timetable coverage',
      },
      {
        label: 'Pending approvals',
        value: '08',
        change: '3 urgent',
        icon: 'check',
        tone: 'lilac',
        detail: 'need your review',
      },
    ],
    teacher: [
      {
        label: 'My lessons today',
        value: '05',
        change: '2 completed',
        icon: 'book',
        tone: 'blue',
        detail: '3 remaining',
      },
      {
        label: 'My learners',
        value: '148',
        change: '+4',
        icon: 'users',
        tone: 'mint',
        detail: 'across 4 classes',
      },
      {
        label: 'Attendance to submit',
        value: '02',
        change: 'Needs action',
        icon: 'calendar',
        tone: 'peach',
        detail: 'class registers',
      },
      {
        label: 'Marks to complete',
        value: '18',
        change: 'Due Friday',
        icon: 'award',
        tone: 'lilac',
        detail: 'assessment entries',
      },
    ],
    bursar: [
      {
        label: 'Fees collected',
        value: 'UGX 286.4M',
        change: '+12.6%',
        icon: 'wallet',
        tone: 'blue',
        detail: 'this term',
      },
      {
        label: 'Outstanding balance',
        value: 'UGX 74.8M',
        change: '-4.2%',
        icon: 'alert',
        tone: 'peach',
        detail: 'vs last month',
      },
      {
        label: 'Payments today',
        value: 'UGX 8.65M',
        change: '34 receipts',
        icon: 'receipt',
        tone: 'mint',
        detail: 'verified payments',
      },
      {
        label: 'To reconcile',
        value: '06',
        change: '2 unmatched',
        icon: 'refresh',
        tone: 'lilac',
        detail: 'provider transactions',
      },
    ],
    registrar: [
      {
        label: 'Enrolled learners',
        value: '1,284',
        change: '+4.8%',
        icon: 'users',
        tone: 'blue',
        detail: 'this academic year',
      },
      {
        label: 'New applications',
        value: '46',
        change: '+12 this week',
        icon: 'inbox',
        tone: 'mint',
        detail: 'admissions pipeline',
      },
      {
        label: 'Awaiting documents',
        value: '12',
        change: '5 urgent',
        icon: 'file',
        tone: 'peach',
        detail: 'need follow-up',
      },
      {
        label: 'Class allocations',
        value: '94%',
        change: '1,203 placed',
        icon: 'school',
        tone: 'lilac',
        detail: 'of enrolled learners',
      },
    ],
    parent: [
      {
        label: 'Children enrolled',
        value: '02',
        change: 'Both active',
        icon: 'users',
        tone: 'blue',
        detail: 'at Greenhill College',
      },
      {
        label: 'Attendance this term',
        value: '96.4%',
        change: '+1.2%',
        icon: 'calendar',
        tone: 'mint',
        detail: 'combined average',
      },
      {
        label: 'Fee balance',
        value: 'UGX 420,000',
        change: 'Due 15 Jan',
        icon: 'wallet',
        tone: 'peach',
        detail: 'for both children',
      },
      {
        label: 'Latest results',
        value: 'Good progress',
        change: '+6.5%',
        icon: 'award',
        tone: 'lilac',
        detail: 'average improvement',
      },
    ],
    student: [
      {
        label: 'Attendance',
        value: '97.1%',
        change: '+1.4%',
        icon: 'calendar',
        tone: 'blue',
        detail: 'this term',
      },
      {
        label: 'Assignments due',
        value: '03',
        change: '1 due today',
        icon: 'clipboard',
        tone: 'peach',
        detail: 'across your subjects',
      },
      {
        label: 'Latest average',
        value: '82.4%',
        change: '+4.2%',
        icon: 'award',
        tone: 'mint',
        detail: 'Term II',
      },
      {
        label: 'Next lesson',
        value: '10:20 AM',
        change: 'Mathematics',
        icon: 'clock',
        tone: 'lilac',
        detail: 'Room B12',
      },
    ],
  }
  const titles: Record<RoleId, string> = {
    platform: 'Platform overview',
    owner: 'Good morning, Jane',
    headteacher: 'Good morning, David',
    teacher: 'Good morning, Agnes',
    bursar: 'Good morning, Peter',
    registrar: 'Good morning, Sarah',
    parent: 'Welcome back, Grace',
    student: 'Hello, Tendo',
  }
  const descriptions: Record<RoleId, string> = {
    platform: 'Here is what is happening across the Rendo network today.',
    owner: 'Here is what is happening at your school today.',
    headteacher: 'A quick view of today’s school operations and priorities.',
    teacher: 'Here is your teaching day at a glance.',
    bursar: 'A clear picture of collections, balances and reconciliation.',
    registrar: 'Track admissions and keep student records up to date.',
    parent: 'Here is an update on your children’s school life.',
    student: 'Your learning, activities and next steps in one place.',
  }
  const action =
    role === 'teacher'
      ? 'Take attendance'
      : role === 'bursar'
        ? 'Record payment'
        : role === 'registrar'
          ? 'Register student'
          : role === 'platform'
            ? 'Add a school'
            : 'Add student'
  return (
    <>
      <div className="welcome-row">
        <div>
          <div className="eyebrow">
            {role === 'platform' ? 'NETWORK CONTROL CENTRE' : 'TUESDAY, 29 DECEMBER 2026'}
          </div>
          <h1>
            {titles[role]}
            <span className="wave">✦</span>
          </h1>
          <p>{descriptions[role]}</p>
        </div>
        <div className="welcome-actions">
          <button className="button button-secondary">
            <Icon name="download" size={16} /> Export overview
          </button>
          <button className="button button-primary" onClick={onCreate}>
            <Icon name="plus" size={16} />
            {action}
          </button>
        </div>
      </div>
      <div className="metric-grid">
        {metrics[role].map((m) => (
          <Metric key={m.label} {...m} />
        ))}
      </div>
      <div className="dashboard-grid">
        <div className="dashboard-main">
          <Chart
            title={
              role === 'platform'
                ? 'School network growth'
                : role === 'teacher'
                  ? 'Class attendance trend'
                  : role === 'bursar'
                    ? 'Fee collection overview'
                    : role === 'parent'
                      ? 'Attendance over time'
                      : role === 'student'
                        ? 'Your academic progress'
                        : 'School attendance overview'
            }
            subtitle={
              role === 'platform'
                ? 'Active schools joining the Rendo network'
                : role === 'bursar'
                  ? 'Verified collections across the current term'
                  : 'Attendance performance over the last six weeks'
            }
          />
          <section className="panel table-panel">
            <div className="panel-head">
              <div>
                <h2>
                  {role === 'platform'
                    ? 'Recently onboarded schools'
                    : role === 'teacher'
                      ? 'My class registers'
                      : role === 'bursar'
                        ? 'Recent transactions'
                        : role === 'registrar'
                          ? 'Recent applications'
                          : role === 'parent'
                            ? 'Children’s recent activity'
                            : role === 'student'
                              ? 'Upcoming assignments'
                              : 'Student attendance'}
                </h2>
                <p>
                  {role === 'platform'
                    ? 'Latest schools on the platform'
                    : role === 'teacher'
                      ? 'Your classes and attendance status'
                      : role === 'bursar'
                        ? 'Latest verified payment activity'
                        : 'A quick look at today’s records'}
                </p>
              </div>
              <button
                className="text-link"
                onClick={() =>
                  onNavigate(
                    role === 'bursar'
                      ? 'Fee collection'
                      : role === 'teacher'
                        ? 'My classes'
                        : role === 'registrar'
                          ? 'Admissions'
                          : role === 'platform'
                            ? 'Schools'
                            : 'Students',
                  )
                }
              >
                View all <Icon name="arrow" size={14} />
              </button>
            </div>
            <div className="table-tools">
              <label className="table-search">
                <Icon name="search" size={16} />
                <input
                  placeholder="Search records..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
              <select
                className="small-select"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              >
                <option>All classes</option>
                <option>S.4 North</option>
                <option>S.3 East</option>
                <option>S.2 West</option>
                <option>S.5 North</option>
              </select>
            </div>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{role === 'platform' ? 'SCHOOL / ACCOUNT' : 'STUDENT'}</th>
                    <th>CLASS</th>
                    <th>IDENTIFIER</th>
                    <th>STATUS</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((s) => (
                    <tr key={s.id}>
                      <td>
                        <div className="person-cell">
                          <span className={`person-avatar ${s.tone}`}>{s.initials}</span>
                          <strong>{s.name}</strong>
                        </div>
                      </td>
                      <td>{s.className}</td>
                      <td className="muted-cell">{s.id}</td>
                      <td>
                        <span className={`status-pill ${s.status.toLowerCase()}`}>
                          <i />
                          {s.status}
                        </span>
                      </td>
                      <td>
                        <button className="row-more" aria-label={`More options for ${s.name}`}>
                          <Icon name="more" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {filtered.length === 0 && (
                <div className="empty-state">No matching records found.</div>
              )}
            </div>
          </section>
        </div>
        <aside className="dashboard-rail">
          <section className="panel priorities-panel">
            <div className="panel-head">
              <div>
                <h2>
                  {role === 'parent'
                    ? 'Family updates'
                    : role === 'student'
                      ? 'Your next steps'
                      : 'Needs your attention'}
                </h2>
                <p>Important items for today</p>
              </div>
              <span className="count-badge">03</span>
            </div>
            {(role === 'teacher'
              ? [
                  [
                    'peach',
                    'calendar',
                    'S.3 East attendance',
                    'Submit today’s class register.',
                    'Due 10:30 AM',
                  ],
                  [
                    'lilac',
                    'award',
                    'Mathematics marks',
                    '18 learners awaiting marks.',
                    'Due Friday',
                  ],
                  [
                    'mint',
                    'clipboard',
                    'Physics assignment',
                    'Review 6 submissions.',
                    '6 to review',
                  ],
                ]
              : role === 'bursar'
                ? [
                    [
                      'peach',
                      'refresh',
                      'Unmatched payment',
                      'Provider reference needs review.',
                      '2 transactions',
                    ],
                    [
                      'lilac',
                      'wallet',
                      'Fee instalments',
                      'Follow up on scheduled payments.',
                      '8 due today',
                    ],
                    [
                      'mint',
                      'file',
                      'Monthly statement',
                      'Review before sharing with owner.',
                      'Draft ready',
                    ],
                  ]
                : role === 'registrar'
                  ? [
                      [
                        'peach',
                        'file',
                        'Missing documents',
                        '12 applications need documents.',
                        '5 urgent',
                      ],
                      [
                        'lilac',
                        'inbox',
                        'Admission review',
                        'New applications to assess.',
                        '8 pending',
                      ],
                      [
                        'mint',
                        'users',
                        'Class placement',
                        '41 learners remain unallocated.',
                        'This week',
                      ],
                    ]
                  : role === 'parent'
                    ? [
                        [
                          'peach',
                          'wallet',
                          'Fee payment due',
                          'Next instalment is due soon.',
                          '15 January',
                        ],
                        [
                          'mint',
                          'award',
                          'New report card',
                          'Tendo’s Term II report is ready.',
                          'View report',
                        ],
                        [
                          'lilac',
                          'calendar',
                          'School event',
                          'Parent meeting this Friday.',
                          '8:30 AM',
                        ],
                      ]
                    : role === 'student'
                      ? [
                          [
                            'peach',
                            'clipboard',
                            'Biology assignment',
                            'Submit your ecology worksheet.',
                            'Today, 4:00 PM',
                          ],
                          [
                            'lilac',
                            'book',
                            'Read chapter 6',
                            'Prepare for the next lesson.',
                            'Tomorrow',
                          ],
                          [
                            'mint',
                            'award',
                            'Term results',
                            'Your latest results are available.',
                            'View results',
                          ],
                        ]
                      : role === 'platform'
                        ? [
                            [
                              'peach',
                              'shield',
                              'Support access request',
                              'A school approval is required.',
                              '1 pending',
                            ],
                            [
                              'lilac',
                              'wallet',
                              'Subscription renewals',
                              'Schools approaching renewal.',
                              '12 this week',
                            ],
                            [
                              'mint',
                              'activity',
                              'Service health',
                              'All monitored services are healthy.',
                              '99.98% uptime',
                            ],
                          ]
                        : [
                            [
                              'peach',
                              'check',
                              'Approvals awaiting review',
                              'Review staff and academic submissions.',
                              '3 pending',
                            ],
                            [
                              'lilac',
                              'calendar',
                              'Attendance follow-up',
                              '75 learners are not yet accounted for.',
                              'Across 4 classes',
                            ],
                            [
                              'mint',
                              'chart',
                              'Term performance report',
                              'Review the academic summary.',
                              'Ready to view',
                            ],
                          ]
            ).map(([tone = '', icon = '', title = '', desc = '', meta = '']) => (
              <div className="priority-item" key={title}>
                <span className={`priority-icon ${tone}`}>
                  <Icon name={icon} />
                </span>
                <div>
                  <strong>{title}</strong>
                  <p>{desc}</p>
                  <small>{meta}</small>
                </div>
                <button aria-label={`Open ${title}`}>
                  <Icon name="arrow" size={15} />
                </button>
              </div>
            ))}
          </section>
          <section className="panel schedule-panel">
            <div className="panel-head">
              <div>
                <h2>
                  {role === 'teacher'
                    ? 'Today’s timetable'
                    : role === 'student'
                      ? 'Today’s timetable'
                      : 'Today at a glance'}
                </h2>
                <p>Tuesday · 29 December</p>
              </div>
              <button className="row-more">
                <Icon name="more" />
              </button>
            </div>
            {(role === 'teacher' || role === 'student'
              ? [
                  ['08:00', 'Mathematics', 'S.4 North · Room B12', 'done'],
                  ['10:20', 'Physics', 'S.3 East · Lab 2', 'now'],
                  ['12:00', 'Lunch break', 'Main courtyard', 'later'],
                  ['14:00', 'Chemistry', 'S.5 North · Lab 1', 'later'],
                ]
              : [
                  ['08:00', 'Morning assembly', 'Main quadrangle', 'done'],
                  ['09:00', 'Lessons begin', 'All class blocks', 'now'],
                  ['12:40', 'Lunch break', 'Dining hall', 'later'],
                  ['15:30', 'Staff briefing', 'Conference room', 'later'],
                ]
            ).map(([time, title, place, status]) => (
              <div className="schedule-item" key={time}>
                <span className={`timeline-dot ${status}`} />
                <time>{time}</time>
                <div>
                  <strong>{title}</strong>
                  <small>{place}</small>
                </div>
              </div>
            ))}
          </section>
          <div className="tip-card">
            <div className="tip-spark">✦</div>
            <div>
              <strong>A little tip</strong>
              <p>Use quick actions to get to frequent tasks without navigating through menus.</p>
            </div>
          </div>
        </aside>
      </div>
    </>
  )
}

export function Overview() {
  const { role, view, openCreate, setView } = useWorkspace()
  const isDashboard = roleConfigs[role].nav[0].label === view
  return (
    <div className="workspace-content">
      {isDashboard ? (
        <OverviewDashboard role={role} onCreate={openCreate} onNavigate={setView} />
      ) : (
        role === 'teacher' && ['My classes', 'Assignments', 'Timetable', 'Resources'].includes(view) ? (
          <TeacherWorkspace key={view} view={view} />
        ) : view === 'Student ID cards' ? (
          <StudentIdCardsWorkspace />
        ) : view === 'Behaviour' || view === 'School calendar' || view === 'Individual needs' || view === 'Facilities' ? (
          <AdditionalModulesWorkspace key={view} module={view} />
        ) : (
          <ModuleWorkspace key={view} role={role} view={view} />
        )
      )}
      <div className="demo-banner">
        <span className="demo-indicator" /> DEMO ENVIRONMENT{' '}
        <span>All displayed school information is fictional sample data.</span>
      </div>
    </div>
  )
}
