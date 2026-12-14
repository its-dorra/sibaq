import { createFileRoute, redirect } from '@tanstack/react-router'
import { AuthForm } from '#/features/auth/components/AuthForm'
import { currentUserQueryOptions } from '#/features/auth/query-options'

export const Route = createFileRoute('/register')({
  beforeLoad: async ({ context }) => {
    const user = await context.queryClient.ensureQueryData(
      currentUserQueryOptions(),
    )
    if (user) {
      throw redirect({ to: '/' })
    }
  },
  component: () => <AuthForm mode="register" />,
})
