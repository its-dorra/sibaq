import { createServerFn } from '@tanstack/react-start'
import { submitAnswerSchema } from '#/schemas/submission.schema'
import { authMiddleware } from '#/server/auth/middleware'
import { submitPlayerAnswerInDb } from '#/server/db/queries/submission.queries'
import { tryDeliverRealtimeEvent } from '#/server/realtime/outbox'

export const submitAnswer = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(submitAnswerSchema)
  .handler(async ({ data, context }) => {
    if (context.user.role !== 'player') {
      throw new Error('اللاعبون فقط يمكنهم إرسال الإجابات')
    }

    const result = await submitPlayerAnswerInDb({
      questionId: data.questionId,
      userId: context.user.id,
      username: context.user.username,
      payload: data.payload,
    })

    const realtimePending = await tryDeliverRealtimeEvent(
      `submission:${result.submissionId}`,
    )
    return { ...result, realtimePending }
  })
