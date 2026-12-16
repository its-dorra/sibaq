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
import type { QuestionItem } from './QuestionCard'

export type PendingQuestionAction =
  | { type: 'cancel'; question: QuestionItem }
  | { type: 'delete'; question: QuestionItem }

export function QuestionActionDialog({
  pendingAction,
  isPending,
  error,
  onClose,
  onConfirm,
}: {
  pendingAction: PendingQuestionAction | null
  isPending: boolean
  error: unknown
  onClose: () => void
  onConfirm: () => void
}) {
  return (
    <AlertDialog
      open={pendingAction !== null}
      onOpenChange={(open) => {
        if (!open && !isPending) onClose()
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {pendingAction?.type === 'delete'
              ? 'حذف السؤال نهائياً؟'
              : 'إلغاء السؤال وخصم النقاط؟'}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {pendingAction?.type === 'delete'
              ? pendingAction.question.status === 'draft'
                ? 'سيتم حذف المسودة نهائياً. لا يمكن التراجع عن هذا الإجراء.'
                : 'سيؤدي حذف السؤال نهائياً إلى حذف الإجابات وسحب نقاطه من ترتيب اللاعبين. لا يمكن التراجع عن هذا الإجراء.'
              : 'سيؤدي إلغاء السؤال إلى سحب النقاط المكتسبة منه من ترتيب اللاعبين.'}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <ErrorAlert error={error} />
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>العودة</AlertDialogCancel>
          <AlertDialogAction
            disabled={isPending}
            onClick={(event) => {
              event.preventDefault()
              onConfirm()
            }}
          >
            {isPending
              ? 'جارٍ التنفيذ'
              : pendingAction?.type === 'delete'
                ? pendingAction.question.status === 'draft'
                  ? 'حذف المسودة'
                  : 'حذف السؤال'
                : 'إلغاء وخصم النقاط'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
