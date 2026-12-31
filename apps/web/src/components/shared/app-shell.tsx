import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'

export type RoleId =
  'platform' | 'owner' | 'headteacher' | 'teacher' | 'bursar' | 'registrar' | 'parent' | 'student'
type NavItem = { label: string; icon: string }
type RoleConfig = {
  title: string
  subtitle: string
  initials: string
  name: string
  school: string
  nav: [NavItem, ...NavItem[]]
}

export const roleConfigs: Record<RoleId, RoleConfig> = {
  platform: {
    title: 'Platform admin',
    subtitle: 'Mathyra operations',
    initials: 'MA',
    name: 'Mathyra Admin',
    school: 'Rendo Platform',
    nav: [
      { label: 'Overview', icon: 'grid' },
      { label: 'Schools', icon: 'school' },
      { label: 'Subscriptions', icon: 'wallet' },
      { label: 'Platform users', icon: 'users' },
      { label: 'Support access', icon: 'shield' },
      { label: 'System health', icon: 'activity' },
      { label: 'Audit log', icon: 'list' },
      { label: 'Platform settings', icon: 'settings' },
    ],
  },
  owner: {
    title: 'School owner',
    subtitle: 'Leadership workspace',
    initials: 'JM',
    name: 'Jane Mukasa',
    school: 'Greenhill College',
    nav: [
      { label: 'Overview', icon: 'grid' },
      { label: 'School profile', icon: 'school' },
      { label: 'Approvals', icon: 'check' },
      { label: 'Admissions', icon: 'inbox' },
      { label: 'Students', icon: 'users' },
      { label: 'Student ID cards', icon: 'file' },
      { label: 'Staff & payroll', icon: 'briefcase' },
      { label: 'Academics', icon: 'book' },
      { label: 'Learning', icon: 'clipboard' },
      { label: 'Timetable', icon: 'clock' },
      { label: 'Attendance', icon: 'calendar' },
      { label: 'Examinations', icon: 'award' },
      { label: 'Finance', icon: 'wallet' },
      { label: 'Communication', icon: 'megaphone' },
      { label: 'Library', icon: 'book' },
      { label: 'Assignments', icon: 'clipboard' },
      { label: 'Activities', icon: 'award' },
      { label: 'Parents & guardians', icon: 'users' },
      { label: 'Classrooms', icon: 'school' },
      { label: 'Transport', icon: 'school' },
      { label: 'Boarding', icon: 'school' },
      { label: 'Behaviour', icon: 'shield' },
      { label: 'Individual needs', icon: 'users' },
      { label: 'School calendar', icon: 'calendar' },
      { label: 'Facilities', icon: 'settings' },
      { label: 'Inventory', icon: 'list' },
      { label: 'Reports', icon: 'chart' },
      { label: 'Settings', icon: 'settings' },
    ],
  },
  headteacher: {
    title: 'Headteacher',
    subtitle: 'School leadership',
    initials: 'DK',
    name: 'David Kato',
    school: 'Greenhill College',
    nav: [
      { label: 'Overview', icon: 'grid' },
      { label: 'Attendance', icon: 'calendar' },
      { label: 'Academics', icon: 'book' },
      { label: 'Timetable', icon: 'clock' },
      { label: 'Examinations', icon: 'award' },
      { label: 'Admissions', icon: 'inbox' },
      { label: 'Staff', icon: 'users' },
      { label: 'Approvals', icon: 'check' },
      { label: 'Communication', icon: 'megaphone' },
      { label: 'Reports', icon: 'chart' },
    ],
  },
  teacher: {
    title: 'Teacher',
    subtitle: 'Teaching workspace',
    initials: 'AN',
    name: 'Agnes Nanyonga',
    school: 'Greenhill College',
    nav: [
      { label: 'My day', icon: 'grid' },
      { label: 'My classes', icon: 'school' },
      { label: 'Attendance', icon: 'calendar' },
      { label: 'Marks entry', icon: 'edit' },
      { label: 'Assignments', icon: 'clipboard' },
      { label: 'Timetable', icon: 'clock' },
      { label: 'Resources', icon: 'book' },
      { label: 'Communication', icon: 'megaphone' },
    ],
  },
  bursar: {
    title: 'Bursar',
    subtitle: 'Finance workspace',
    initials: 'PN',
    name: 'Peter Nsubuga',
    school: 'Greenhill College',
    nav: [
      { label: 'Overview', icon: 'grid' },
      { label: 'Fee collection', icon: 'wallet' },
      { label: 'Student balances', icon: 'users' },
      { label: 'Invoices', icon: 'file' },
      { label: 'Expenses', icon: 'receipt' },
      { label: 'Reconciliation', icon: 'refresh' },
      { label: 'Financial reports', icon: 'chart' },
    ],
  },
  registrar: {
    title: 'Registrar',
    subtitle: 'Admissions & records',
    initials: 'SN',
    name: 'Sarah Namuli',
    school: 'Greenhill College',
    nav: [
      { label: 'Overview', icon: 'grid' },
      { label: 'Admissions', icon: 'inbox' },
      { label: 'Students', icon: 'users' },
      { label: 'Student ID cards', icon: 'file' },
      { label: 'Class allocation', icon: 'school' },
      { label: 'Documents', icon: 'file' },
      { label: 'Imports', icon: 'upload' },
      { label: 'Records', icon: 'list' },
      { label: 'Communication', icon: 'megaphone' },
    ],
  },
  parent: {
    title: 'Parent portal',
    subtitle: 'Family workspace',
    initials: 'GM',
    name: 'Grace Mutesi',
    school: 'Greenhill College',
    nav: [
      { label: 'Overview', icon: 'grid' },
      { label: 'My children', icon: 'users' },
      { label: 'Attendance', icon: 'calendar' },
      { label: 'Results', icon: 'award' },
      { label: 'Fees & payments', icon: 'wallet' },
      { label: 'Announcements', icon: 'megaphone' },
      { label: 'Documents', icon: 'file' },
    ],
  },
  student: {
    title: 'Student portal',
    subtitle: 'Learning workspace',
    initials: 'TM',
    name: 'Tendo Mutesi',
    school: 'Greenhill College',
    nav: [
      { label: 'My overview', icon: 'grid' },
      { label: 'My timetable', icon: 'clock' },
      { label: 'Assignments', icon: 'clipboard' },
      { label: 'My results', icon: 'award' },
      { label: 'Attendance', icon: 'calendar' },
      { label: 'Learning resources', icon: 'book' },
      { label: 'Announcements', icon: 'megaphone' },
    ],
  },
}
type WorkspaceContextValue = {
  role: RoleId
  setRole: (role: RoleId) => void
  view: string
  setView: (view: string) => void
  openCreate: () => void
}
const WorkspaceContext = createContext<WorkspaceContextValue | null>(null)
export function useWorkspace() {
  const value = useContext(WorkspaceContext)
  if (!value) throw new Error('useWorkspace must be used inside AppShell')
  return value
}

function Glyph({ name, size = 18 }: { name: string; size?: number }) {
  const paths: Record<string, ReactNode> = {
    grid: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
      </>
    ),
    school: (
      <>
        <path d="m3 10 9-6 9 6" />
        <path d="M5 9v11h14V9M9 20v-6h6v6" />
      </>
    ),
    wallet: (
      <>
        <rect x="3" y="5" width="18" height="15" rx="2" />
        <path d="M3 8h18M16 14h.01" />
      </>
    ),
    users: (
      <>
        <path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
        <circle cx="10" cy="7" r="4" />
        <path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
      </>
    ),
    shield: (
      <>
        <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" />
        <path d="m9 12 2 2 4-4" />
      </>
    ),
    activity: <path d="M3 12h4l3-8 4 16 3-8h4" />,
    list: (
      <>
        <path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" />
      </>
    ),
    settings: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.6a8 8 0 0 1-1.7 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.7-1l-1.7.6-1.4-2.4L5.3 15a8 8 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.6a8 8 0 0 1 1.7-1L9 7.3h2.8l.3 1.8a8 8 0 0 1 1.7 1l1.7-.6 1.4 2.4-1.4 1.1a8 8 0 0 1-.1 2Z" />
      </>
    ),
    briefcase: (
      <>
        <rect x="3" y="7" width="18" height="14" rx="2" />
        <path d="M8 7V4h8v3M3 12h18M10 12v2h4v-2" />
      </>
    ),
    book: (
      <>
        <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 1 4 17.5z" />
        <path d="M4 17.5A2.5 2.5 0 0 1 6.5 15H20" />
      </>
    ),
    calendar: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M16 3v4M8 3v4M3 10h18" />
      </>
    ),
    award: (
      <>
        <circle cx="12" cy="8" r="6" />
        <path d="m8.2 13-1 8 4.8-2.5 4.8 2.5-1-8" />
      </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
    chart: (
      <>
        <path d="M4 19V5M4 19h17" />
        <path d="m7 15 4-4 3 2 5-6" />
      </>
    ),
    megaphone: (
      <>
        <path d="m3 11 18-7v14L3 13z" />
        <path d="m7 14 2 6h4l-2-6" />
      </>
    ),
    edit: (
      <>
        <path d="m12 20 9-9-4-4-9 9-1 5zM14 6l4 4" />
      </>
    ),
    clipboard: (
      <>
        <rect x="5" y="4" width="14" height="17" rx="2" />
        <path d="M9 4V2h6v2M9 11h6M9 15h6" />
      </>
    ),
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </>
    ),
    file: (
      <>
        <path d="M6 3h8l5 5v13H6z" />
        <path d="M14 3v5h5M9 13h7M9 17h7" />
      </>
    ),
    receipt: (
      <>
        <path d="M5 3h14v18l-3-2-4 2-4-2-3 2z" />
        <path d="M8 8h8M8 12h8" />
      </>
    ),
    refresh: (
      <>
        <path d="M20 7v5h-5M4 17v-5h5" />
        <path d="M5.5 9A7 7 0 0 1 18 6l2 6M4 12l2 6a7 7 0 0 0 12.5-3" />
      </>
    ),
    inbox: (
      <>
        <path d="M4 4h16l2 12h-6l-2 2h-4l-2-2H2z" />
        <path d="M2 16h6l2 2h4l2-2h6" />
      </>
    ),
    upload: (
      <>
        <path d="M12 16V4m-4 4 4-4 4 4" />
        <path d="M4 16v4h16v-4" />
      </>
    ),
    chevron: <path d="m7 10 5 5 5-5" />,
    menu: <path d="M4 6h16M4 12h16M4 18h16" />,
    close: <path d="m6 6 12 12M18 6 6 18" />,
    arrow: <path d="M5 12h14m-6-6 6 6-6 6" />,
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
      {paths[name] ?? paths.grid}
    </svg>
  )
}
export function AppShell({ children }: Readonly<{ children: ReactNode }>) {
  const [role, setRoleState] = useState<RoleId>('owner')
  const [view, setView] = useState('Overview')
  const [mobileOpen, setMobileOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)
  const config = roleConfigs[role]
  const context = useMemo(
    () => ({
      role,
      setRole: (next: RoleId) => {
        setRoleState(next)
        setView(roleConfigs[next].nav[0].label)
      },
      view,
      setView,
      openCreate: () => setCreateOpen(true),
    }),
    [role, view],
  )
  const activeLabel = config.nav.some((item) => item.label === view) ? view : config.nav[0].label
  return (
    <WorkspaceContext.Provider value={context}>
      <div className="rendo-app">
        <aside className={`rendo-sidebar ${mobileOpen ? 'is-open' : ''}`}>
          <div className="brand-lockup">
            <div className="brand-mark">r</div>
            <div>
              <div className="brand-name">
                rendo<span>.</span>
              </div>
              <div className="brand-caption">SCHOOL MANAGEMENT</div>
            </div>
            <button
              className="mobile-close"
              onClick={() => setMobileOpen(false)}
              aria-label="Close menu"
            >
              <Glyph name="close" />
            </button>
          </div>
          <div className="workspace-switch">
            <span className="switch-label">WORKSPACE</span>
            <div className="school-switch">
              <div className="school-monogram">{role === 'platform' ? 'M' : 'G'}</div>
              <div className="school-switch-copy">
                <strong>{config.school}</strong>
                <small>{config.subtitle}</small>
              </div>
              <Glyph name="chevron" size={15} />
            </div>
          </div>
          <div className="nav-label">MENU</div>
          <nav className="side-nav" aria-label="Workspace navigation">
            {config.nav.map((item) => (
              <button
                key={item.label}
                className={`nav-item ${activeLabel === item.label ? 'active' : ''}`}
                onClick={() => {
                  setView(item.label)
                  setMobileOpen(false)
                }}
              >
                <Glyph name={item.icon} />
                <span>{item.label}</span>
                {item.label === 'Approvals' && <em>3</em>}
              </button>
            ))}
          </nav>
          <div className="sidebar-bottom">
            <div className="help-card">
              <div className="help-icon">✦</div>
              <strong>Need a hand?</strong>
              <p>Explore the Rendo help centre for quick answers.</p>
              <button onClick={() => setView('Help centre')}>
                Visit help centre <Glyph name="arrow" size={14} />
              </button>
            </div>
            <div className="sidebar-footer">
              <span className="status-dot" />
              <span>All systems operational</span>
              <span className="footer-version">v0.1 demo</span>
            </div>
          </div>
        </aside>
        {mobileOpen && (
          <button
            className="mobile-scrim"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
          />
        )}
        <div className="rendo-main">
          <header className="topbar">
            <button
              className="mobile-menu"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
            >
              <Glyph name="menu" />
            </button>
            <div className="breadcrumb">
              <span>Workspace</span>
              <b>/</b>
              <strong>{activeLabel}</strong>
            </div>
            <div className="topbar-actions">
              <a className="auth-link" href="/sign-in">
                Sign in
              </a>
              <a className="auth-link auth-link-muted" href="/account/security">
                Security
              </a>
              <label
                className="role-preview"
                title="UI preview only. This does not authenticate a user or change school permissions."
              >
                <span>Preview as</span>
                <select
                  value={role}
                  onChange={(e) => {
                    const next = e.target.value as RoleId
                    setRoleState(next)
                    setView(roleConfigs[next].nav[0].label)
                  }}
                  aria-label="Preview workspace role only; not an access grant"
                >
                  {Object.entries(roleConfigs).map(([id, item]) => (
                    <option key={id} value={id}>
                      {item.title}
                    </option>
                  ))}
                </select>
                <Glyph name="chevron" size={13} />
              </label>
              <button
                className="icon-button notification-button"
                aria-label="Notifications"
                onClick={() => setNotificationsOpen((v) => !v)}
              >
                <Glyph name="bell" />
                <i />
              </button>
              <div className="topbar-divider" />
              <button className="profile-button" onClick={() => setNotificationsOpen((v) => !v)}>
                <div className="avatar">{config.initials}</div>
                <span>
                  <strong>{config.name}</strong>
                  <small>{config.title}</small>
                </span>
                <Glyph name="chevron" size={14} />
              </button>
            </div>
          </header>
          {notificationsOpen && (
            <div className="notification-popover">
              <div className="popover-heading">
                <strong>Notifications</strong>
                <span>Today</span>
              </div>
              <p>
                <b>New term report</b>
                <small>Term II performance summary is ready to review.</small>
              </p>
              <p>
                <b>Action required</b>
                <small>Three items are waiting for your attention.</small>
              </p>
              <button onClick={() => setNotificationsOpen(false)}>Mark all as read</button>
            </div>
          )}
          <main className="page-content">{children}</main>
          <footer className="page-footer">
            <span>© 2026 Rendo by Mathyra Technologies Ltd.</span>
            <span>Help & support&nbsp; · &nbsp;Privacy&nbsp; · &nbsp;Terms</span>
          </footer>
        </div>
        {createOpen && (
          <div
            className="modal-backdrop"
            role="presentation"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setCreateOpen(false)
            }}
          >
            <section
              className="quick-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="quick-title"
            >
              <button
                className="modal-close"
                onClick={() => setCreateOpen(false)}
                aria-label="Close"
              >
                <Glyph name="close" />
              </button>
              <div className="eyebrow">QUICK ACTION</div>
              <h2 id="quick-title">What would you like to create?</h2>
              <p>Choose a task for the {config.title.toLowerCase()} workspace.</p>
              <div className="quick-options">
                {(role === 'teacher'
                  ? [
                      ['clipboard', 'Assignments'],
                      ['calendar', 'Attendance'],
                      ['edit', 'Marks entry'],
                    ]
                  : role === 'bursar'
                    ? [
                        ['wallet', 'Fee collection'],
                        ['file', 'Invoices'],
                        ['receipt', 'Expenses'],
                      ]
                    : role === 'registrar'
                      ? [
                          ['users', 'Students'],
                          ['inbox', 'Admissions'],
                          ['upload', 'Imports'],
                        ]
                      : role === 'platform'
                        ? [
                            ['school', 'Schools'],
                            ['users', 'Platform users'],
                            ['shield', 'Support access'],
                          ]
                        : role === 'headteacher'
                          ? [
                              ['calendar', 'Attendance'],
                              ['check', 'Approvals'],
                              ['chart', 'Reports'],
                            ]
                          : role === 'parent'
                            ? [
                                ['users', 'My children'],
                                ['award', 'Results'],
                                ['wallet', 'Fees & payments'],
                              ]
                            : role === 'student'
                              ? [
                                  ['clock', 'My timetable'],
                                  ['clipboard', 'Assignments'],
                                  ['award', 'My results'],
                                ]
                              : [
                                  ['users', 'Students'],
                                  ['calendar', 'Staff'],
                                  ['chart', 'Reports'],
                                ]
                ).map(([icon = 'grid', label = '']) => (
                  <button
                    key={label}
                    onClick={() => {
                      setView(label)
                      setCreateOpen(false)
                    }}
                  >
                    <Glyph name={icon} />
                    <span>{label}</span>
                    <Glyph name="arrow" size={15} />
                  </button>
                ))}
              </div>
            </section>
          </div>
        )}
      </div>
    </WorkspaceContext.Provider>
  )
}
