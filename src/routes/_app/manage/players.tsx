import { createFileRoute, redirect } from '@tanstack/react-router'
import { PlayerList } from '#/features/players/components/PlayerList'
import { playersQueryOptions } from '#/features/players/query-options'

export const Route = createFileRoute('/_app/manage/players')({
  beforeLoad: ({ context }) => {
    if (context.user.role !== 'manager') {
      throw redirect({ to: '/' })
    }
  },
  loader: ({ context }) =>
    context.queryClient.ensureQueryData(playersQueryOptions()),
  component: () => (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">اللاعبون المسجلون والمتصلون</h1>
      <PlayerList />
    </div>
  ),
})
