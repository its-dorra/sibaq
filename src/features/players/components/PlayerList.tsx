import { useState } from 'react'
import { useSuspenseQuery } from '@tanstack/react-query'
import { ErrorAlert } from '#/components/ui/error-alert'
import { PaginationControls } from '#/components/ui/pagination-controls'
import { useKickPlayer } from '../hooks/use-kick-player'
import { playersQueryOptions } from '../query-options'
import { KickPlayerDialog } from './KickPlayerDialog'
import { PlayerCard, type PlayerItem } from './PlayerCard'
import { ResetPlayerPasswordDialog } from './ResetPlayerPasswordDialog'

export function PlayerList() {
  const [page, setPage] = useState(1)
  const { data } = useSuspenseQuery(playersQueryOptions({ page, pageSize: 20 }))
  const [pendingKick, setPendingKick] = useState<PlayerItem | null>(null)
  const [resetTarget, setResetTarget] = useState<PlayerItem | null>(null)

  const kickMutation = useKickPlayer()

  if (data.items.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-700 p-8 text-center text-zinc-500">
        لم يسجل أي لاعب بعد.
      </div>
    )
  }

  return (
    <div className="space-y-2">
      <ErrorAlert error={pendingKick ? null : kickMutation.error} />
      {kickMutation.data?.realtimePending && (
        <p role="status" className="text-sm text-amber-700 dark:text-amber-300">
          تم إيقاف الحساب، وسيُعاد إرسال إشعار إنهاء الاتصال تلقائياً.
        </p>
      )}
      {data.items.map((player) => (
        <PlayerCard
          key={player.id}
          player={player}
          disabled={kickMutation.isPending}
          onResetPassword={setResetTarget}
          onKick={setPendingKick}
        />
      ))}

      <KickPlayerDialog
        player={pendingKick}
        isPending={kickMutation.isPending}
        error={kickMutation.error}
        onClose={() => setPendingKick(null)}
        onConfirm={() => {
          if (!pendingKick) return
          kickMutation.mutate(pendingKick.id, {
            onSuccess: () => setPendingKick(null),
          })
        }}
      />

      <ResetPlayerPasswordDialog
        player={resetTarget}
        onClose={() => setResetTarget(null)}
      />

      <PaginationControls
        page={data.page}
        pageSize={data.pageSize}
        total={data.total}
        onPageChange={setPage}
      />
    </div>
  )
}
