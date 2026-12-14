import { useEffect, useRef, type ReactNode } from 'react'
import { Button } from './button'

export function InfiniteScroll({
  children,
  hasNextPage,
  isFetchingNextPage,
  isFetchNextPageError,
  onLoadMore,
}: {
  children: ReactNode
  hasNextPage: boolean
  isFetchingNextPage: boolean
  isFetchNextPageError: boolean
  onLoadMore: () => void
}) {
  const sentinelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const sentinel = sentinelRef.current
    if (
      !hasNextPage ||
      isFetchingNextPage ||
      isFetchNextPageError ||
      !sentinel ||
      typeof IntersectionObserver === 'undefined'
    ) {
      return
    }

    let requested = false
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting && !requested) {
          requested = true
          onLoadMore()
        }
      },
      { rootMargin: '200px 0px' },
    )
    observer.observe(sentinel)

    return () => observer.disconnect()
  }, [
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
    onLoadMore,
  ])

  return (
    <div className="space-y-4" aria-busy={isFetchingNextPage}>
      {children}
      {hasNextPage && (
        <div
          ref={sentinelRef}
          className="flex min-h-11 items-center justify-center"
        >
          {isFetchingNextPage ? (
            <p className="text-sm text-muted-foreground" role="status" aria-live="polite">
              جارٍ تحميل المزيد
            </p>
          ) : isFetchNextPageError ? (
            <div className="flex flex-col items-center gap-2" role="alert">
              <p className="text-sm text-destructive">
                تعذر تحميل المزيد من السجل
              </p>
              <Button variant="outline" onClick={onLoadMore}>
                إعادة المحاولة
              </Button>
            </div>
          ) : (
            <Button variant="outline" onClick={onLoadMore}>
              تحميل المزيد
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
