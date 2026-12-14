import { queryOptions } from '@tanstack/react-query'
import type { PaginationInput } from '#/schemas/pagination.schema'
import { getManagerQuestions } from '#/server/functions/questions/question.functions'

export const managerQuestionsQueryOptions = (
  pagination: PaginationInput = { page: 1, pageSize: 10 },
) =>
  queryOptions({
    queryKey: ['questions', 'manager', pagination.page, pagination.pageSize],
    queryFn: () => getManagerQuestions({ data: pagination }),
  })
