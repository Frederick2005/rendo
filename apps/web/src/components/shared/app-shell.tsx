import type { ReactNode } from 'react'
import { plannedAreas } from '~/lib/navigation'

function Navigation() {
  return (
    <ul className="space-y-1">
      <li>
        <a href="/" className="block rounded-md bg-primary px-3 py-2 text-primary-foreground">
          Overview
        </a>
      </li>
      {plannedAreas.map((area) => (
        <li key={area} className="flex items-center justify-between px-3 py-2 text-muted">
          <span>{area}</span>
          <span className="text-xs">Planned</span>
        </li>
      ))}
    </ul>
  )
}

export function AppShell({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div className="min-h-screen md:flex">
      <header className="border-b border-border bg-surface p-4 md:w-64 md:border-r md:border-b-0">
        <p className="text-xl font-semibold">Rendo</p>
        <p className="text-sm text-muted">by Mathyra Technologies</p>
        <details className="mt-3 md:hidden">
          <summary className="cursor-pointer rounded-md border border-border px-3 py-2">
            Menu
          </summary>
          <nav aria-label="Main" className="mt-2">
            <Navigation />
          </nav>
        </details>
        <nav aria-label="Main" className="mt-6 hidden md:block">
          <Navigation />
        </nav>
      </header>
      <main className="flex-1 p-4 md:p-8">{children}</main>
    </div>
  )
}
