import { lazy, Suspense, useState } from 'react'
import { ar } from 'react-day-picker/locale/ar'
import { CalendarDays } from 'lucide-react'
import { Button } from '#/components/ui/button'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '#/components/ui/popover'
import {
  dateKeyToLocalDate,
  getDateKeyInTimeZone,
  localDateToDateKey,
} from '#/lib/format'

const Calendar = lazy(() =>
  import('#/components/ui/calendar').then(({ Calendar }) => ({
    default: Calendar,
  })),
)

type RankingPeriod = 'day' | 'week' | 'month'

export function RankingDatePicker({
  period,
  label,
  date,
  weekDate,
  month,
  onDateChange,
  onWeekChange,
  onMonthChange,
}: {
  period: RankingPeriod
  label: string
  date?: string
  weekDate?: string
  month?: string
  onDateChange: (date: string) => void
  onWeekChange: (date: string) => void
  onMonthChange: (month: string) => void
}) {
  const [open, setOpen] = useState(false)
  const todayKey = getDateKeyInTimeZone()
  const today = dateKeyToLocalDate(todayKey)
  const selectedDate = date ? dateKeyToLocalDate(date) : today
  const selectedWeekDate = weekDate
    ? dateKeyToLocalDate(weekDate)
    : today
  const selectedMonth = dateKeyToLocalDate(`${month ?? todayKey.slice(0, 7)}-01`)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className="min-h-11 w-full justify-start gap-2 sm:w-auto"
          aria-label={`اختيار الفترة: ${label}`}
        >
          <CalendarDays aria-hidden="true" />
          <span className="truncate">{label}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-auto max-w-[calc(100vw-1rem)] p-0"
        align="start"
        dir="rtl"
      >
        {open && (
          <Suspense
            fallback={
              <div
                className="flex min-h-72 min-w-72 items-center justify-center p-4 text-sm text-muted-foreground"
                role="status"
              >
                جارٍ تحميل التقويم
              </div>
            }
          >
            {period === 'day' && (
              <Calendar
                autoFocus
                className="max-w-[calc(100vw-1rem)] [--cell-size:clamp(2.5rem,12vw,2.75rem)]"
                dir="rtl"
                disabled={{ after: today }}
                locale={ar}
                mode="single"
                numerals="latn"
                onSelect={(selected) => {
                  if (!selected) return
                  onDateChange(localDateToDateKey(selected))
                  setOpen(false)
                }}
                selected={selectedDate}
                weekStartsOn={0}
              />
            )}
            {period === 'week' && (
              <Calendar
                autoFocus
                className="max-w-[calc(100vw-1rem)] [--cell-size:clamp(2.5rem,12vw,2.75rem)]"
                dir="rtl"
                disabled={{ after: today }}
                locale={ar}
                mode="single"
                numerals="latn"
                onSelect={(selected) => {
                  if (!selected) return
                  onWeekChange(localDateToDateKey(selected))
                  setOpen(false)
                }}
                selected={selectedWeekDate}
                weekStartsOn={0}
              />
            )}
            {period === 'month' && (
              <Calendar
                autoFocus
                captionLayout="dropdown"
                className="max-w-[calc(100vw-1rem)] [--cell-size:clamp(2.5rem,12vw,2.75rem)]"
                classNames={{ month_grid: 'hidden', weekdays: 'hidden' }}
                dir="rtl"
                endMonth={today}
                formatters={{
                  formatMonthDropdown: (value) =>
                    new Intl.DateTimeFormat('ar-DZ', {
                      month: 'long',
                    }).format(value),
                }}
                hideNavigation
                locale={ar}
                mode="single"
                month={selectedMonth}
                onMonthChange={(value) =>
                  onMonthChange(
                    `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}`,
                  )
                }
                startMonth={new Date(today.getFullYear() - 100, 0, 1)}
              />
            )}
          </Suspense>
        )}
      </PopoverContent>
    </Popover>
  )
}
