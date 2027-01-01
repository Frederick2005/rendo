import { createFileRoute } from '@tanstack/react-router'

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export const Route = createFileRoute('/api/demo-students')({
  server: {
    handlers: {
      GET: async ({ request }) => {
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
            { error: 'Invalid demo student query.' },
            { status: 400, headers: { 'Cache-Control': 'no-store' } },
          )
        }

        try {
          const { listDemoStudents } = await import('../../server/demo-data.server')
          const students = await listDemoStudents({
            schoolId,
            search,
            limit: limitValue,
            offset: offsetValue,
          })
          return Response.json(
            { students },
            { headers: { 'Cache-Control': 'no-store', Vary: 'Accept' } },
          )
        } catch {
          return Response.json(
            { error: 'Demo learners could not be loaded. Please retry.' },
            { status: 503, headers: { 'Cache-Control': 'no-store' } },
          )
        }
      },
    },
  },
})
