import { useState } from 'react'
import { useSuspenseQuery } from '@tanstack/react-query'
import { Edit3, Play, Square, Trash2, XCircle } from 'lucide-react'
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
import { formatArabicNumber } from '#/lib/format'
import {
  useCloseQuestion,
  useDeleteQuestion,
  usePublishQuestion,
} from '../hooks/use-question-mutations'
import { managerQuestionsQueryOptions } from '../query-options'
import { QuestionForm } from './QuestionForm'

const STATUS_LABELS = {
  draft: 'مسودة',
  active: 'نشط الآن',
  closed: 'مغلق',
  evaluating: 'بانتظار التقييم',
  completed: 'مكتمل',
  cancelled: 'ملغى',
} as const

const TYPE_LABELS = {
  mcq: 'اختيار من متعدد',
  open_ended: 'سؤال مفتوح',
  reranking: 'إعادة ترتيب',
} as const

export function QuestionList() {
  const [page, setPage] = useState(1)
  const { data } = useSuspenseQuery(
    managerQuestionsQueryOptions({ page, pageSize: 10 }),
  )
  type QuestionItem = (typeof data.items)[number]
  type PendingAction =
    | { type: 'cancel'; question: QuestionItem }
    | { type: 'delete'; question: QuestionItem }
  const [editing, setEditing] = useState<QuestionItem | null>(null)
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null)
  const publishMutation = usePublishQuestion()
  const deleteMutation = useDeleteQuestion()
  const closeMutation = useCloseQuestion()

  const hasActive = data.activeQuestionId !== null
  const actionPending = deleteMutation.isPending || closeMutation.isPending
  const actionError =
    pendingAction?.type === 'cancel'
      ? closeMutation.error
      : pendingAction?.type === 'delete'
        ? deleteMutation.error
        : null
  const confirmPendingAction = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault()
    if (!pendingAction) return

    if (pendingAction.type === 'delete') {
      deleteMutation.mutate(pendingAction.question.id, {
        onSuccess: () => setPendingAction(null),
      })
    } else {
      closeMutation.mutate(
        { questionId: pendingAction.question.id, reason: 'cancelled' },
        { onSuccess: () => setPendingAction(null) },
      )
    }
  }

  if (editing) {
    return (
      <QuestionForm
        initialQuestion={editing}
        onDone={() => setEditing(null)}
      />
    )
  }

  if (data.items.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-700 p-8 text-center text-zinc-500">
        لا توجد أسئلة مضافة بعد. ابدأ بإنشاء أول سؤال من النموذج أعلاه.
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <ErrorAlert
        error={
          publishMutation.error ??
          (pendingAction ? null : (deleteMutation.error ?? closeMutation.error))
        }
      />
      {publishMutation.data?.realtimePending && (
        <p
          role="status"
          className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
        >
          تم حفظ نشر السؤال، لكن تحديث اللاعبين تأخر. سيعاد الإرسال تلقائياً.
        </p>
      )}
      {(closeMutation.data?.realtimePending ||
        deleteMutation.data?.realtimePending) && (
        <p
          role="status"
          className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
        >
          تم حفظ التغيير، لكن إشعار اللاعبين بتحديث النقاط تأخر. سيعاد الإرسال
          تلقائياً.
        </p>
      )}
      {data.items.map((q) => (
        <div
          key={q.id}
          className="space-y-3 rounded-2xl border border-border bg-card p-4 shadow-sm"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-full bg-teal-50 px-3 py-1 font-semibold text-teal-800 dark:bg-teal-950 dark:text-teal-200">
                  {TYPE_LABELS[q.type]}
                </span>
                <span
                  className={`rounded-full px-3 py-1 font-semibold ${
                    q.status === 'active'
                      ? 'bg-emerald-100 text-emerald-800'
                      : q.status === 'evaluating'
                        ? 'bg-amber-100 text-amber-800'
                        : q.status === 'cancelled'
                          ? 'bg-red-100 text-red-800'
                          : 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
                  }`}
                >
                  {STATUS_LABELS[q.status]}
                </span>
                <span className="text-zinc-500">
                  المدة: {formatArabicNumber(q.timeLimitSeconds)} ثانية
                </span>
              </div>
              <p className="font-medium text-zinc-900 dark:text-zinc-100">
                {q.content}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {q.status === 'draft' && (
                <>
                  <Button
                    size="sm"
                    disabled={hasActive || publishMutation.isPending}
                    onClick={() => publishMutation.mutate(q.id)}
                    className="bg-teal-700 hover:bg-teal-800 text-white"
                  >
                    <Play className="h-4 w-4 ms-1" />
                    نشر السؤال
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setEditing(q)}
                  >
                    <Edit3 className="h-4 w-4 ms-1" />
                    تعديل
                  </Button>
                </>
              )}

              {q.status === 'active' && (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={closeMutation.isPending}
                    onClick={() =>
                      closeMutation.mutate({
                        questionId: q.id,
                        reason: 'manual',
                      })
                    }
                  >
                    <Square className="h-4 w-4 ms-1" />
                    إنهاء الآن
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    disabled={actionPending}
                    onClick={() => setPendingAction({ type: 'cancel', question: q })}
                  >
                    <XCircle className="h-4 w-4 ms-1" />
                    إلغاء وخصم النقاط
                  </Button>
                </>
              )}

              {(q.status === 'closed' ||
                q.status === 'evaluating' ||
                q.status === 'completed') && (
                <Button
                  size="sm"
                  variant="destructive"
                  disabled={actionPending}
                  onClick={() => setPendingAction({ type: 'cancel', question: q })}
                >
                  <XCircle className="h-4 w-4 ms-1" />
                  إلغاء وخصم النقاط
                </Button>
              )}

              {q.status !== 'active' && (
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={actionPending}
                  aria-label={`حذف السؤال: ${q.content}`}
                  onClick={() => setPendingAction({ type: 'delete', question: q })}
                >
                  <Trash2 className="h-4 w-4 text-red-500" />
                  حذف السؤال
                </Button>
              )}
            </div>
          </div>
        </div>
      ))}

      <AlertDialog
        open={pendingAction !== null}
        onOpenChange={(open) => {
          if (!open && !actionPending) setPendingAction(null)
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
          <ErrorAlert error={actionError} />
          <AlertDialogFooter>
            <AlertDialogCancel disabled={actionPending}>
              العودة
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={actionPending}
              onClick={confirmPendingAction}
            >
              {actionPending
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

      <PaginationControls
        page={data.page}
        pageSize={data.pageSize}
        total={data.total}
        onPageChange={setPage}
      />
    </div>
  )
}
