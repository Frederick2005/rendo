import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Overview } from '~/components/shared/overview'

describe('overview screen', () => {
  it('says plainly that records cannot be saved yet', () => {
    expect(renderToStaticMarkup(<Overview />)).toContain('No school records can be entered')
  })
})
