import { getRouteApi } from '@tanstack/react-router'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '#/components/ui/button'
import {
  dateKeyToLocalDate,
  getDateKeyInTimeZone,
  localDateToDateKey,
} from '#/lib/format'
import {
  getDefaultRankingSelection,
  getRankingPeriodLabel,
} from '../date-selection'
import { RankingDatePicker } from './RankingDatePicker'

const rankingsRoute = getRouteApi('/_app/rankings')

export function RankingFilters() {
  const search = rankingsRoute.useSearch()
  const navigate = rankingsRoute.useNavigate()
  const filter = getDefaultRankingSelection(search)
  const periodLabel = getRankingPeriodLabel(filter)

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
          label={periodLabel}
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
  )
}
