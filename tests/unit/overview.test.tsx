import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { AppShell } from '~/components/shared/app-shell'
import { Overview } from '~/components/shared/overview'

describe('Rendo role workspaces', () => {
  it('renders the school owner workspace with clearly labelled demo data', () => {
    const html = renderToStaticMarkup(
      <AppShell>
        <Overview />
      </AppShell>,
    )
    expect(html).toContain('Good morning, Jane')
    expect(html).toContain('Total students')
    expect(html).toContain('DEMO ENVIRONMENT')
    expect(html).toContain('Preview as')
  })
})
