import { useSuspenseQuery } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'
import { ChevronLeft, ChevronRight, Trophy } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { PaginationControls } from '#/components/ui/pagination-controls'
import {
  dateKeyToLocalDate,
  formatArabicNumber,
  getDateKeyInTimeZone,
  localDateToDateKey,
} from '#/lib/format'
import { RankingDatePicker } from './RankingDatePicker'
import { getDefaultRankingSelection } from '../date-selection'
import { rankingsQueryOptions } from '../query-options'

const rankingsRoute = getRouteApi('/_app/rankings')

export function RankingTable() {
  const search = rankingsRoute.useSearch()
  const navigate = rankingsRoute.useNavigate()
  const filter = getDefaultRankingSelection(search)
  const { data } = useSuspenseQuery(rankingsQueryOptions(filter))
  const shiftWeek = (delta: number) => {
    const selected = dateKeyToLocalDate(filter.weekDate ?? getDateKeyInTimeZone())
    selected.setDate(selected.getDate() + delta * 7)
    void navigate({
      search: {
        ...search,
        offset: 0,
        page: 1,
        weekDate: localDateToDateKey(selected),
      },
    })
  }
  const currentWeekStart = dateKeyToLocalDate(getDateKeyInTimeZone())
  currentWeekStart.setDate(currentWeekStart.getDate() - currentWeekStart.getDay())
  const selectedWeekStart = dateKeyToLocalDate(
    filter.weekDate ?? getDateKeyInTimeZone(),
  )
  selectedWeekStart.setDate(
    selectedWeekStart.getDate() - selectedWeekStart.getDay(),
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          {(
            [
              ['day', 'يومي'],
              ['week', 'أسبوعي'],
              ['month', 'شهري'],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() =>
                void navigate({
                  search: {
                    ...search,
                    period: value,
                    offset: 0,
                    page: 1,
                    date: undefined,
                    weekDate: undefined,
                    month: undefined,
                  },
                })
              }
              className={`min-h-11 rounded-lg px-4 py-2 text-sm font-medium transition-colors duration-150 ${
                search.period === value
                  ? 'bg-teal-700 text-white'
                  : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {filter.period === 'week' && (
            <Button
              size="icon"
              variant="outline"
              onClick={() => shiftWeek(-1)}
              aria-label="الأسبوع السابق"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          )}
          <RankingDatePicker
            key={filter.period}
            period={filter.period}
            label={data.periodLabel}
            date={filter.date}
            weekDate={filter.weekDate}
            month={filter.month}
            onDateChange={(date) =>
              void navigate({
                search: {
                  ...search,
                  offset: 0,
                  page: 1,
                  date,
                  weekDate: undefined,
                  month: undefined,
                },
              })
            }
            onWeekChange={(weekDate) =>
              void navigate({
                search: {
                  ...search,
                  offset: 0,
                  page: 1,
                  date: undefined,
                  weekDate,
                  month: undefined,
                },
              })
            }
            onMonthChange={(month) =>
              void navigate({
                search: {
                  ...search,
                  offset: 0,
                  page: 1,
                  date: undefined,
                  weekDate: undefined,
                  month,
                },
              })
            }
          />
          {filter.period === 'week' && (
            <Button
              size="icon"
              variant="outline"
              disabled={selectedWeekStart >= currentWeekStart}
              onClick={() => shiftWeek(1)}
              aria-label="الأسبوع التالي"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      {data.entries.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-700 p-8 text-center text-zinc-500">
          لا توجد نقاط مسجلة في هذه الفترة بعد.
        </div>
      ) : (
        <>
          <ol
            aria-label="ترتيب اللاعبين"
            className="space-y-2 md:hidden"
          >
            {data.entries.map((entry) => (
              <li
                key={entry.userId}
                className={`flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-3 ${
                  entry.rank === 1 ? 'border-s-2 border-s-teal-700' : ''
                }`}
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center gap-0.5 rounded-full bg-teal-50 font-semibold text-teal-800 dark:bg-teal-950 dark:text-teal-200">
                    {entry.rank <= 3 && (
                      <Trophy
                        aria-hidden="true"
                        className={`h-4 w-4 ${
                          entry.rank === 1
                            ? 'text-amber-500'
                            : entry.rank === 2
                              ? 'text-zinc-400'
                              : 'text-amber-700'
                        }`}
                      />
                    )}
                    {formatArabicNumber(entry.rank)}
                  </span>
                  <div className="min-w-0">
                    <p className="break-words font-semibold">{entry.name}</p>
                    <p className="break-all text-xs text-zinc-500" dir="ltr">
                      @{entry.username}
                    </p>
                  </div>
                </div>
                <div className="shrink-0 text-start">
                  <p className="font-semibold text-teal-700 dark:text-teal-300">
                    {formatArabicNumber(entry.totalPoints)} نقطة
                  </p>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400">
                    الأسئلة: {formatArabicNumber(entry.answeredCount)}
                  </p>
                </div>
              </li>
            ))}
          </ol>

          <div className="hidden overflow-x-auto rounded-2xl border border-border bg-card shadow-sm md:block">
            <table className="w-full text-right text-sm">
              <thead className="border-b border-border bg-muted text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-semibold">المركز</th>
                  <th className="px-4 py-3 font-semibold">اللاعب</th>
                  <th className="px-4 py-3 font-semibold">الأسئلة</th>
                  <th className="px-4 py-3 font-semibold">النقاط</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {data.entries.map((entry) => (
                  <tr key={entry.userId}>
                    <td className="px-4 py-3 font-semibold">
                      <span className="inline-flex items-center gap-1.5">
                        {entry.rank <= 3 && (
                          <Trophy
                            className={`h-4 w-4 ${
                              entry.rank === 1
                                ? 'text-amber-500'
                                : entry.rank === 2
                                  ? 'text-zinc-400'
                                  : 'text-amber-700'
                            }`}
                          />
                        )}
                        {formatArabicNumber(entry.rank)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold">{entry.name}</div>
                      <div className="text-xs text-zinc-500" dir="ltr">
                        @{entry.username}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-zinc-600 dark:text-zinc-400">
                      {formatArabicNumber(entry.answeredCount)}
                    </td>
                    <td className="px-4 py-3 font-semibold text-teal-700 dark:text-teal-300">
                      {formatArabicNumber(entry.totalPoints)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <PaginationControls
        page={data.page}
        pageSize={data.pageSize}
        total={data.total}
        onPageChange={(page) => void navigate({ search: { ...search, page } })}
      />
    </div>
  )
}
