import { useSuspenseQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Skeleton } from '#/components/ui/skeleton'
import { hasManagerQueryOptions } from '../query-options'

export function SetupManagerLink() {
  const { data: hasManager } = useSuspenseQuery(hasManagerQueryOptions())

  if (hasManager) {
    return null
  }

  return (
    <p>
      إعداد أولي:{' '}
      <Link to="/setup" className="font-semibold text-amber-700 hover:underline">
        تعيين مدير المسابقة
      </Link>
    </p>
  )
}

export function SetupManagerLinkSkeleton() {
  return <Skeleton className="mx-auto h-4 w-44" />
}
