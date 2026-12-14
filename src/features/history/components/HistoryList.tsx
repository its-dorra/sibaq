import { useSuspenseInfiniteQuery } from '@tanstack/react-query'
import { InfiniteScroll } from '#/components/ui/infinite-scroll'
import { formatArabicDate, formatArabicNumber } from '#/lib/format'
import { groupHistoryItemsByDate } from '../group-by-date'
import { HistoryRefreshStatus } from './HistoryRefreshStatus'
import { playerHistoryQueryOptions } from '../query-options'

export function HistoryList({ date }: { date?: string }) {
  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
    isRefetching,
    isRefetchError,
    error,
    refetch,
  } = useSuspenseInfiniteQuery(playerHistoryQueryOptions(date))
  const groups = groupHistoryItemsByDate(
    data.pages.flatMap((page) => page.items),
  )
  const refreshStatus = (
    <HistoryRefreshStatus
      isRefetching={isRefetching}
      isRefetchError={isRefetchError}
      isFetchNextPageError={isFetchNextPageError}
      error={error}
      onRetry={() => void refetch()}
    />
  )

  if (groups.length === 0) {
    return (
      <div className="space-y-4">
        {refreshStatus}
        <div className="rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-700 p-8 text-center text-zinc-500">
          {date
            ? 'لا توجد أسئلة في التاريخ المحدد.'
            : 'لا يوجد سجل أسئلة سابقة حتى الآن.'}
        </div>
      </div>
    )
  }

  return (
    <InfiniteScroll
      hasNextPage={Boolean(hasNextPage)}
      isFetchingNextPage={isFetchingNextPage}
      isFetchNextPageError={isFetchNextPageError}
      onLoadMore={fetchNextPage}
    >
      {refreshStatus}
      <div className="space-y-5">
        {groups.map((group) => (
          <section key={group.date} className="space-y-3">
            {!date && (
              <h2 className="text-sm font-semibold text-muted-foreground">
                {group.date}
              </h2>
            )}
            <div className="space-y-3">
              {group.items.map((item) => (
                <div
                  key={item.questionId}
                  className="space-y-3 rounded-2xl border border-border bg-card p-4 shadow-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
                    <span>
                      {item.publishedAtMs !== null
                        ? formatArabicDate(item.publishedAtMs, {
                            timeStyle: 'short',
                          })
                        : 'غير محدد'}
                    </span>
                    {item.submission ? (
                      <PlayerEvaluationStatus
                        type={item.type}
                        wasCancelled={item.status === 'cancelled'}
                        evaluationStatus={item.submission.evaluationStatus}
                        pointsEarned={item.submission.pointsEarned}
                      />
                    ) : (
                      <span className="rounded-full bg-zinc-100 px-3 py-1 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                        لم تُرسل إجابة
                      </span>
                    )}
                  </div>

                  <p className="font-semibold text-zinc-900 dark:text-zinc-100">
                    {item.content}
                  </p>

                  {item.submission && item.submission.answers.length > 0 && (
                    <div className="space-y-2 rounded-xl bg-muted p-3 text-sm">
                      {item.submission.answers.map((ans) => (
                        <div
                          key={ans.id}
                          className="flex flex-wrap items-center justify-between gap-2"
                        >
                          <span>{ans.text}</span>
                          {ans.isCorrect !== null && (
                            <span
                              className={`text-xs font-semibold ${
                                ans.isCorrect ? 'text-emerald-600' : 'text-red-600'
                              }`}
                            >
                              {ans.isCorrect ? 'إجابة صحيحة' : 'إجابة خاطئة'}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </InfiniteScroll>
  )
}

function PlayerEvaluationStatus({
  type,
  wasCancelled,
  evaluationStatus,
  pointsEarned,
}: {
  type: 'open_ended' | 'mcq' | 'reranking'
  wasCancelled: boolean
  evaluationStatus: 'pending' | 'completed'
  pointsEarned: number | null
}) {
  const isComplete = evaluationStatus === 'completed'
  const isCancelled = wasCancelled && !isComplete
  const label =
    type === 'open_ended'
      ? isComplete
        ? `تم تقييم إجابتك من المدير • ${formatArabicNumber(pointsEarned ?? 0)} نقطة`
        : isCancelled
          ? 'لم تُقيّم الإجابة (السؤال ملغى)'
          : 'إجابتك بانتظار تقييم المدير'
      : isComplete
        ? `تم التصحيح تلقائيًا • ${formatArabicNumber(pointsEarned ?? 0)} نقطة`
        : isCancelled
          ? 'لم يكتمل التصحيح (السؤال ملغى)'
          : 'بانتظار التصحيح التلقائي'
  const className = isComplete
    ? 'bg-emerald-100 text-emerald-800'
    : isCancelled
      ? 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'
      : 'bg-amber-100 text-amber-800'

  return (
    <span className={`rounded-full px-3 py-1 font-semibold ${className}`}>
      {label}
    </span>
  )
}
