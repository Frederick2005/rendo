import { createFileRoute } from '@tanstack/react-router'
import { loadAuthContext } from '../../server/auth/auth-context.server'
import { isDemoAccessEnabled } from '../../server/demo-access.server'

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export const Route = createFileRoute('/api/demo-subscription')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!isDemoAccessEnabled()) {
          return new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } })
        }
        const schoolId = new URL(request.url).searchParams.get('schoolId') ?? ''
        if (!uuidPattern.test(schoolId)) {
          return Response.json({ error: 'Invalid school identifier.' }, { status: 400 })
        }
        try {
          const loaded = await loadAuthContext(request)
          const headers = new Headers({ 'Cache-Control': 'no-store', Vary: 'Cookie' })
          if (loaded.cookieHeader) headers.set('Set-Cookie', loaded.cookieHeader)
          if (!loaded.context) {
            return Response.json({ error: 'Authentication is required.' }, { status: 401, headers })
          }
          const { getDemoSubscription } = await import('../../server/demo-data.server')
          const subscription = await getDemoSubscription(loaded.context, schoolId)
          return Response.json({ subscription }, { headers })
        } catch (error) {
          console.error('[rendo] authenticated demo subscription failed', error)
          return Response.json(
            { error: 'School subscription details could not be loaded.' },
            { status: 503, headers: { 'Cache-Control': 'no-store' } },
          )
        }
      },
    },
  },
})
