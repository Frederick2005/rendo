import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/api/commands')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { handleCommandRequest } = await import('../../server/commands/handlers.server')
        return handleCommandRequest(request)
      },
    },
  },
})
