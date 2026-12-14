import { useState } from 'react'
import { useSuspenseQuery } from '@tanstack/react-query'
import { Check, X } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { ErrorAlert } from '#/components/ui/error-alert'
import { Input } from '#/components/ui/input'
import { PaginationControls } from '#/components/ui/pagination-controls'
import { useEvaluateSubmission } from '../hooks/use-evaluate-submission'
import { pendingEvaluationsQueryOptions } from '../query-options'

export function EvaluationPanel() {
  const [page, setPage] = useState(1)
  const { data } = useSuspenseQuery(
    pendingEvaluationsQueryOptions({ page, pageSize: 10 }),
  )

  if (data.items.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-700 p-8 text-center text-zinc-500">
        لا توجد إجابات مفتوحة بانتظار التقييم حالياً.
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {data.items.map((q) => (
        <div
          key={q.questionId}
          className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-lg font-semibold">{q.content}</h3>
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                q.status === 'evaluating'
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              {q.status === 'evaluating' ? 'بانتظار التقييم' : 'تم التقييم'}
            </span>
          </div>

          {q.submissions.length === 0 ? (
            <p className="text-sm text-zinc-500">
              لم يرسل أي لاعب إجابة على هذا السؤال.
            </p>
          ) : (
            <div className="space-y-3">
              {q.submissions.map((sub) => (
                <SubmissionEvalCard
                  key={sub.submissionId}
                  submission={sub}
                  defaultPoints={q.pointsPerCorrect}
                />
              ))}
            </div>
          )}
        </div>
      ))}

      <PaginationControls
        page={data.page}
        pageSize={data.pageSize}
        total={data.total}
        onPageChange={setPage}
      />
    </div>
  )
}

function SubmissionEvalCard({
  submission,
  defaultPoints,
}: {
  submission: {
    submissionId: string
    username: string
    name: string
    evaluationStatus: 'pending' | 'completed'
    answers: Array<{
      id: string
      textValue: string
      isCorrect: boolean | null
      pointsAwarded: number | null
    }>
  }
  defaultPoints: number
}) {
  const evalMutation = useEvaluateSubmission()
  const isCompleted = submission.evaluationStatus === 'completed'
  const [marks, setMarks] = useState(() =>
    submission.answers.map((a) => ({
      submissionAnswerId: a.id,
      isCorrect: a.isCorrect ?? false,
      pointsAwarded: a.pointsAwarded ?? 0,
    })),
  )

  return (
    <div className="space-y-3 rounded-xl border border-border bg-muted p-4">
      <div className="flex items-center justify-between">
        <div>
          <span className="font-semibold">{submission.name}</span>{' '}
          <span className="text-xs text-zinc-500" dir="ltr">
            @{submission.username}
          </span>
        </div>
        <span className="text-xs text-zinc-500">
          {submission.evaluationStatus === 'completed'
            ? 'تم التقييم'
            : 'قيد الانتظار'}
        </span>
      </div>

      <div className="space-y-2">
        {submission.answers.map((ans, idx) => {
          const mark = marks[idx]
          return (
            <div
              key={ans.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-3"
            >
              <p className="font-medium text-sm flex-1 min-w-48">
                {ans.textValue || '— إجابة فارغة —'}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={mark?.isCorrect ? 'default' : 'outline'}
                  className={
                    mark?.isCorrect
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      : ''
                  }
                  onClick={() =>
                    setMarks((prev) =>
                      prev.map((m, i) =>
                        i === idx
                          ? {
                              ...m,
                              isCorrect: true,
                              pointsAwarded:
                                m.pointsAwarded > 0
                                  ? m.pointsAwarded
                                  : defaultPoints,
                            }
                          : m,
                      ),
                    )
                  }
                >
                  <Check className="h-4 w-4 ms-1" />
                  صحيح
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={!mark?.isCorrect ? 'destructive' : 'outline'}
                  onClick={() =>
                    setMarks((prev) =>
                      prev.map((m, i) =>
                        i === idx
                          ? { ...m, isCorrect: false, pointsAwarded: 0 }
                          : m,
                      ),
                    )
                  }
                >
                  <X className="h-4 w-4 ms-1" />
                  خطأ
                </Button>
                <Input
                  type="number"
                  min={0}
                  max={1000}
                  className="w-20 text-center"
                  value={mark?.pointsAwarded ?? 0}
                  onChange={(e) => {
                    const pts = Math.max(0, Number(e.target.value) || 0)
                    setMarks((prev) =>
                      prev.map((m, i) =>
                        i === idx ? { ...m, pointsAwarded: pts } : m,
                      ),
                    )
                  }}
                />
              </div>
            </div>
          )
        })}
      </div>

      <ErrorAlert error={evalMutation.error} />
      {evalMutation.data?.realtimePending && (
        <p
          role="status"
          className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
        >
          تم حفظ التقييم، لكن إشعار اللاعب بتحديث النقاط تأخر. سيعاد الإرسال
          تلقائياً.
        </p>
      )}

      <div className="flex justify-end">
        <Button
          size="sm"
          disabled={evalMutation.isPending || marks.length === 0}
          onClick={() =>
            evalMutation.mutate({
              submissionId: submission.submissionId,
              marks,
            })
          }
          className="bg-teal-700 hover:bg-teal-800 text-white"
        >
          {evalMutation.isPending
            ? 'جارٍ حفظ التقييم'
            : isCompleted
              ? 'إعادة اعتماد التقييم'
              : 'اعتماد التقييم'}
        </Button>
      </div>
    </div>
  )
}
