import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { historyPaginationSchema } from '#/schemas/history.schema'
import { authMiddleware, managerMiddleware } from '#/server/auth/middleware'
import {
  queryPlayerAutoGradedResult,
  queryManagerHistory,
  queryManagerQuestionResults,
  queryPlayerHistory,
} from '#/server/db/queries/history.queries'

export const getPlayerHistory = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .validator(historyPaginationSchema)
  .handler(async ({ data, context }) =>
    queryPlayerHistory(context.user.id, data),
  )

export const getPlayerAutoGradedResult = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .validator(z.object({ questionId: z.string().min(1) }))
  .handler(async ({ data, context }) => {
    if (context.user.role !== 'player') {
      throw new Error('اللاعبون فقط يمكنهم عرض نتائجهم')
    }
    return queryPlayerAutoGradedResult(data.questionId, context.user.id)
  })

export const getManagerQuestionResults = createServerFn({ method: 'GET' })
  .middleware([managerMiddleware])
  .validator(z.object({ questionId: z.string().min(1) }))
  .handler(async ({ data }) => queryManagerQuestionResults(data.questionId))

export const getManagerHistory = createServerFn({ method: 'GET' })
  .middleware([managerMiddleware])
  .validator(historyPaginationSchema)
  .handler(async ({ data }) => queryManagerHistory(data))
