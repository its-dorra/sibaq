import { createServerFn } from '@tanstack/react-start'
import { paginationSchema } from '#/schemas/pagination.schema'
import {
  closeQuestionSchema,
  createQuestionSchema,
  managerQuestionGroupSchema,
  questionIdSchema,
  updateQuestionSchema,
} from '#/schemas/question.schema'
import { managerMiddleware } from '#/server/auth/middleware'
import {
  activateQuestionInDb,
  closeQuestionInDb,
  deleteQuestionInDb,
  insertDraftQuestion,
  listManagerQuestions,
  updateDraftQuestionInDb,
} from '#/server/db/queries/question.queries'
import { getCompetitionDo } from '#/server/realtime/do-client'
import { tryDeliverRealtimeEvent } from '#/server/realtime/outbox'

export const getManagerQuestions = createServerFn({ method: 'GET' })
  .middleware([managerMiddleware])
  .validator(
    paginationSchema.extend({
      group: managerQuestionGroupSchema.default('drafts'),
    }),
  )
  .handler(async ({ data }) => listManagerQuestions(data))

export const createQuestion = createServerFn({ method: 'POST' })
  .middleware([managerMiddleware])
  .validator(createQuestionSchema)
  .handler(async ({ data }) => {
    try {
      return await insertDraftQuestion(data)
    } catch (error) {
      if (error instanceof Error && /[\u0600-\u06ff]/.test(error.message)) {
        throw error
      }
      console.error('Failed to create question draft', error)
      throw new Error('تعذّر حفظ السؤال كمسودة. يرجى المحاولة مرة أخرى.')
    }
  })

export const updateQuestion = createServerFn({ method: 'POST' })
  .middleware([managerMiddleware])
  .validator(updateQuestionSchema)
  .handler(async ({ data }) => updateDraftQuestionInDb(data))

export const deleteQuestion = createServerFn({ method: 'POST' })
  .middleware([managerMiddleware])
  .validator(questionIdSchema)
  .handler(async ({ data }) => {
    const result = await deleteQuestionInDb(data.questionId)
    const realtimePending = result.realtimeEventId
      ? await tryDeliverRealtimeEvent(result.realtimeEventId)
      : false
    return { ok: true, realtimePending }
  })

export const publishQuestion = createServerFn({ method: 'POST' })
  .middleware([managerMiddleware])
  .validator(questionIdSchema)
  .handler(async ({ data }) => {
    const activeDto = await activateQuestionInDb(data.questionId)
    const realtimePending = await tryDeliverRealtimeEvent(
      `question-published:${activeDto.id}`,
    )
    return {
      ok: true,
      deadlineAtMs: activeDto.deadlineAtMs,
      realtimePending,
    }
  })

export const closeQuestion = createServerFn({ method: 'POST' })
  .middleware([managerMiddleware])
  .validator(closeQuestionSchema)
  .handler(async ({ data }) => {
    await getCompetitionDo().closeQuestion(data.questionId, data.reason)
    if (data.reason !== 'cancelled') {
      return { ok: true, realtimePending: false }
    }

    const result = await closeQuestionInDb({
      questionId: data.questionId,
      reason: 'cancelled',
    })
    const realtimePending =
      result.status === 'cancelled'
        ? await tryDeliverRealtimeEvent(
            `question-score-revoked:${data.questionId}:cancelled`,
          )
        : false
    return { ok: true, realtimePending }
  })
