import {
  dateKeyToLocalDate,
  getDateKeyInTimeZone,
  localDateToDateKey,
} from '#/lib/format'
import type { RankingFilterInput } from '#/schemas/ranking.schema'

function shiftDate(dateKey: string, days: number): string {
  const date = dateKeyToLocalDate(dateKey)
  date.setDate(date.getDate() + days)
  return localDateToDateKey(date)
}

function shiftMonth(monthKey: string, months: number): string {
  const [year, month] = monthKey.split('-').map(Number)
  const date = new Date(year, month - 1 + months, 1)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

export function getDefaultRankingSelection(
  filter: RankingFilterInput,
): RankingFilterInput {
  const todayKey = getDateKeyInTimeZone()

  if (filter.period === 'day' && !filter.date) {
    return { ...filter, date: shiftDate(todayKey, filter.offset) }
  }

  if (filter.period === 'week' && !filter.weekDate) {
    const today = dateKeyToLocalDate(todayKey)
    const weekDate = shiftDate(
      todayKey,
      -today.getDay() + filter.offset * 7,
    )
    return { ...filter, weekDate }
  }

  if (filter.period === 'month' && !filter.month) {
    return { ...filter, month: shiftMonth(todayKey.slice(0, 7), filter.offset) }
  }

  return filter
}
