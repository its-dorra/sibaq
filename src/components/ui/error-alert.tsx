import { AlertCircle, RefreshCw } from 'lucide-react'
import { Button } from './button'
import { getErrorMessage } from '#/lib/errors'

export function ErrorAlert({ error }: { error: unknown }) {
  if (!error) return null
  return (
    <div
      role="alert"
      className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{getErrorMessage(error)}</span>
    </div>
  )
}

export function RouteErrorView({
  error,
  reset,
}: {
  error: unknown
  reset?: () => void
}) {
  return (
    <div className="min-h-[60vh] flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-red-200 bg-white/95 dark:border-red-900/50 dark:bg-zinc-900/95 p-6 text-center space-y-4 shadow-sm">
        <AlertCircle className="mx-auto h-10 w-10 text-red-600" />
        <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
          تعذّر تحميل الصفحة
        </h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          {getErrorMessage(error)}
        </p>
        {reset && (
          <Button
            onClick={reset}
            className="bg-teal-700 hover:bg-teal-800 text-white"
          >
            <RefreshCw className="h-4 w-4 ms-2" />
            إعادة المحاولة
          </Button>
        )}
      </div>
    </div>
  )
}
