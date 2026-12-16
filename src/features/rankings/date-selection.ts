import {
  dateKeyToLocalDate,
  formatArabicDate,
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

export function getRankingPeriodLabel(filter: RankingFilterInput): string {
  const todayKey = getDateKeyInTimeZone()

  if (filter.period === 'day') {
    const dateKey = filter.date ?? todayKey
    return formatArabicDate(dateKeyToLocalDate(dateKey), {
      dateStyle: 'medium',
    })
  }

  if (filter.period === 'week') {
    const weekAnchor = dateKeyToLocalDate(filter.weekDate ?? todayKey)
    const weekStart = new Date(weekAnchor)
    weekStart.setDate(weekStart.getDate() - weekStart.getDay())
    const weekEnd = new Date(weekStart)
    weekEnd.setDate(weekEnd.getDate() + 6)
    return `${formatArabicDate(weekStart, { dateStyle: 'short' })} - ${formatArabicDate(weekEnd, { dateStyle: 'short' })}`
  }

  const monthKey = filter.month ?? todayKey.slice(0, 7)
  const monthDate = dateKeyToLocalDate(`${monthKey}-01`)
  return new Intl.DateTimeFormat('ar-DZ', {
    month: 'long',
    year: 'numeric',
  }).format(monthDate)
}
