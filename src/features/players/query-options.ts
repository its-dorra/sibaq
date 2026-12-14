import { queryOptions } from '@tanstack/react-query'
import type { PaginationInput } from '#/schemas/pagination.schema'
import { getPlayers } from '#/server/functions/players/player.functions'

export const playersQueryOptions = (
  pagination: PaginationInput = { page: 1, pageSize: 20 },
) =>
  queryOptions({
    queryKey: ['players', 'list', pagination.page, pagination.pageSize],
    queryFn: () => getPlayers({ data: pagination }),
  })
