import { Suspense } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { rankingFilterSchema } from '#/schemas/ranking.schema'
import { RankingFilters } from '#/features/rankings/components/RankingFilters'
import { RankingTable } from '#/features/rankings/components/RankingTable'
import { RankingTableSkeleton } from '#/features/rankings/components/RankingTableSkeleton'
import { getDefaultRankingSelection } from '#/features/rankings/date-selection'
import { rankingsQueryOptions } from '#/features/rankings/query-options'

export const Route = createFileRoute('/_app/rankings')({
  validateSearch: (search) => rankingFilterSchema.parse(search),
  loaderDeps: ({ search }) => getDefaultRankingSelection(search),
  loader: ({ context, deps }) =>
    context.queryClient.ensureQueryData(rankingsQueryOptions(deps)),
  component: () => (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">لوحة الصدارة</h1>
      <RankingFilters />
      <Suspense fallback={<RankingTableSkeleton />}>
        <RankingTable />
      </Suspense>
    </div>
  ),
})
