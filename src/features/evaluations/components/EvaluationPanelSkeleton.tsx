import { Skeleton } from '#/components/ui/skeleton'

export function EvaluationPanelSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <p className="sr-only" role="status" aria-live="polite">
        جارٍ تحميل الإجابات المفتوحة
      </p>
      {Array.from({ length: 2 }, (_, index) => (
        <div
          key={index}
          aria-hidden="true"
          className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Skeleton className="h-6 w-2/3" />
            <Skeleton className="h-6 w-24 rounded-full" />
          </div>
          <div className="space-y-3">
            {Array.from({ length: 2 }, (_, subIndex) => (
              <div
                key={subIndex}
                className="space-y-3 rounded-xl border border-border bg-muted p-4"
              >
                <div className="flex items-center justify-between">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-16" />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-3">
                  <Skeleton className="h-4 flex-1" />
                  <div className="flex items-center gap-2">
                    <Skeleton className="h-8 w-16 rounded-md" />
                    <Skeleton className="h-8 w-16 rounded-md" />
                    <Skeleton className="h-9 w-20 rounded-md" />
                  </div>
                </div>
                <div className="flex justify-end">
                  <Skeleton className="h-8 w-28 rounded-md" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
