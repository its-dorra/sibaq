import { createServerFn } from '@tanstack/react-start'
import { evaluateSubmissionSchema } from '#/schemas/evaluation.schema'
import { paginationSchema } from '#/schemas/pagination.schema'
import { managerMiddleware } from '#/server/auth/middleware'
import {
  listPendingEvaluations,
  saveSubmissionEvaluation,
} from '#/server/db/queries/evaluation.queries'
import { tryDeliverRealtimeEvent } from '#/server/realtime/outbox'

export const getPendingEvaluations = createServerFn({ method: 'GET' })
  .middleware([managerMiddleware])
  .validator(paginationSchema)
  .handler(async ({ data }) => listPendingEvaluations(data))

export const evaluateSubmission = createServerFn({ method: 'POST' })
  .middleware([managerMiddleware])
  .validator(evaluateSubmissionSchema)
  .handler(async ({ data, context }) => {
    const result = await saveSubmissionEvaluation({
      evaluatorId: context.user.id,
      data,
    })

    const submissionRealtimePending = await tryDeliverRealtimeEvent(
      `submission-evaluated:${result.submissionId}`,
    )
    const completionRealtimePending = result.questionJustCompleted
      ? await tryDeliverRealtimeEvent(`evaluation:${result.questionId}`)
      : false

    return {
      ok: true,
      totalPoints: result.totalPoints,
      realtimePending:
        submissionRealtimePending || completionRealtimePending,
    }
  })
