import { createFileRoute } from '@tanstack/react-router'
import { loadAuthContext } from '../../server/auth/auth-context.server'
import { isDemoAccessEnabled } from '../../server/demo-access.server'

export const Route = createFileRoute('/api/demo')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!isDemoAccessEnabled()) {
          return new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } })
        }
        try {
          const loaded = await loadAuthContext(request)
          const headers = new Headers({ 'Cache-Control': 'no-store', Vary: 'Cookie' })
          if (loaded.cookieHeader) headers.set('Set-Cookie', loaded.cookieHeader)
          if (!loaded.context) {
            return Response.json({ error: 'Authentication is required.' }, { status: 401, headers })
          }
          const { listDemoSchools } = await import('../../server/demo-data.server')
          const schools = await listDemoSchools(loaded.context)
          return Response.json({ schools }, { headers })
        } catch (error) {
          console.error('[rendo] authenticated demo school list failed', error)
          return Response.json(
            { error: 'Your schools could not be loaded. Please retry.' },
            { status: 503, headers: { 'Cache-Control': 'no-store' } },
          )
        }
      },
    },
  },
})
