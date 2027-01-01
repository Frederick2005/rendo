import { createFileRoute } from '@tanstack/react-router'
import { Overview } from '~/components/shared/overview-live'

export const Route = createFileRoute('/')({ component: Overview })
