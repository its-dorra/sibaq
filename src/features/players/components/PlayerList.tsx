import { useState } from 'react'
import { useSuspenseQuery } from '@tanstack/react-query'
import { UserX, Wifi, WifiOff } from 'lucide-react'
import { Button } from '#/components/ui/button'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '#/components/ui/alert-dialog'
import { ErrorAlert } from '#/components/ui/error-alert'
import { PaginationControls } from '#/components/ui/pagination-controls'
import { useKickPlayer } from '../hooks/use-kick-player'
import { playersQueryOptions } from '../query-options'

export function PlayerList() {
  const [page, setPage] = useState(1)
  const { data } = useSuspenseQuery(playersQueryOptions({ page, pageSize: 20 }))
  type PlayerItem = (typeof data.items)[number]
  const [pendingPlayer, setPendingPlayer] = useState<PlayerItem | null>(null)
  const kickMutation = useKickPlayer()
  const actionPending = kickMutation.isPending
  const confirmKick = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault()
    if (!pendingPlayer) return
    kickMutation.mutate(pendingPlayer.id, {
      onSuccess: () => setPendingPlayer(null),
    })
  }

  if (data.items.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-700 p-8 text-center text-zinc-500">
        لم يسجل أي لاعب بعد.
      </div>
    )
  }

  return (
    <div className="space-y-2">
      <ErrorAlert error={pendingPlayer ? null : kickMutation.error} />
      {kickMutation.data?.realtimePending && (
        <p role="status" className="text-sm text-amber-700 dark:text-amber-300">
          تم إيقاف الحساب، وسيُعاد إرسال إشعار إنهاء الاتصال تلقائياً.
        </p>
      )}
      {data.items.map((p) => (
        <div
          key={p.id}
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm"
        >
          <div className="flex items-center gap-3">
            <span
              className={`flex h-9 w-9 items-center justify-center rounded-full ${
                p.isConnected
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800'
              }`}
            >
              {p.isConnected ? (
                <Wifi className="h-4 w-4" />
              ) : (
                <WifiOff className="h-4 w-4" />
              )}
            </span>
            <div>
              <div className="font-semibold">
                {p.name}{' '}
                {p.isKicked && (
                  <span className="rounded bg-red-100 px-2 py-0.5 text-xs text-red-700">
                    مطرود
                  </span>
                )}
              </div>
              <div className="text-xs text-zinc-500" dir="ltr">
                @{p.username}
              </div>
            </div>
          </div>

          {!p.isKicked && (
            <Button
              size="sm"
              variant="destructive"
              disabled={actionPending}
              onClick={() => setPendingPlayer(p)}
            >
              <UserX className="h-4 w-4 ms-1" />
              طرد من المسابقة
            </Button>
          )}
        </div>
      ))}

      <AlertDialog
        open={pendingPlayer !== null}
        onOpenChange={(open) => {
          if (!open && !actionPending) setPendingPlayer(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>طرد اللاعب نهائياً؟</AlertDialogTitle>
            <AlertDialogDescription>
              سيتم إنهاء جلسة {pendingPlayer?.name} ومنعه من الدخول إلى المسابقة.
              لا يمكن التراجع عن هذا الإجراء من لوحة الإدارة.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <ErrorAlert error={pendingPlayer ? kickMutation.error : null} />
          <AlertDialogFooter>
            <AlertDialogCancel disabled={actionPending}>
              العودة
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={actionPending}
              onClick={confirmKick}
            >
              {actionPending ? 'جارٍ التنفيذ' : 'طرد اللاعب'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <PaginationControls
        page={data.page}
        pageSize={data.pageSize}
        total={data.total}
        onPageChange={setPage}
      />
    </div>
  )
}
