import { createFileRoute } from '@tanstack/react-router'
import { handleFlutterwaveWebhook } from '../../../../server/payments/flutterwave.server'

export const Route = createFileRoute('/api/payments/flutterwave/webhook')({
  server: {
    handlers: {
      POST: ({ request }) => handleFlutterwaveWebhook(request),
    },
  },
})
