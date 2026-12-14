import { Button } from '#/components/ui/button'
import { ErrorAlert } from '#/components/ui/error-alert'

export function HistoryRefreshStatus({
  isRefetching,
  isRefetchError,
  isFetchNextPageError,
  error,
  onRetry,
}: {
  isRefetching: boolean
  isRefetchError: boolean
  isFetchNextPageError: boolean
  error: unknown
  onRetry: () => void
}) {
  if (isRefetchError && !isFetchNextPageError) {
    return (
      <div className="space-y-2">
        <ErrorAlert error={error} />
        <Button variant="outline" onClick={onRetry}>
          إعادة المحاولة
        </Button>
      </div>
    )
  }

  if (isRefetching) {
    return (
      <p
        className="text-sm text-muted-foreground"
        role="status"
        aria-live="polite"
      >
        جارٍ تحديث السجل
      </p>
    )
  }

  return null
}
