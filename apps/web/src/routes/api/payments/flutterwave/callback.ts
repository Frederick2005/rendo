import { createFileRoute } from '@tanstack/react-router'
import { handleFlutterwaveCallback } from '../../../../server/payments/flutterwave.server'

export const Route = createFileRoute('/api/payments/flutterwave/callback')({
  server: {
    handlers: {
      GET: ({ request }) => handleFlutterwaveCallback(request),
    },
  },
})
