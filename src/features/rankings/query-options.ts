import { queryOptions } from '@tanstack/react-query'
import type { RankingFilterInput } from '#/schemas/ranking.schema'
import { getRankings } from '#/server/functions/rankings/ranking.functions'

export const rankingsQueryOptions = (filter: RankingFilterInput) =>
  queryOptions({
    queryKey: [
      'rankings',
      filter.period,
      filter.offset,
      filter.date ?? null,
      filter.weekDate ?? null,
      filter.month ?? null,
      filter.page,
      filter.pageSize,
    ],
    queryFn: () => getRankings({ data: filter }),
    staleTime: 15_000,
  })
