import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from './button'
import { formatArabicNumber } from '#/lib/format'

export function PaginationControls({
  page,
  pageSize,
  total,
  onPageChange,
}: {
  page: number
  pageSize: number
  total: number
  onPageChange: (page: number) => void
}) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  if (totalPages <= 1) return null

  return (
    <div className="flex items-center justify-center gap-3 pt-2">
      <Button
        size="sm"
        variant="outline"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
      >
        <ChevronRight className="h-4 w-4 ms-1" />
        السابق
      </Button>
      <span className="text-sm text-zinc-600 dark:text-zinc-400">
        صفحة {formatArabicNumber(page)} من {formatArabicNumber(totalPages)}
      </span>
      <Button
        size="sm"
        variant="outline"
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
      >
        التالي
        <ChevronLeft className="h-4 w-4 me-1" />
      </Button>
    </div>
  )
}
