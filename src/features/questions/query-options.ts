import { queryOptions } from '@tanstack/react-query'
import type { PaginationInput } from '#/schemas/pagination.schema'
import type { ManagerQuestionGroup } from '#/schemas/question.schema'
import { getManagerQuestions } from '#/server/functions/questions/question.functions'

export const managerQuestionsQueryOptions = (
  pagination: PaginationInput & { group?: ManagerQuestionGroup } = {
    page: 1,
    pageSize: 10,
    group: 'drafts',
  },
) =>
  queryOptions({
    queryKey: [
      'questions',
      'manager',
      pagination.group ?? 'drafts',
      pagination.page,
      pagination.pageSize,
    ],
    queryFn: () => getManagerQuestions({ data: pagination }),
  })
