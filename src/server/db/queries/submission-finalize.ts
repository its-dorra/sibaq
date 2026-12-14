import { and, asc, eq } from 'drizzle-orm'
import type { BatchItem } from 'drizzle-orm/batch'
import type { DraftAnswerPayload } from '#/schemas/competition.schema'
import { executeD1Batch, getDb, type Database } from '#/server/db'
import {
  questionOptions,
  questions,
  realtimeOutbox,
  scores,
  submissionAnswers,
  submissions,
} from '#/server/db/schema'
import { calculateMcqScore } from '#/server/scoring/mcq'
import { calculateRerankingScore } from '#/server/scoring/reranking'

export async function finalizeSubmissionInD1(params: {
  db?: Database
  questionId: string
  userId: string
  payload: DraftAnswerPayload
  status: 'submitted' | 'auto_finalized'
  username?: string
  now?: Date
}): Promise<{ submissionId: string; alreadySubmitted: boolean }> {
  const db = params.db ?? getDb()
  const now = params.now ?? new Date()

  try {
    const [existing] = await db
      .select({ id: submissions.id })
      .from(submissions)
      .where(
        and(
          eq(submissions.questionId, params.questionId),
          eq(submissions.userId, params.userId),
        ),
      )
      .limit(1)

    if (existing) {
      return { submissionId: existing.id, alreadySubmitted: true }
    }

    const [question] = await db
      .select()
      .from(questions)
      .where(eq(questions.id, params.questionId))
      .limit(1)

    if (!question) {
      throw new Error('السؤال غير موجود')
    }
    if (params.payload.type !== question.type) {
      throw new Error('نوع الإجابة لا يطابق نوع السؤال')
    }
    if (
      params.status === 'submitted' &&
      (question.status !== 'active' ||
        !question.deadlineAt ||
        now.getTime() > question.deadlineAt.getTime())
    ) {
      throw new Error('انتهى الوقت المحدد للإجابة على هذا السؤال')
    }
    if (
      params.payload.type === 'open_ended' &&
      params.payload.textAnswers.length !== question.requiredAnswersCount
    ) {
      throw new Error('عدد الإجابات لا يطابق السؤال')
    }

    const options = await db
      .select()
      .from(questionOptions)
      .where(eq(questionOptions.questionId, question.id))
      .orderBy(asc(questionOptions.displayOrder))

    const validIds = new Set(options.map((option) => option.id))
    const submissionId = crypto.randomUUID()
    const isAutoScored =
      question.type === 'mcq' || question.type === 'reranking'
    const statements: BatchItem<'sqlite'>[] = [
      db.insert(submissions).values({
        id: submissionId,
        questionId: question.id,
        userId: params.userId,
        status: params.status,
        evaluationStatus: isAutoScored ? 'completed' : 'pending',
        submittedAt: now,
        createdAt: now,
        updatedAt: now,
      }),
    ]

    if (params.payload.type === 'open_ended') {
      statements.push(
        db.insert(submissionAnswers).values(
          params.payload.textAnswers.map((textValue, index) => ({
            id: crypto.randomUUID(),
            submissionId,
            answerIndex: index,
            textValue: textValue.trim(),
            selectedOptionId: null,
            orderedOptionIdsJson: null,
          })),
        ),
      )
    } else if (params.payload.type === 'mcq') {
      const selectedIds = Array.from(new Set(params.payload.selectedOptionIds))
      if (selectedIds.some((id) => !validIds.has(id))) {
        throw new Error('يتضمن الاختيار إجابة غير صالحة')
      }
      if (!question.allowMultipleCorrect && selectedIds.length > 1) {
        throw new Error('يسمح السؤال باختيار إجابة واحدة فقط')
      }

      if (selectedIds.length > 0) {
        statements.push(
          db.insert(submissionAnswers).values(
            selectedIds.map((selectedOptionId, index) => ({
              id: crypto.randomUUID(),
              submissionId,
              answerIndex: index,
              textValue: null,
              selectedOptionId,
              orderedOptionIdsJson: null,
            })),
          ),
        )
      }

      const correctOptionIds = options
        .filter((option) => option.isCorrect)
        .map((option) => option.id)
      const points = calculateMcqScore({
        selectedOptionIds: selectedIds,
        correctOptionIds,
        pointsPerCorrect: question.pointsPerCorrect,
      })

      statements.push(
        db
          .insert(scores)
          .values({
            id: crypto.randomUUID(),
            questionId: question.id,
            userId: params.userId,
            points,
            isFinalized: true,
            awardedAt: now,
            createdAt: now,
            updatedAt: now,
          })
          .onConflictDoNothing(),
      )
    } else if (params.payload.type === 'reranking') {
      const orderedIds = params.payload.orderedOptionIds
      if (
        orderedIds.length !== options.length ||
        new Set(orderedIds).size !== options.length ||
        orderedIds.some((id) => !validIds.has(id))
      ) {
        throw new Error('يجب ترتيب جميع عناصر السؤال مرة واحدة')
      }

      statements.push(
        db.insert(submissionAnswers).values({
          id: crypto.randomUUID(),
          submissionId,
          answerIndex: 0,
          textValue: null,
          selectedOptionId: null,
          orderedOptionIdsJson: JSON.stringify(orderedIds),
        }),
      )

      const correctOrder = [...options]
        .sort(
          (a, b) =>
            (a.correctRank ?? a.displayOrder) -
            (b.correctRank ?? b.displayOrder),
        )
        .map((option) => option.id)

      const points = calculateRerankingScore({
        submittedOrder: orderedIds,
        correctOrder,
        pointsPerCorrect: question.pointsPerCorrect,
      })

      statements.push(
        db
          .insert(scores)
          .values({
            id: crypto.randomUUID(),
            questionId: question.id,
            userId: params.userId,
            points,
            isFinalized: true,
            awardedAt: now,
            createdAt: now,
            updatedAt: now,
          })
          .onConflictDoNothing(),
      )
    }

    if (params.username) {
      statements.push(
        db.insert(realtimeOutbox).values({
          id: `submission:${submissionId}`,
          eventType: 'submission:created',
          payload: JSON.stringify({
            questionId: question.id,
            userId: params.userId,
            username: params.username,
          }),
          attempts: 0,
          nextAttemptAt: now,
          createdAt: now,
        }),
      )
    }

    await executeD1Batch(db, statements)
    return { submissionId, alreadySubmitted: false }
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.toLowerCase().includes('unique')
    ) {
      const [existing] = await db
        .select({ id: submissions.id })
        .from(submissions)
        .where(
          and(
            eq(submissions.questionId, params.questionId),
            eq(submissions.userId, params.userId),
          ),
        )
        .limit(1)
      if (existing) {
        return { submissionId: existing.id, alreadySubmitted: true }
      }
    }
    throw error
  }
}
