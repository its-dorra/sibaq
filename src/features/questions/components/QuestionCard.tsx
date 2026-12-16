import { Edit3, Play, Square, Trash2, XCircle } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { formatArabicNumber } from '#/lib/format'
import type { getManagerQuestions } from '#/server/functions/questions/question.functions'

export type QuestionItem = Awaited<
  ReturnType<typeof getManagerQuestions>
>['items'][number]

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

export function QuestionCard({
  question,
  hasActive,
  publishPending,
  actionPending,
  onPublish,
  onEdit,
  onClose,
  onCancel,
  onDelete,
}: {
  question: QuestionItem
  hasActive: boolean
  publishPending: boolean
  actionPending: boolean
  onPublish: (questionId: string) => void
  onEdit: (question: QuestionItem) => void
  onClose: (questionId: string) => void
  onCancel: (question: QuestionItem) => void
  onDelete: (question: QuestionItem) => void
}) {
  return (
    <div className="space-y-3 rounded-2xl border border-border bg-card p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full bg-teal-50 px-3 py-1 font-semibold text-teal-800 dark:bg-teal-950 dark:text-teal-200">
              {TYPE_LABELS[question.type]}
            </span>
            <span
              className={`rounded-full px-3 py-1 font-semibold ${
                question.status === 'active'
                  ? 'bg-emerald-100 text-emerald-800'
                  : question.status === 'evaluating'
                    ? 'bg-amber-100 text-amber-800'
                    : question.status === 'cancelled'
                      ? 'bg-red-100 text-red-800'
                      : 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
              }`}
            >
              {STATUS_LABELS[question.status]}
            </span>
            <span className="text-zinc-500">
              المدة: {formatArabicNumber(question.timeLimitSeconds)} ثانية
            </span>
          </div>
          <p className="font-medium text-zinc-900 dark:text-zinc-100">
            {question.content}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {question.status === 'draft' && (
            <>
              <Button
                size="sm"
                disabled={hasActive || publishPending}
                onClick={() => onPublish(question.id)}
                className="bg-teal-700 text-white hover:bg-teal-800"
              >
                <Play className="h-4 w-4 ms-1" />
                نشر السؤال
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => onEdit(question)}
              >
                <Edit3 className="h-4 w-4 ms-1" />
                تعديل
              </Button>
            </>
          )}

          {question.status === 'active' && (
            <>
              <Button
                size="sm"
                variant="outline"
                disabled={actionPending}
                onClick={() => onClose(question.id)}
              >
                <Square className="h-4 w-4 ms-1" />
                إنهاء الآن
              </Button>
              <Button
                size="sm"
                variant="destructive"
                disabled={actionPending}
                onClick={() => onCancel(question)}
              >
                <XCircle className="h-4 w-4 ms-1" />
                إلغاء وخصم النقاط
              </Button>
            </>
          )}

          {(question.status === 'closed' ||
            question.status === 'evaluating' ||
            question.status === 'completed') && (
            <Button
              size="sm"
              variant="destructive"
              disabled={actionPending}
              onClick={() => onCancel(question)}
            >
              <XCircle className="h-4 w-4 ms-1" />
              إلغاء وخصم النقاط
            </Button>
          )}

          {question.status !== 'active' && (
            <Button
              size="sm"
              variant="ghost"
              disabled={actionPending}
              aria-label={`حذف السؤال: ${question.content}`}
              onClick={() => onDelete(question)}
            >
              <Trash2 className="h-4 w-4 text-red-500" />
              حذف السؤال
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
