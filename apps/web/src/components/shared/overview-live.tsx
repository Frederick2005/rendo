import { roleConfigs, useWorkspace } from './app-shell'
import { LiveDemoOverview, LiveStudentDirectory } from './demo-workspace'

function UnconnectedModule({ view }: { view: string }) {
  return (
    <section className="module-workspace">
      <div className="module-heading">
        <div>
          <div className="module-eyebrow">DATABASE WORKFLOW NOT YET CONNECTED</div>
          <h1>{view}</h1>
          <p>This module does not yet have a complete persisted workflow in the current delivery.</p>
        </div>
      </div>
      <div className="module-empty">
        <strong>No sample records are being shown.</strong>
        <span>Rendo now displays only records returned by the database. This workspace will become available when its tables, permissions, server operations and tests are implemented.</span>
      </div>
    </section>
  )
}

export function Overview() {
  const { role, view, openCreate } = useWorkspace()
  const isDashboard = roleConfigs[role].nav[0].label === view
  const isStudentDirectory =
    view.toLowerCase().includes('student') || view.toLowerCase().includes('class allocation')

  return (
    <div className="workspace-content">
      {isDashboard ? (
        <LiveDemoOverview />
      ) : isStudentDirectory ? (
        <LiveStudentDirectory />
      ) : (
        <UnconnectedModule view={view} />
      )}
      <div className="demo-banner">
        <span className="demo-indicator" />
        LIVE SYNTHETIC DATA FROM SUPABASE
        <span>Public demo · Read-only · No real school or learner information</span>
      </div>
      {view === 'Overview' && (
        <button className="button button-secondary" onClick={openCreate} hidden>
          Create record
        </button>
      )}
    </div>
  )
}
