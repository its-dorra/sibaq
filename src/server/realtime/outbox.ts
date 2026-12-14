import { and, asc, eq, isNull, lte, or } from 'drizzle-orm'
import { z } from 'zod'
import type { ActiveQuestionDTO } from '#/schemas/competition.schema'
import { getDb, type Database } from '#/server/db'
import { realtimeOutbox } from '#/server/db/schema'
import { getCompetitionDo } from './do-client'

interface RealtimeDeliveryTarget {
  publishQuestion(question: ActiveQuestionDTO): Promise<void>
  markSubmitted(params: {
    questionId: string
    userId: string
    username: string
  }): Promise<void>
  notifySubmissionEvaluated(params: {
    questionId: string
    userId: string
    totalPoints?: number
  }): Promise<void>
  notifyEvaluationCompleted(questionId: string): Promise<void>
  notifyQuestionScoreRevoked(params: {
    questionId: string
    reason: 'cancelled' | 'deleted'
  }): Promise<void>
  kickPlayer(userId: string): Promise<void>
}

const activeQuestionSchema = z.object({
  id: z.string(),
  type: z.enum(['open_ended', 'mcq', 'reranking']),
  status: z.literal('active'),
  content: z.string(),
  timeLimitSeconds: z.number(),
  requiredAnswersCount: z.number(),
  allowMultipleCorrect: z.boolean(),
  pointsPerCorrect: z.number(),
  rerankScoringMethod: z.enum([
    'exact_position',
    'adjacent_pairs',
    'kendall_tau',
  ]),
  rerankMaxPoints: z.number(),
  publishedAtMs: z.number(),
  deadlineAtMs: z.number(),
  options: z.array(
    z.object({
      id: z.string(),
      text: z.string(),
      displayOrder: z.number(),
    }),
  ),
  media: z.array(
    z.object({
      id: z.string(),
      mediaFileId: z.string(),
      mediaType: z.enum(['image', 'audio', 'video']),
      fileName: z.string(),
      mimeType: z.string(),
    }),
  ),
})

const submissionCreatedSchema = z.object({
  questionId: z.string(),
  userId: z.string(),
  username: z.string(),
})

const submissionEvaluatedSchema = z.object({
  questionId: z.string(),
  userId: z.string(),
  totalPoints: z.number().optional(),
})

const evaluationCompletedSchema = z.object({
  questionId: z.string(),
})

const questionScoreRevokedSchema = z.object({
  questionId: z.string(),
  reason: z.enum(['cancelled', 'deleted']),
})

const playerKickedSchema = z.object({
  userId: z.string(),
})

const MAX_ATTEMPT_DELAY_MS = 15 * 60 * 1000
const LOCK_DURATION_MS = 30 * 1000

async function deliverRealtimeEvent(
  eventType: string,
  payload: string,
  competitionDo: RealtimeDeliveryTarget,
) {
  switch (eventType) {
    case 'question:published': {
      const parsed = activeQuestionSchema.safeParse(JSON.parse(payload))
      if (!parsed.success) throw new Error('Invalid question event payload')
      await competitionDo.publishQuestion(parsed.data)
      return
    }
    case 'submission:created': {
      const parsed = submissionCreatedSchema.safeParse(JSON.parse(payload))
      if (!parsed.success) {
        throw new Error('Invalid submission event payload')
      }
      await competitionDo.markSubmitted(parsed.data)
      return
    }
    case 'submission:evaluated': {
      const parsed = submissionEvaluatedSchema.safeParse(JSON.parse(payload))
      if (!parsed.success) {
        throw new Error('Invalid submission evaluation event payload')
      }
      await competitionDo.notifySubmissionEvaluated(parsed.data)
      return
    }
    case 'evaluation:completed': {
      const parsed = evaluationCompletedSchema.safeParse(JSON.parse(payload))
      if (!parsed.success) {
        throw new Error('Invalid evaluation event payload')
      }
      await competitionDo.notifyEvaluationCompleted(parsed.data.questionId)
      return
    }
    case 'question:score-revoked': {
      const parsed = questionScoreRevokedSchema.safeParse(JSON.parse(payload))
      if (!parsed.success) {
        throw new Error('Invalid question score revocation event payload')
      }
      await competitionDo.notifyQuestionScoreRevoked(parsed.data)
      return
    }
    case 'player:kicked': {
      const parsed = playerKickedSchema.safeParse(JSON.parse(payload))
      if (!parsed.success) throw new Error('Invalid kick event payload')
      await competitionDo.kickPlayer(parsed.data.userId)
      return
    }
    default:
      throw new Error(`Unknown realtime event type: ${eventType}`)
  }
}

export async function dispatchRealtimeOutbox(
  db: Database,
  competitionDo: RealtimeDeliveryTarget,
  options: { eventId?: string; limit?: number; now?: Date } = {},
) {
  const now = options.now ?? new Date()
  const dueCondition = and(
    lte(realtimeOutbox.nextAttemptAt, now),
    or(isNull(realtimeOutbox.lockedUntil), lte(realtimeOutbox.lockedUntil, now)),
    options.eventId ? eq(realtimeOutbox.id, options.eventId) : undefined,
  )
  const events = await db
    .select()
    .from(realtimeOutbox)
    .where(dueCondition)
    .orderBy(asc(realtimeOutbox.nextAttemptAt))
    .limit(options.limit ?? 50)

  let delivered = 0
  let failed = 0

  for (const event of events) {
    const [claimed] = await db
      .update(realtimeOutbox)
      .set({ lockedUntil: new Date(now.getTime() + LOCK_DURATION_MS) })
      .where(
        and(
          eq(realtimeOutbox.id, event.id),
          lte(realtimeOutbox.nextAttemptAt, now),
          or(
            isNull(realtimeOutbox.lockedUntil),
            lte(realtimeOutbox.lockedUntil, now),
          ),
        ),
      )
      .returning({ id: realtimeOutbox.id })

    if (!claimed) continue

    try {
      await deliverRealtimeEvent(
        event.eventType,
        event.payload,
        competitionDo,
      )
      await db
        .delete(realtimeOutbox)
        .where(eq(realtimeOutbox.id, event.id))
      delivered += 1
    } catch (error) {
      const attempts = event.attempts + 1
      const delay = Math.min(5_000 * 2 ** (attempts - 1), MAX_ATTEMPT_DELAY_MS)
      const message =
        error instanceof Error ? error.message : 'Unknown delivery error'
      await db
        .update(realtimeOutbox)
        .set({
          attempts,
          lastError: message,
          lockedUntil: null,
          nextAttemptAt: new Date(now.getTime() + delay),
        })
        .where(eq(realtimeOutbox.id, event.id))
      console.error('Realtime outbox delivery failed', {
        eventId: event.id,
        eventType: event.eventType,
        error: message,
      })
      failed += 1
    }
  }

  return { delivered, failed }
}

export async function tryDeliverRealtimeEvent(
  eventId: string,
  db: Database = getDb(),
) {
  try {
    await dispatchRealtimeOutbox(db, getCompetitionDo(), { eventId })
    const [pending] = await db
      .select({ id: realtimeOutbox.id })
      .from(realtimeOutbox)
      .where(eq(realtimeOutbox.id, eventId))
      .limit(1)
    return Boolean(pending)
  } catch (error) {
    console.error('Realtime outbox immediate delivery failed', {
      eventId,
      error: error instanceof Error ? error.message : 'Unknown delivery error',
    })
    return true
  }
}
