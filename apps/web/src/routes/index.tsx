import { createFileRoute } from '@tanstack/react-router'
import { Overview } from '~/components/shared/overview'

export const Route = createFileRoute('/')({ component: Overview })
