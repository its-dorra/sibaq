import {
  and,
  asc,
  desc,
  eq,
  gte,
  inArray,
  isNotNull,
  lt,
  or,
} from 'drizzle-orm'
import type {
  HistoryCursor,
  HistoryPaginationInput,
} from '#/schemas/history.schema'
import { getDb, type Database } from '#/server/db'
import {
  answerEvaluations,
  questionOptions,
  questions,
  scores,
  submissionAnswers,
  submissions,
  user as userTable,
} from '#/server/db/schema'
import { groupBy } from './group-by'
import { getCalendarDayBounds } from '#/server/utils/timezone'

type FormattedHistoryAnswer = {
  id: string
  text: string
  isCorrect: boolean | null
  pointsAwarded: number | null
}

function parseOrderedOptionIds(value: string | null): string[] {
  if (!value) return []

  try {
    const parsed: unknown = JSON.parse(value)
    return Array.isArray(parsed) &&
      parsed.every((id): id is string => typeof id === 'string')
      ? parsed
      : []
  } catch {
    return []
  }
}

function formatHistoryAnswer(
  answer: typeof submissionAnswers.$inferSelect,
  questionType: typeof questions.$inferSelect.type,
  optionsById: Map<string, typeof questionOptions.$inferSelect>,
  evaluationsByAnswerId: Map<
    string,
    typeof answerEvaluations.$inferSelect
  >,
): FormattedHistoryAnswer {
  if (questionType === 'open_ended') {
    const evaluation = evaluationsByAnswerId.get(answer.id)
    return {
      id: answer.id,
      text: answer.textValue ?? '',
      isCorrect: evaluation?.isCorrect ?? null,
      pointsAwarded: evaluation?.pointsAwarded ?? null,
    }
  }

  if (questionType === 'mcq') {
    const option = answer.selectedOptionId
      ? optionsById.get(answer.selectedOptionId)
      : undefined
    return {
      id: answer.id,
      text: option?.text ?? 'خيار محذوف',
      isCorrect: option?.isCorrect ?? null,
      pointsAwarded: null,
    }
  }

  const text = parseOrderedOptionIds(answer.orderedOptionIdsJson)
    .map((optionId) => optionsById.get(optionId)?.text)
    .filter((label): label is string => Boolean(label))
    .join(' ← ')

  return {
    id: answer.id,
    text,
    isCorrect: null,
    pointsAwarded: null,
  }
}

async function getHistoryQuestionPage(
  pagination: HistoryPaginationInput,
  db: Database,
) {
  const cursor = pagination.cursor
  const dateBounds = pagination.date
    ? getCalendarDayBounds(pagination.date)
    : null
  const whereClause = and(
    inArray(questions.status, [
      'closed',
      'evaluating',
      'completed',
      'cancelled',
    ]),
    isNotNull(questions.publishedAt),
    dateBounds
      ? gte(questions.publishedAt, new Date(dateBounds.startMs))
      : undefined,
    dateBounds
      ? lt(questions.publishedAt, new Date(dateBounds.endMs))
      : undefined,
    cursor
      ? or(
          lt(questions.publishedAt, new Date(cursor.publishedAtMs)),
          and(
            eq(questions.publishedAt, new Date(cursor.publishedAtMs)),
            lt(questions.id, cursor.questionId),
          ),
        )
      : undefined,
  )
  const fetchedRows = await db
    .select()
    .from(questions)
    .where(whereClause)
    .orderBy(desc(questions.publishedAt), desc(questions.id))
    .limit(pagination.pageSize + 1)

  const hasMore = fetchedRows.length > pagination.pageSize
  const questionRows = fetchedRows.slice(0, pagination.pageSize)
  const lastQuestion = questionRows.at(-1)
  const nextCursor: HistoryCursor | null =
    hasMore && lastQuestion?.publishedAt
      ? {
          publishedAtMs: lastQuestion.publishedAt.getTime(),
          questionId: lastQuestion.id,
        }
      : null

  return { questionRows, nextCursor }
}

export async function queryPlayerHistory(
  userId: string,
  pagination: HistoryPaginationInput = { cursor: null, pageSize: 10 },
  db: Database = getDb(),
) {
  const { questionRows, nextCursor } = await getHistoryQuestionPage(
    pagination,
    db,
  )

  if (questionRows.length === 0) {
    return {
      items: [],
      nextCursor: null,
    }
  }

  const qIds = questionRows.map((q) => q.id)
  const [optionRows, mySubs, scoreRows] = await Promise.all([
    db
      .select()
      .from(questionOptions)
      .where(inArray(questionOptions.questionId, qIds))
      .orderBy(asc(questionOptions.displayOrder)),
    db
      .select()
      .from(submissions)
      .where(
        and(eq(submissions.userId, userId), inArray(submissions.questionId, qIds)),
      ),
    db
      .select()
      .from(scores)
      .where(and(eq(scores.userId, userId), inArray(scores.questionId, qIds))),
  ])

  const optionMap = new Map(optionRows.map((o) => [o.id, o]))
  const scoreMap = new Map(scoreRows.map((s) => [s.questionId, s]))
  const submissionsByQuestionId = groupBy(mySubs, 'questionId')

  const subIds = mySubs.map((s) => s.id)
  const answerRows =
    subIds.length > 0
      ? await db
          .select()
          .from(submissionAnswers)
          .where(inArray(submissionAnswers.submissionId, subIds))
          .orderBy(asc(submissionAnswers.answerIndex))
      : []
  const answersBySubmissionId = groupBy(answerRows, 'submissionId')

  const ansIds = answerRows.map((a) => a.id)
  const evalRows =
    ansIds.length > 0
      ? await db
          .select()
          .from(answerEvaluations)
          .where(inArray(answerEvaluations.submissionAnswerId, ansIds))
      : []
  const evalMap = new Map(evalRows.map((e) => [e.submissionAnswerId, e]))

  return {
    items: questionRows.map((q) => {
      const sub = submissionsByQuestionId.get(q.id)?.[0]
      const score = scoreMap.get(q.id)

      if (!sub) {
        return {
          questionId: q.id,
          type: q.type,
          status: q.status,
          content: q.content,
          publishedAtMs: q.publishedAt?.getTime() ?? null,
          submission: null,
        }
      }

      const formattedAnswers = (answersBySubmissionId.get(sub.id) ?? []).map(
        (answer) => formatHistoryAnswer(answer, q.type, optionMap, evalMap),
      )

      return {
        questionId: q.id,
        type: q.type,
        status: q.status,
        content: q.content,
        publishedAtMs: q.publishedAt?.getTime() ?? null,
        submission: {
          id: sub.id,
          evaluationStatus: sub.evaluationStatus,
          submittedAtMs: sub.submittedAt.getTime(),
          pointsEarned: score?.isFinalized ? score.points : null,
          answers: formattedAnswers,
        },
      }
    }),
    nextCursor,
  }
}

export async function queryPlayerAutoGradedResult(
  questionId: string,
  userId: string,
  db: Database = getDb(),
) {
  const [question] = await db
    .select()
    .from(questions)
    .where(eq(questions.id, questionId))
    .limit(1)

  if (
    !question ||
    question.status !== 'completed' ||
    (question.type !== 'mcq' && question.type !== 'reranking')
  ) {
    return null
  }

  const [submission] = await db
    .select({
      id: submissions.id,
      evaluationStatus: submissions.evaluationStatus,
    })
    .from(submissions)
    .where(
      and(
        eq(submissions.questionId, questionId),
        eq(submissions.userId, userId),
      ),
    )
    .limit(1)
  if (!submission || submission.evaluationStatus !== 'completed') return null

  const [optionRows, answerRows, scoreRows] = await Promise.all([
    db
      .select()
      .from(questionOptions)
      .where(eq(questionOptions.questionId, questionId))
      .orderBy(asc(questionOptions.displayOrder)),
    db
      .select()
      .from(submissionAnswers)
      .where(eq(submissionAnswers.submissionId, submission.id))
      .orderBy(asc(submissionAnswers.answerIndex)),
    db
      .select()
      .from(scores)
      .where(
        and(eq(scores.questionId, questionId), eq(scores.userId, userId)),
      ),
  ])
  const score = scoreRows[0]
  const pointsEarned = score?.isFinalized ? score.points : null

  if (question.type === 'mcq') {
    const selectedOptionIds = new Set(
      answerRows.flatMap((answer) =>
        answer.selectedOptionId ? [answer.selectedOptionId] : [],
      ),
    )
    return {
      questionId,
      content: question.content,
      type: 'mcq' as const,
      pointsEarned,
      options: optionRows.map((option) => ({
        id: option.id,
        text: option.text,
        isCorrect: option.isCorrect,
        wasSelected: selectedOptionIds.has(option.id),
      })),
    }
  }

  const submittedOrder = parseOrderedOptionIds(
    answerRows[0]?.orderedOptionIdsJson ?? null,
  )
  const submittedPositionByOptionId = new Map(
    submittedOrder.map((optionId, index) => [optionId, index + 1]),
  )
  const correctOrder = [...optionRows]
    .sort(
      (a, b) =>
        (a.correctRank ?? a.displayOrder) -
        (b.correctRank ?? b.displayOrder),
    )
    .map((option) => option.id)
  const correctPositionByOptionId = new Map(
    correctOrder.map((optionId, index) => [optionId, index + 1]),
  )

  return {
    questionId,
    content: question.content,
    type: 'reranking' as const,
    pointsEarned,
    options: submittedOrder.flatMap((optionId) => {
      const option = optionRows.find((candidate) => candidate.id === optionId)
      const submittedPosition = submittedPositionByOptionId.get(optionId)
      const correctPosition = correctPositionByOptionId.get(optionId)
      if (!option || submittedPosition === undefined || correctPosition === undefined) {
        return []
      }
      return [{
        id: option.id,
        text: option.text,
        submittedPosition,
        correctPosition,
        isCorrect: submittedPosition === correctPosition,
      }]
    }),
  }
}

export async function queryManagerHistory(
  pagination: HistoryPaginationInput = { cursor: null, pageSize: 10 },
  db: Database = getDb(),
) {
  const { questionRows, nextCursor } = await getHistoryQuestionPage(
    pagination,
    db,
  )

  if (questionRows.length === 0) {
    return {
      items: [],
      nextCursor: null,
    }
  }

  const questionIds = questionRows.map((question) => question.id)
  const [optionRows, submissionRows] = await Promise.all([
    db
      .select()
      .from(questionOptions)
      .where(inArray(questionOptions.questionId, questionIds))
      .orderBy(asc(questionOptions.displayOrder)),
    db
      .select({
        id: submissions.id,
        questionId: submissions.questionId,
        userId: submissions.userId,
        username: userTable.username,
        name: userTable.name,
        evaluationStatus: submissions.evaluationStatus,
        submittedAt: submissions.submittedAt,
      })
      .from(submissions)
      .innerJoin(userTable, eq(submissions.userId, userTable.id))
      .where(inArray(submissions.questionId, questionIds))
      .orderBy(asc(submissions.submittedAt)),
  ])

  const submissionIds = submissionRows.map((submission) => submission.id)
  const answerRows =
    submissionIds.length > 0
      ? await db
          .select()
          .from(submissionAnswers)
          .where(inArray(submissionAnswers.submissionId, submissionIds))
          .orderBy(asc(submissionAnswers.answerIndex))
      : []
  const answerIds = answerRows.map((answer) => answer.id)
  const [evaluationRows, scoreRows] = await Promise.all([
    answerIds.length > 0
      ? db
          .select()
          .from(answerEvaluations)
          .where(inArray(answerEvaluations.submissionAnswerId, answerIds))
      : Promise.resolve([]),
    db.select().from(scores).where(inArray(scores.questionId, questionIds)),
  ])

  const optionMap = new Map(optionRows.map((option) => [option.id, option]))
  const evaluationMap = new Map(
    evaluationRows.map((evaluation) => [
      evaluation.submissionAnswerId,
      evaluation,
    ]),
  )
  const scoreMap = new Map(
    scoreRows.map((score) => [`${score.questionId}:${score.userId}`, score]),
  )
  const submissionsByQuestionId = groupBy(submissionRows, 'questionId')
  const answersBySubmissionId = groupBy(answerRows, 'submissionId')

  return {
    items: questionRows.map((question) => ({
      questionId: question.id,
      type: question.type,
      status: question.status,
      content: question.content,
      publishedAtMs: question.publishedAt?.getTime() ?? null,
      submissions: (submissionsByQuestionId.get(question.id) ?? []).map(
        (submission) => {
          const score = scoreMap.get(
            `${question.id}:${submission.userId}`,
          )
          return {
            id: submission.id,
            username: submission.username,
            name: submission.name,
            evaluationStatus: submission.evaluationStatus,
            submittedAtMs: submission.submittedAt.getTime(),
            pointsEarned: score?.isFinalized ? score.points : null,
            answers: (answersBySubmissionId.get(submission.id) ?? []).map(
              (answer) =>
                formatHistoryAnswer(
                  answer,
                  question.type,
                  optionMap,
                  evaluationMap,
                ),
            ),
          }
        },
      ),
    })),
    nextCursor,
  }
}

export async function queryManagerQuestionResults(
  questionId: string,
  db: Database = getDb(),
) {
  const [subRows, scoreRows] = await Promise.all([
    db
      .select({
        submissionId: submissions.id,
        userId: submissions.userId,
        username: userTable.username,
        name: userTable.name,
        evaluationStatus: submissions.evaluationStatus,
        submittedAt: submissions.submittedAt,
      })
      .from(submissions)
      .innerJoin(userTable, eq(submissions.userId, userTable.id))
      .where(eq(submissions.questionId, questionId)),
    db.select().from(scores).where(eq(scores.questionId, questionId)),
  ])

  const scoreMap = new Map(
    scoreRows.map((score) => [
      score.userId,
      score.isFinalized ? score.points : null,
    ]),
  )

  return subRows.map((s) => ({
    ...s,
    submittedAtMs: s.submittedAt.getTime(),
    points: scoreMap.get(s.userId) ?? null,
  }))
}
