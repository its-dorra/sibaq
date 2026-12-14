import { and, asc, count, desc, eq, inArray, notExists, sql } from 'drizzle-orm'
import type { EvaluateSubmissionInput } from '#/schemas/evaluation.schema'
import type { PaginationInput } from '#/schemas/pagination.schema'
import { executeD1Batch, getDb, type Database } from '#/server/db'
import type { BatchItem } from 'drizzle-orm/batch'
import {
  answerEvaluations,
  questions,
  realtimeOutbox,
  scores,
  submissionAnswers,
  submissions,
  user as userTable,
} from '#/server/db/schema'
import { groupBy } from './group-by'

export async function listPendingEvaluations(
  pagination: PaginationInput = { page: 1, pageSize: 10 },
  db: Database = getDb(),
) {
  const offset = (pagination.page - 1) * pagination.pageSize
  const whereClause = and(
    eq(questions.type, 'open_ended'),
    inArray(questions.status, ['evaluating', 'completed']),
  )

  const [{ total }] = await db
    .select({ total: count() })
    .from(questions)
    .where(whereClause)

  const openEnded = await db
    .select()
    .from(questions)
    .where(whereClause)
    .orderBy(desc(questions.publishedAt))
    .limit(pagination.pageSize)
    .offset(offset)

  if (openEnded.length === 0) {
    return {
      items: [],
      page: pagination.page,
      pageSize: pagination.pageSize,
      total: Number(total ?? 0),
    }
  }

  const qIds = openEnded.map((q) => q.id)
  const subRows = await db
    .select({
      submissionId: submissions.id,
      questionId: submissions.questionId,
      userId: submissions.userId,
      evaluationStatus: submissions.evaluationStatus,
      submittedAt: submissions.submittedAt,
      username: userTable.username,
      name: userTable.name,
    })
    .from(submissions)
    .innerJoin(userTable, eq(submissions.userId, userTable.id))
    .where(inArray(submissions.questionId, qIds))
    .orderBy(asc(submissions.submittedAt))

  const subIds = subRows.map((s) => s.submissionId)
  const answerRows =
    subIds.length > 0
      ? await db
          .select()
          .from(submissionAnswers)
          .where(inArray(submissionAnswers.submissionId, subIds))
          .orderBy(asc(submissionAnswers.answerIndex))
      : []

  const ansIds = answerRows.map((a) => a.id)
  const evalRows =
    ansIds.length > 0
      ? await db
          .select()
          .from(answerEvaluations)
          .where(inArray(answerEvaluations.submissionAnswerId, ansIds))
      : []

  const evalMap = new Map(evalRows.map((e) => [e.submissionAnswerId, e]))
  const submissionsByQuestionId = groupBy(subRows, 'questionId')
  const answersBySubmissionId = groupBy(answerRows, 'submissionId')

  return {
    items: openEnded.map((q) => ({
      questionId: q.id,
      content: q.content,
      pointsPerCorrect: q.pointsPerCorrect,
      status: q.status,
      publishedAtMs: q.publishedAt?.getTime() ?? null,
      submissions: (submissionsByQuestionId.get(q.id) ?? []).map((s) => ({
        submissionId: s.submissionId,
        userId: s.userId,
        username: s.username,
        name: s.name,
        evaluationStatus: s.evaluationStatus,
        submittedAtMs: s.submittedAt.getTime(),
        answers: (answersBySubmissionId.get(s.submissionId) ?? []).map(
          (a) => {
            const ev = evalMap.get(a.id)
            return {
              id: a.id,
              answerIndex: a.answerIndex,
              textValue: a.textValue ?? '',
              isCorrect: ev ? ev.isCorrect : null,
              pointsAwarded: ev ? ev.pointsAwarded : null,
            }
          },
        ),
      })),
    })),
    page: pagination.page,
    pageSize: pagination.pageSize,
    total: Number(total ?? 0),
  }
}

export async function saveSubmissionEvaluation(
  params: {
    evaluatorId: string
    data: EvaluateSubmissionInput
  },
  db: Database = getDb(),
) {
  const now = new Date()
  const [sub] = await db
    .select()
    .from(submissions)
    .where(eq(submissions.id, params.data.submissionId))
    .limit(1)

  if (!sub) throw new Error('التسليم غير موجود')

  const [question] = await db
    .select({ type: questions.type, status: questions.status })
    .from(questions)
    .where(eq(questions.id, sub.questionId))
    .limit(1)
  if (!question || question.type !== 'open_ended') {
    throw new Error('التقييم اليدوي متاح للأسئلة المفتوحة فقط')
  }
  if (question.status !== 'evaluating' && question.status !== 'completed') {
    throw new Error('السؤال غير متاح للتقييم حالياً')
  }
  const questionWasCompleted = question.status === 'completed'

  const answers = await db
    .select({ id: submissionAnswers.id })
    .from(submissionAnswers)
    .where(eq(submissionAnswers.submissionId, sub.id))
  const answerIds = new Set(answers.map((answer) => answer.id))
  const markedIds = new Set(
    params.data.marks.map((mark) => mark.submissionAnswerId),
  )
  if (
    markedIds.size !== params.data.marks.length ||
    markedIds.size !== answerIds.size ||
    params.data.marks.some((mark) => !answerIds.has(mark.submissionAnswerId))
  ) {
    throw new Error('يجب تقييم كل إجابات التسليم مرة واحدة فقط')
  }

  const totalPoints = params.data.marks.reduce(
    (total, mark) => total + mark.pointsAwarded,
    0,
  )
  const pendingSubmissions = db
    .select({ id: submissions.id })
    .from(submissions)
    .where(
      and(
        eq(submissions.questionId, sub.questionId),
        eq(submissions.evaluationStatus, 'pending'),
      ),
    )
  const eventNow = now.getTime()
  const statements: BatchItem<'sqlite'>[] = params.data.marks.map((mark) =>
    db
      .insert(answerEvaluations)
      .values({
        id: crypto.randomUUID(),
        submissionAnswerId: mark.submissionAnswerId,
        evaluatorId: params.evaluatorId,
        isCorrect: mark.isCorrect,
        pointsAwarded: mark.pointsAwarded,
        evaluatedAt: now,
      })
      .onConflictDoUpdate({
        target: answerEvaluations.submissionAnswerId,
        set: {
          evaluatorId: params.evaluatorId,
          isCorrect: mark.isCorrect,
          pointsAwarded: mark.pointsAwarded,
          evaluatedAt: now,
        },
      }),
  )
  statements.push(
    db
      .update(submissions)
      .set({ evaluationStatus: 'completed', updatedAt: now })
      .where(
        and(
          eq(submissions.id, sub.id),
          eq(submissions.evaluationStatus, 'pending'),
        ),
      ),
    db
      .insert(scores)
      .values({
        id: crypto.randomUUID(),
        questionId: sub.questionId,
        userId: sub.userId,
        points: totalPoints,
        isFinalized: true,
        awardedAt: sub.submittedAt,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [scores.questionId, scores.userId],
        set: {
          points: totalPoints,
          isFinalized: true,
          updatedAt: now,
        },
      }),
    db
      .insert(realtimeOutbox)
      .select(
        db
          .select({
            id: sql<string>`${`submission-evaluated:${sub.id}`}`.as('id'),
            eventType: sql<'submission:evaluated'>`'submission:evaluated'`.as(
              'event_type',
            ),
            payload: sql<string>`${JSON.stringify({
              questionId: sub.questionId,
              userId: sub.userId,
              totalPoints,
            })}`.as('payload'),
            attempts: sql<number>`0`.as('attempts'),
            nextAttemptAt: sql<number>`${eventNow}`.as('next_attempt_at'),
            lockedUntil: sql<null>`NULL`.as('locked_until'),
            lastError: sql<null>`NULL`.as('last_error'),
            createdAt: sql<number>`${eventNow}`.as('created_at'),
          })
          .from(submissions)
          .where(
            and(
              eq(submissions.id, sub.id),
              eq(submissions.evaluationStatus, 'completed'),
            ),
          ),
      )
      .onConflictDoNothing(),
    db
      .update(questions)
      .set({ status: 'completed', updatedAt: now })
      .where(
        and(
          eq(questions.id, sub.questionId),
          eq(questions.status, 'evaluating'),
          notExists(pendingSubmissions),
        ),
      ),
  )

  if (!questionWasCompleted) {
    statements.push(
      db
        .insert(realtimeOutbox)
        .select(
          db
            .select({
              id: sql<string>`${`evaluation:${sub.questionId}`}`.as('id'),
              eventType: sql<'evaluation:completed'>`'evaluation:completed'`.as(
                'event_type',
              ),
              payload: sql<string>`${JSON.stringify({
                questionId: sub.questionId,
              })}`.as('payload'),
              attempts: sql<number>`0`.as('attempts'),
              nextAttemptAt: sql<number>`${eventNow}`.as('next_attempt_at'),
              lockedUntil: sql<null>`NULL`.as('locked_until'),
              lastError: sql<null>`NULL`.as('last_error'),
              createdAt: sql<number>`${eventNow}`.as('created_at'),
            })
            .from(questions)
            .where(
              and(
                eq(questions.id, sub.questionId),
                eq(questions.status, 'completed'),
              ),
            ),
        )
        .onConflictDoNothing(),
    )
  }

  await executeD1Batch(db, statements)

  const [completedQuestion] = await db
    .select({ id: questions.id })
    .from(questions)
    .where(
      and(
        eq(questions.id, sub.questionId),
        eq(questions.status, 'completed'),
      ),
    )
    .limit(1)

  return {
    questionId: sub.questionId,
    submissionId: sub.id,
    totalPoints,
    questionCompleted: Boolean(completedQuestion),
    questionJustCompleted:
      !questionWasCompleted && Boolean(completedQuestion),
  }
}
