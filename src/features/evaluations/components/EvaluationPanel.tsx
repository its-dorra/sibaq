import { useState } from 'react'
import { useSuspenseQuery } from '@tanstack/react-query'
import { PaginationControls } from '#/components/ui/pagination-controls'
import { pendingEvaluationsQueryOptions } from '../query-options'
import { SubmissionEvalCard } from './SubmissionEvalCard'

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
