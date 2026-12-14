import { useEffect, useState } from 'react'
import { Clock } from 'lucide-react'
import { formatCountdown } from '#/lib/format'

export function QuestionTimer({
  deadlineAtMs,
  clockOffsetMs,
}: {
  deadlineAtMs: number
  clockOffsetMs: number
}) {
  const [remainingMs, setRemainingMs] = useState(() =>
    Math.max(0, deadlineAtMs - (Date.now() + clockOffsetMs)),
  )

  useEffect(() => {
    const update = () => {
      setRemainingMs(
        Math.max(0, deadlineAtMs - (Date.now() + clockOffsetMs)),
      )
    }
    update()
    const timer = setInterval(update, 250)
    return () => clearInterval(timer)
  }, [deadlineAtMs, clockOffsetMs])

  const isUrgent = remainingMs > 0 && remainingMs <= 10_000
  const isExpired = remainingMs <= 0

  return (
    <div
      className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold tabular-nums ${
        isExpired
          ? 'bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'
          : isUrgent
            ? 'bg-red-100 text-red-700 animate-pulse dark:bg-red-950 dark:text-red-300'
            : 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-200'
      }`}
    >
      <Clock className="h-4 w-4" />
      <span dir="ltr">{formatCountdown(remainingMs)}</span>
    </div>
  )
}
