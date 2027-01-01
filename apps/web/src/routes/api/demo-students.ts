import { createFileRoute } from '@tanstack/react-router'
import { loadAuthContext } from '../../server/auth/auth-context.server'
import { isDemoAccessEnabled } from '../../server/demo-access.server'

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export const Route = createFileRoute('/api/demo-students')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!isDemoAccessEnabled()) {
          return new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } })
        }
        const url = new URL(request.url)
        const schoolId = url.searchParams.get('schoolId') ?? ''
        const search = (url.searchParams.get('search') ?? '').trim()
        const limitValue = Number(url.searchParams.get('limit') ?? '25')
        const offsetValue = Number(url.searchParams.get('offset') ?? '0')

        if (
          !uuidPattern.test(schoolId) ||
          search.length > 100 ||
          !Number.isInteger(limitValue) ||
          limitValue < 1 ||
          limitValue > 100 ||
          !Number.isInteger(offsetValue) ||
          offsetValue < 0 ||
          offsetValue > 1500
        ) {
          return Response.json(
            { error: 'Invalid learner query.' },
            { status: 400, headers: { 'Cache-Control': 'no-store' } },
          )
        }

        try {
          const loaded = await loadAuthContext(request)
          const headers = new Headers({ 'Cache-Control': 'no-store', Vary: 'Cookie' })
          if (loaded.cookieHeader) headers.set('Set-Cookie', loaded.cookieHeader)
          if (!loaded.context) {
            return Response.json({ error: 'Authentication is required.' }, { status: 401, headers })
          }
          const { listDemoStudents } = await import('../../server/demo-data.server')
          const students = await listDemoStudents(loaded.context, {
            schoolId,
            search,
            limit: limitValue,
            offset: offsetValue,
          })
          return Response.json({ students }, { headers })
        } catch (error) {
          console.error('[rendo] authenticated demo learner list failed', error)
          return Response.json(
            { error: 'Learners could not be loaded. Please retry.' },
            { status: 503, headers: { 'Cache-Control': 'no-store' } },
          )
        }
      },
    },
  },
})
