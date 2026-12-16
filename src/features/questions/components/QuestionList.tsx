import { useState } from 'react'
import { useSuspenseQuery } from '@tanstack/react-query'
import { FileText, History } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { ErrorAlert } from '#/components/ui/error-alert'
import { PaginationControls } from '#/components/ui/pagination-controls'
import { formatArabicNumber } from '#/lib/format'
import type { ManagerQuestionGroup } from '#/schemas/question.schema'
import {
  useCloseQuestion,
  useDeleteQuestion,
  usePublishQuestion,
} from '../hooks/use-question-mutations'
import { managerQuestionsQueryOptions } from '../query-options'
import {
  QuestionActionDialog,
  type PendingQuestionAction,
} from './QuestionActionDialog'
import { QuestionCard, type QuestionItem } from './QuestionCard'

export function QuestionList({
  onEdit,
}: {
  onEdit: (question: QuestionItem) => void
}) {
  const [page, setPage] = useState(1)
  const [group, setGroup] = useState<ManagerQuestionGroup>('drafts')
  const { data } = useSuspenseQuery(
    managerQuestionsQueryOptions({ page, pageSize: 10, group }),
  )
  const [pendingAction, setPendingAction] =
    useState<PendingQuestionAction | null>(null)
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

  const confirmPendingAction = () => {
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

  return (
    <div className="space-y-4">
      <div
        role="tablist"
        aria-label="تصنيف أسئلة المسابقة"
        className="grid grid-cols-2 gap-2 rounded-xl bg-muted p-1"
      >
        <QuestionGroupTab
          selected={group === 'drafts'}
          icon={<FileText aria-hidden="true" className="h-4 w-4" />}
          count={data.draftCount}
          onClick={() => {
            setPage(1)
            setGroup('drafts')
          }}
        >
          المسودات
        </QuestionGroupTab>
        <QuestionGroupTab
          selected={group === 'rounds'}
          icon={<History aria-hidden="true" className="h-4 w-4" />}
          count={data.roundCount}
          onClick={() => {
            setPage(1)
            setGroup('rounds')
          }}
        >
          الجولات المنشورة
        </QuestionGroupTab>
      </div>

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
      {data.items.map((question) => (
        <QuestionCard
          key={question.id}
          question={question}
          hasActive={hasActive}
          publishPending={publishMutation.isPending}
          actionPending={actionPending}
          onPublish={(id) => publishMutation.mutate(id)}
          onEdit={onEdit}
          onClose={(id) =>
            closeMutation.mutate({ questionId: id, reason: 'manual' })
          }
          onCancel={(q) => setPendingAction({ type: 'cancel', question: q })}
          onDelete={(q) => setPendingAction({ type: 'delete', question: q })}
        />
      ))}

      {data.items.length === 0 && (
        <div
          role="tabpanel"
          className="rounded-2xl border border-dashed border-border bg-card px-6 py-10 text-center"
        >
          <p className="font-semibold text-foreground">
            {group === 'drafts'
              ? 'لا توجد مسودات حالياً'
              : 'لا توجد جولات منشورة بعد'}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {group === 'drafts'
              ? 'أنشئ سؤالاً جديداً وسيظهر هنا حتى تنشره.'
              : 'بعد نشر السؤال، ستتمكن من متابعة جولته هنا.'}
          </p>
        </div>
      )}

      <QuestionActionDialog
        pendingAction={pendingAction}
        isPending={actionPending}
        error={actionError}
        onClose={() => setPendingAction(null)}
        onConfirm={confirmPendingAction}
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

function QuestionGroupTab({
  selected,
  icon,
  count,
  onClick,
  children,
}: {
  selected: boolean
  icon: React.ReactNode
  count: number
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <Button
      type="button"
      role="tab"
      aria-selected={selected}
      variant={selected ? 'default' : 'ghost'}
      className={`min-h-11 w-full justify-center gap-2 ${
        selected
          ? 'bg-teal-700 text-white hover:bg-teal-800'
          : 'text-muted-foreground'
      }`}
      onClick={onClick}
    >
      {icon}
      <span>{children}</span>
      <span
        className={`rounded-full px-2 py-0.5 text-xs ${
          selected
            ? 'bg-white/20 text-white'
            : 'bg-background text-muted-foreground'
        }`}
      >
        {formatArabicNumber(count)}
      </span>
    </Button>
  )
}
