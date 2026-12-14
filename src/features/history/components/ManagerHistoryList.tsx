import { useSuspenseInfiniteQuery } from '@tanstack/react-query'
import { InfiniteScroll } from '#/components/ui/infinite-scroll'
import { formatArabicDate, formatArabicNumber } from '#/lib/format'
import { groupHistoryItemsByDate } from '../group-by-date'
import { HistoryRefreshStatus } from './HistoryRefreshStatus'
import { managerHistoryQueryOptions } from '../query-options'

const questionTypeLabels = {
  open_ended: 'سؤال مفتوح',
  mcq: 'اختيار من متعدد',
  reranking: 'إعادة ترتيب',
} as const

export function ManagerHistoryList({ date }: { date?: string }) {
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
  } = useSuspenseInfiniteQuery(managerHistoryQueryOptions(date))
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
            : 'لا توجد أسئلة سابقة في السجل.'}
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
            <div className="space-y-4">
              {group.items.map((question) => (
                <section
                  key={question.questionId}
                  className="space-y-3 rounded-2xl border border-border bg-card p-4 shadow-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
                    <span>{questionTypeLabels[question.type]}</span>
                    <span>
                      {question.publishedAtMs !== null
                        ? formatArabicDate(question.publishedAtMs, {
                            timeStyle: 'short',
                          })
                        : 'غير محدد'}
                    </span>
                  </div>
                  <h3 className="font-semibold text-zinc-900 dark:text-zinc-100">
                    {question.content}
                  </h3>

                  {question.submissions.length === 0 ? (
                    <p className="text-sm text-zinc-500">لم يرسل أي لاعب إجابة.</p>
                  ) : (
                    <div className="space-y-3">
                      {question.submissions.map((submission) => (
                        <div
                          key={submission.id}
                          className="space-y-2 rounded-xl border border-border bg-muted p-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="font-semibold">
                              {submission.name}{' '}
                              <span
                                className="text-xs font-normal text-zinc-500"
                                dir="ltr"
                              >
                                @{submission.username}
                              </span>
                            </div>
                            <span className="text-xs text-zinc-500">
                              {submission.evaluationStatus === 'completed'
                                ? `النقاط: ${formatArabicNumber(submission.pointsEarned ?? 0)}`
                                : 'بانتظار التقييم'}
                            </span>
                          </div>

                          {submission.answers.length > 0 ? (
                            <ol className="space-y-1 text-sm">
                              {submission.answers.map((answer) => (
                                <li
                                  key={answer.id}
                                  className="flex flex-wrap items-center justify-between gap-2"
                                >
                                  <span>{answer.text || '— إجابة فارغة —'}</span>
                                  {answer.isCorrect !== null && (
                                    <span
                                      className={
                                        answer.isCorrect
                                          ? 'text-xs font-semibold text-emerald-700'
                                          : 'text-xs font-semibold text-red-600'
                                      }
                                    >
                                      {answer.isCorrect ? 'صحيحة' : 'خاطئة'}
                                      {answer.pointsAwarded !== null &&
                                        ` • ${formatArabicNumber(answer.pointsAwarded)} نقطة`}
                                    </span>
                                  )}
                                </li>
                              ))}
                            </ol>
                          ) : (
                            <p className="text-sm text-zinc-500">
                              لا توجد تفاصيل إجابة محفوظة.
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              ))}
            </div>
          </section>
        ))}
      </div>
    </InfiniteScroll>
  )
}
