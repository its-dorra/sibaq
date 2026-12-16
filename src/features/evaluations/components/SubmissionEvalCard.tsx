import { useState } from 'react'
import { Check, X } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { ErrorAlert } from '#/components/ui/error-alert'
import { Input } from '#/components/ui/input'
import { useEvaluateSubmission } from '../hooks/use-evaluate-submission'

export interface SubmissionEvalItem {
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

export function SubmissionEvalCard({
  submission,
  defaultPoints,
}: {
  submission: SubmissionEvalItem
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
              <p className="min-w-48 flex-1 text-sm font-medium">
                {ans.textValue || '— إجابة فارغة —'}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={mark?.isCorrect ? 'default' : 'outline'}
                  className={
                    mark?.isCorrect
                      ? 'bg-emerald-600 text-white hover:bg-emerald-700'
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
          className="bg-teal-700 text-white hover:bg-teal-800"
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
