import { useQuery } from '@tanstack/react-query'
import { CheckCircle2, RefreshCw, XCircle } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { ErrorAlert } from '#/components/ui/error-alert'
import { formatArabicNumber } from '#/lib/format'
import { playerAutoGradedResultQueryOptions } from '#/features/history/query-options'

export function LastRoundResult({ questionId }: { questionId: string }) {
  const { data, isLoading, isError, error, refetch } = useQuery(
    playerAutoGradedResultQueryOptions(questionId),
  )

  if (isLoading) {
    return (
      <section
        aria-busy="true"
        className="rounded-2xl border border-border bg-card p-5"
      >
        <p className="text-sm text-muted-foreground" role="status">
          جارٍ تحميل نتيجة الجولة...
        </p>
      </section>
    )
  }

  if (isError) {
    return (
      <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
        <h3 className="font-semibold">تعذّر تحميل نتيجة الجولة</h3>
        <ErrorAlert error={error} />
        <Button onClick={() => void refetch()} variant="outline">
          <RefreshCw className="h-4 w-4 ms-2" />
          إعادة المحاولة
        </Button>
      </section>
    )
  }

  if (!data) {
    return (
      <section className="space-y-2 rounded-2xl border border-border bg-card p-5">
        <h3 className="font-semibold">انتهت الجولة</h3>
        <p className="text-sm text-muted-foreground">
          لم يتم العثور على إجابة مسجلة لهذه الجولة.
        </p>
      </section>
    )
  }

  return (
    <section className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h3 className="font-semibold text-zinc-900 dark:text-zinc-100">
            نتيجة الجولة
          </h3>
          <p className="text-sm text-muted-foreground">{data.content}</p>
        </div>
        <p className="rounded-full bg-teal-50 px-3 py-1 text-sm font-semibold text-teal-800 dark:bg-teal-950 dark:text-teal-200">
          {data.pointsEarned === null
            ? 'لم تُعتمد النقاط بعد'
            : `${formatArabicNumber(data.pointsEarned)} نقطة`}
        </p>
      </div>

      <ul className="space-y-2">
        {data.type === 'mcq'
          ? data.options.map((option) => (
              <li
                key={option.id}
                className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 ${
                  option.isCorrect
                    ? 'border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/30'
                    : option.wasSelected
                      ? 'border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/30'
                      : 'border-border bg-muted/50'
                }`}
              >
                <span className="font-medium">{option.text}</span>
              <span className="flex items-center gap-1.5 text-xs font-semibold">
                {option.isCorrect ? (
                  <CheckCircle2
                    aria-hidden="true"
                    className="h-4 w-4 text-emerald-600"
                  />
                ) : option.wasSelected ? (
                  <XCircle
                    aria-hidden="true"
                    className="h-4 w-4 text-red-600"
                  />
                ) : null}
                {option.isCorrect
                  ? option.wasSelected
                    ? 'إجابة صحيحة اخترتها'
                    : 'إجابة صحيحة لم تخترها'
                  : option.wasSelected
                    ? 'إجابة خاطئة اخترتها'
                    : 'لم تختر هذا الخيار'}
              </span>
              </li>
            ))
          : data.options.map((option) => (
              <li
                key={option.id}
                className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 ${
                  option.isCorrect
                  ? 'border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/30'
                  : 'border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/30'
                }`}
              >
                <span className="font-medium">{option.text}</span>
                <span className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                  {option.isCorrect ? (
                  <CheckCircle2
                    aria-hidden="true"
                    className="h-4 w-4 text-emerald-600"
                  />
                  ) : (
                  <XCircle
                    aria-hidden="true"
                    className="h-4 w-4 text-red-600"
                  />
                  )}
                  <span>
                  ترتيبك {formatArabicNumber(option.submittedPosition)} • الصحيح{' '}
                  {formatArabicNumber(option.correctPosition)}
                  </span>
                </span>
              </li>
            ))}
      </ul>
    </section>
  )
}
