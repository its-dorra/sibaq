import { queryOptions } from '@tanstack/react-query'
import type { PaginationInput } from '#/schemas/pagination.schema'
import { getPendingEvaluations } from '#/server/functions/evaluations/evaluation.functions'

export const pendingEvaluationsQueryOptions = (
  pagination: PaginationInput = { page: 1, pageSize: 10 },
) =>
  queryOptions({
    queryKey: ['evaluations', 'pending', pagination.page, pagination.pageSize],
    queryFn: () => getPendingEvaluations({ data: pagination }),
  })
