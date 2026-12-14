import { lazy, Suspense, useState } from 'react'
import { ar } from 'react-day-picker/locale/ar'
import { CalendarIcon } from 'lucide-react'
import { Button } from '#/components/ui/button'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '#/components/ui/popover'
import {
  dateKeyToLocalDate,
  formatArabicDate,
  getDateKeyInTimeZone,
  localDateToDateKey,
} from '#/lib/format'

const Calendar = lazy(() =>
  import('#/components/ui/calendar').then(({ Calendar }) => ({
    default: Calendar,
  })),
)

export function HistoryDatePicker({
  date,
  allDates = false,
  onDateChange,
}: {
  date?: string
  allDates?: boolean
  onDateChange: (date?: string) => void
}) {
  const [open, setOpen] = useState(false)
  const selectedDate = date ? dateKeyToLocalDate(date) : undefined
  const today = dateKeyToLocalDate(getDateKeyInTimeZone())

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            aria-label={
              allDates
                ? 'عرض السجل حسب كل التواريخ'
                : date
                  ? `السجل حسب التاريخ ${formatArabicDate(
                      `${date}T12:00:00.000Z`,
                      { dateStyle: 'long' },
                    )}`
                  : 'تصفية سجل المسابقة حسب التاريخ'
            }
          >
            <CalendarIcon aria-hidden="true" />
            {allDates
              ? 'كل التواريخ'
              : date
                ? formatArabicDate(`${date}T12:00:00.000Z`, {
                    dateStyle: 'long',
                  })
                : 'تصفية حسب التاريخ'}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start" dir="rtl">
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
            </Suspense>
          )}
        </PopoverContent>
      </Popover>
      {date && !allDates && (
        <Button
          variant="ghost"
          onClick={() => onDateChange(undefined)}
          aria-label="مسح تصفية التاريخ"
        >
          عرض كل التواريخ
        </Button>
      )}
    </div>
  )
}
