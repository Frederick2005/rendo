import { createFileRoute } from '@tanstack/react-router'

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export const Route = createFileRoute('/api/demo-subscription')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const schoolId = new URL(request.url).searchParams.get('schoolId') ?? ''
        if (!uuidPattern.test(schoolId)) {
          return Response.json({ error: 'Invalid demo school identifier.' }, { status: 400 })
        }
        try {
          const { getDemoSubscription } = await import('../../server/demo-data.server')
          const subscription = await getDemoSubscription(schoolId)
          return Response.json({ subscription }, { headers: { 'Cache-Control': 'no-store' } })
        } catch {
          return Response.json(
            { error: 'Demo subscription details could not be loaded.' },
            { status: 503, headers: { 'Cache-Control': 'no-store' } },
          )
        }
      },
    },
  },
})
