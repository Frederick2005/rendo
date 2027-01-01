import { roleConfigs, useWorkspace } from './app-shell'
import { LiveDemoOverview, LiveStudentDirectory } from './demo-workspace'
import {
  BillingWorkspace,
  DataExportsWorkspace,
  ModulesWorkspace,
  SupportAccessWorkspace,
} from './phase1b-workspaces'

function UnconnectedModule({ view }: { view: string }) {
  return (
    <section className="module-workspace">
      <div className="module-heading">
        <div>
          <div className="module-eyebrow">DATABASE WORKFLOW NOT YET CONNECTED</div>
          <h1>{view}</h1>
          <p>
            This module does not yet have a complete persisted workflow in the current delivery.
          </p>
        </div>
      </div>
      <div className="module-empty">
        <strong>No sample records are being shown.</strong>
        <span>
          Rendo now displays only records returned by the database. This workspace will become
          available when its tables, permissions, server operations and tests are implemented.
        </span>
      </div>
    </section>
  )
}

export function Overview() {
  const { role, view, schoolId } = useWorkspace()
  const isDashboard = roleConfigs[role].nav[0].label === view
  const isStudentDirectory = view === 'Students' || view === 'Class allocation'

  return (
    <div className="workspace-content">
      {isDashboard ? (
        <LiveDemoOverview />
      ) : isStudentDirectory ? (
        <LiveStudentDirectory key={schoolId ?? 'no-school'} />
      ) : view === 'Modules' ? (
        <ModulesWorkspace key={schoolId ?? 'no-school'} />
      ) : view === 'Subscription & billing' ? (
        <BillingWorkspace key={schoolId ?? 'no-school'} />
      ) : view === 'Support access' ? (
        <SupportAccessWorkspace key={schoolId ?? 'no-school'} />
      ) : view === 'Data exports' ? (
        <DataExportsWorkspace key={schoolId ?? 'no-school'} />
      ) : (
        <UnconnectedModule view={view} />
      )}
      <div className="demo-banner">
        <span className="demo-indicator" />
        LIVE SYNTHETIC DATA FROM SUPABASE
        <span>Public demo · Read-only · No real school or learner information</span>
      </div>
    </div>
  )
}
