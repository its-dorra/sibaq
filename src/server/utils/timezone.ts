import { APP_TIMEZONE } from '#/lib/format'

export type RankingPeriod = 'day' | 'week' | 'month'

function getZonedDateParts(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(date)

  const map = new Map(parts.map((p) => [p.type, Number(p.value)]))
  return {
    year: map.get('year') ?? 2026,
    month: map.get('month') ?? 1,
    day: map.get('day') ?? 1,
  }
}

function getTimeZoneOffsetMs(date: Date, timeZone: string): number {
  const utcStr = date.toLocaleString('en-US', { timeZone: 'UTC' })
  const tzStr = date.toLocaleString('en-US', { timeZone })
  return new Date(tzStr).getTime() - new Date(utcStr).getTime()
}

function zonedMidnightToUtcMs(
  year: number,
  month: number,
  day: number,
  timeZone: string,
): number {
  const approxUtc = Date.UTC(year, month - 1, day, 0, 0, 0, 0)
  const offset = getTimeZoneOffsetMs(new Date(approxUtc), timeZone)
  return approxUtc - offset
}

export function getCalendarDayBounds(
  dateKey: string,
  timeZone = APP_TIMEZONE,
): { startMs: number; endMs: number } {
  const [year, month, day] = dateKey.split('-').map(Number)
  const currentDate = new Date(Date.UTC(year, month - 1, day))
  const nextDate = new Date(Date.UTC(year, month - 1, day + 1))

  return {
    startMs: zonedMidnightToUtcMs(
      currentDate.getUTCFullYear(),
      currentDate.getUTCMonth() + 1,
      currentDate.getUTCDate(),
      timeZone,
    ),
    endMs: zonedMidnightToUtcMs(
      nextDate.getUTCFullYear(),
      nextDate.getUTCMonth() + 1,
      nextDate.getUTCDate(),
      timeZone,
    ),
  }
}

export function getRankingPeriodBounds(
  period: RankingPeriod,
  offset = 0,
  timeZone = APP_TIMEZONE,
  selection: {
    date?: string
    weekDate?: string
    month?: string
  } = {},
): { startMs: number; endMs: number; label: string } {
  const now = new Date()
  const { year, month, day } = getZonedDateParts(now, timeZone)

  if (period === 'day') {
    if (selection.date) {
      const { startMs, endMs } = getCalendarDayBounds(
        selection.date,
        timeZone,
      )
      const label = new Intl.DateTimeFormat('ar-DZ', {
        timeZone,
        numberingSystem: 'latn',
        dateStyle: 'full',
      }).format(new Date(startMs + 12 * 3600 * 1000))
      return { startMs, endMs, label }
    }

    const base = new Date(Date.UTC(year, month - 1, day + offset))
    const next = new Date(Date.UTC(year, month - 1, day + offset + 1))
    const startMs = zonedMidnightToUtcMs(
      base.getUTCFullYear(),
      base.getUTCMonth() + 1,
      base.getUTCDate(),
      timeZone,
    )
    const endMs = zonedMidnightToUtcMs(
      next.getUTCFullYear(),
      next.getUTCMonth() + 1,
      next.getUTCDate(),
      timeZone,
    )
    const label = new Intl.DateTimeFormat('ar-DZ', {
      timeZone,
      numberingSystem: 'latn',
      dateStyle: 'full',
    }).format(new Date(startMs + 12 * 3600 * 1000))
    return { startMs, endMs, label }
  }

  if (period === 'week') {
    if (selection.weekDate) {
      const [selectedYear, selectedMonth, selectedDay] = selection.weekDate
        .split('-')
        .map(Number)
      const selectedDate = new Date(
        Date.UTC(selectedYear, selectedMonth - 1, selectedDay),
      )
      const startDate = new Date(
        Date.UTC(
          selectedYear,
          selectedMonth - 1,
          selectedDay - selectedDate.getUTCDay(),
        ),
      )
      const endDate = new Date(
        Date.UTC(
          startDate.getUTCFullYear(),
          startDate.getUTCMonth(),
          startDate.getUTCDate() + 7,
        ),
      )
      const startMs = zonedMidnightToUtcMs(
        startDate.getUTCFullYear(),
        startDate.getUTCMonth() + 1,
        startDate.getUTCDate(),
        timeZone,
      )
      const endMs = zonedMidnightToUtcMs(
        endDate.getUTCFullYear(),
        endDate.getUTCMonth() + 1,
        endDate.getUTCDate(),
        timeZone,
      )
      const fmt = new Intl.DateTimeFormat('ar-DZ', {
        timeZone,
        numberingSystem: 'latn',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
      const label = `${fmt.format(new Date(startMs + 12 * 3600 * 1000))} - ${fmt.format(new Date(endMs - 12 * 3600 * 1000))}`
      return { startMs, endMs, label }
    }

    const todayUtc = new Date(Date.UTC(year, month - 1, day))
    const dayOfWeek = todayUtc.getUTCDay() // 0 = Sunday
    const startDate = new Date(
      Date.UTC(year, month - 1, day - dayOfWeek + offset * 7),
    )
    const endDate = new Date(
      Date.UTC(
        startDate.getUTCFullYear(),
        startDate.getUTCMonth(),
        startDate.getUTCDate() + 7,
      ),
    )
    const startMs = zonedMidnightToUtcMs(
      startDate.getUTCFullYear(),
      startDate.getUTCMonth() + 1,
      startDate.getUTCDate(),
      timeZone,
    )
    const endMs = zonedMidnightToUtcMs(
      endDate.getUTCFullYear(),
      endDate.getUTCMonth() + 1,
      endDate.getUTCDate(),
      timeZone,
    )
    const fmt = new Intl.DateTimeFormat('ar-DZ', {
      timeZone,
      numberingSystem: 'latn',
      month: 'short',
      day: 'numeric',
    })
    const label = `${fmt.format(new Date(startMs + 12 * 3600 * 1000))} - ${fmt.format(new Date(endMs - 12 * 3600 * 1000))}`
    return { startMs, endMs, label }
  }

  if (selection.month) {
    const [selectedYear, selectedMonth] = selection.month.split('-').map(Number)
    const startMs = zonedMidnightToUtcMs(
      selectedYear,
      selectedMonth,
      1,
      timeZone,
    )
    const endMs = zonedMidnightToUtcMs(
      selectedYear + Math.floor(selectedMonth / 12),
      (selectedMonth % 12) + 1,
      1,
      timeZone,
    )
    const label = new Intl.DateTimeFormat('ar-DZ', {
      timeZone,
      numberingSystem: 'latn',
      year: 'numeric',
      month: 'long',
    }).format(new Date(startMs + 12 * 3600 * 1000))
    return { startMs, endMs, label }
  }

  // month
  const startDate = new Date(Date.UTC(year, month - 1 + offset, 1))
  const endDate = new Date(Date.UTC(year, month + offset, 1))
  const startMs = zonedMidnightToUtcMs(
    startDate.getUTCFullYear(),
    startDate.getUTCMonth() + 1,
    1,
    timeZone,
  )
  const endMs = zonedMidnightToUtcMs(
    endDate.getUTCFullYear(),
    endDate.getUTCMonth() + 1,
    1,
    timeZone,
  )
  const label = new Intl.DateTimeFormat('ar-DZ', {
    timeZone,
    numberingSystem: 'latn',
    year: 'numeric',
    month: 'long',
  }).format(new Date(startMs + 12 * 3600 * 1000))
  return { startMs, endMs, label }
}
