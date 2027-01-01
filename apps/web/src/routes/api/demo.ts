import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/api/demo')({
  server: {
    handlers: {
      GET: async () => {
        try {
          const { listDemoSchools } = await import('../../server/demo-data.server')
          const schools = await listDemoSchools()
          return Response.json(
            { schools },
            { headers: { 'Cache-Control': 'no-store', Vary: 'Accept' } },
          )
        } catch {
          return Response.json(
            { error: 'Demo schools could not be loaded. Please retry.' },
            { status: 503, headers: { 'Cache-Control': 'no-store' } },
          )
        }
      },
    },
  },
})
