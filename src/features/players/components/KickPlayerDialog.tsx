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
import type { PlayerItem } from './PlayerCard'

export function KickPlayerDialog({
  player,
  isPending,
  error,
  onClose,
  onConfirm,
}: {
  player: PlayerItem | null
  isPending: boolean
  error: unknown
  onClose: () => void
  onConfirm: () => void
}) {
  return (
    <AlertDialog
      open={player !== null}
      onOpenChange={(open) => {
        if (!open && !isPending) onClose()
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>طرد اللاعب نهائياً؟</AlertDialogTitle>
          <AlertDialogDescription>
            سيتم إنهاء جلسة {player?.name} ومنعه من الدخول إلى المسابقة. لا يمكن
            التراجع عن هذا الإجراء من لوحة الإدارة.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <ErrorAlert error={player ? error : null} />
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>العودة</AlertDialogCancel>
          <AlertDialogAction
            disabled={isPending}
            onClick={(event) => {
              event.preventDefault()
              onConfirm()
            }}
          >
            {isPending ? 'جارٍ التنفيذ' : 'طرد اللاعب'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
