import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/api/auth')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { getAuthStatus } = await import('../../server/auth/handlers.server')
        return getAuthStatus(request)
      },
      POST: async ({ request }) => {
        const { handleAuthAction } = await import('../../server/auth/handlers.server')
        return handleAuthAction(request)
      },
    },
  },
})
