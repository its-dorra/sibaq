import { and, asc, count, desc, eq, exists, inArray, isNull, ne, sql } from 'drizzle-orm'
import type { BatchItem } from 'drizzle-orm/batch'
import type { ActiveQuestionDTO } from '#/schemas/competition.schema'
import { derangeRerankingOptions } from '#/server/scoring/reranking'
import type { PaginationInput } from '#/schemas/pagination.schema'
import type {
  CreateQuestionInput,
  ManagerQuestionGroup,
  UpdateQuestionInput,
} from '#/schemas/question.schema'
import { executeD1Batch, getDb, type Database } from '#/server/db'
import {
  competitions,
  mediaFiles,
  questionMedia,
  questionOptions,
  questions,
  realtimeOutbox,
  scores,
  submissions,
  user as userTable,
} from '#/server/db/schema'
import { groupBy } from './group-by'

function createQuestionOptionRows(
  questionId: string,
  type: CreateQuestionInput['type'],
  options: CreateQuestionInput['options'],
) {
  return options.map((option, index) => ({
    id: crypto.randomUUID(),
    questionId,
    text: option.text,
    displayOrder: index,
    isCorrect: type === 'mcq' ? option.isCorrect : false,
    correctRank:
      type === 'reranking' ? (option.correctRank ?? index + 1) : null,
  }))
}

function createQuestionMediaRows(
  questionId: string,
  mediaFileIds: CreateQuestionInput['mediaFileIds'],
) {
  return mediaFileIds.map((mediaFileId, index) => ({
    id: crypto.randomUUID(),
    questionId,
    mediaFileId,
    displayOrder: index,
  }))
}

async function ensureMainCompetition(db: Database) {
  const [comp] = await db
    .select()
    .from(competitions)
    .where(eq(competitions.id, 'main'))
    .limit(1)
  if (!comp) {
    const now = new Date()
    await db.insert(competitions).values({
      id: 'main',
      title: 'مسابقة سباق',
      status: 'active',
      createdAt: now,
      updatedAt: now,
    })
  }
}

export async function listManagerQuestions(
  pagination: PaginationInput & { group?: ManagerQuestionGroup } = {
    page: 1,
    pageSize: 10,
    group: 'drafts',
  },
  db: Database = getDb(),
) {
  const offset = (pagination.page - 1) * pagination.pageSize
  const group = pagination.group ?? 'drafts'
  const groupFilter =
    group === 'drafts'
      ? eq(questions.status, 'draft')
      : ne(questions.status, 'draft')
  const [countRows, draftCountRows, roundCountRows, activeRows] =
    await Promise.all([
      db.select({ total: count() }).from(questions).where(groupFilter),
      db
        .select({ total: count() })
        .from(questions)
        .where(eq(questions.status, 'draft')),
      db
        .select({ total: count() })
        .from(questions)
        .where(ne(questions.status, 'draft')),
      db
        .select({ id: questions.id })
        .from(questions)
        .where(eq(questions.status, 'active'))
        .limit(1),
    ])
  const total = countRows[0]?.total ?? 0
  const draftCount = Number(draftCountRows[0]?.total ?? 0)
  const roundCount = Number(roundCountRows[0]?.total ?? 0)
  const activeQuestionId = activeRows[0]?.id ?? null

  const rows = await db
    .select()
    .from(questions)
    .where(groupFilter)
    .orderBy(desc(questions.createdAt))
    .limit(pagination.pageSize)
    .offset(offset)

  if (rows.length === 0) {
    return {
      items: [],
      page: pagination.page,
      pageSize: pagination.pageSize,
      total: Number(total),
      draftCount,
      roundCount,
      activeQuestionId,
    }
  }

  const questionIds = rows.map((q) => q.id)
  const [optionRows, mediaLinks] = await Promise.all([
    db
      .select()
      .from(questionOptions)
      .where(inArray(questionOptions.questionId, questionIds))
      .orderBy(asc(questionOptions.displayOrder)),
    db
      .select({
        id: questionMedia.id,
        questionId: questionMedia.questionId,
        mediaFileId: mediaFiles.id,
        mediaType: mediaFiles.mediaType,
        fileName: mediaFiles.fileName,
        mimeType: mediaFiles.mimeType,
        displayOrder: questionMedia.displayOrder,
      })
      .from(questionMedia)
      .innerJoin(mediaFiles, eq(questionMedia.mediaFileId, mediaFiles.id))
      .where(inArray(questionMedia.questionId, questionIds))
      .orderBy(asc(questionMedia.displayOrder)),
  ])
  const optionsByQuestionId = groupBy(optionRows, 'questionId')
  const mediaByQuestionId = groupBy(mediaLinks, 'questionId')

  return {
    items: rows.map((q) => ({
      id: q.id,
      type: q.type,
      status: q.status,
      content: q.content,
      timeLimitSeconds: q.timeLimitSeconds,
      requiredAnswersCount: q.requiredAnswersCount,
      allowMultipleCorrect: q.allowMultipleCorrect,
      pointsPerCorrect: q.pointsPerCorrect,
      rerankScoringMethod: q.rerankScoringMethod,
      rerankMaxPoints: q.rerankMaxPoints,
      publishedAtMs: q.publishedAt?.getTime() ?? null,
      deadlineAtMs: q.deadlineAt?.getTime() ?? null,
      closedAtMs: q.closedAt?.getTime() ?? null,
      createdAtMs: q.createdAt.getTime(),
      options: (optionsByQuestionId.get(q.id) ?? []).map((o) => ({
        id: o.id,
        text: o.text,
        displayOrder: o.displayOrder,
        isCorrect: o.isCorrect,
        correctRank: o.correctRank,
      })),
      media: (mediaByQuestionId.get(q.id) ?? []).map((m) => ({
        id: m.id,
        mediaFileId: m.mediaFileId,
        mediaType: m.mediaType,
        fileName: m.fileName,
        mimeType: m.mimeType,
      })),
    })),
    page: pagination.page,
    pageSize: pagination.pageSize,
    total: Number(total),
    draftCount,
    roundCount,
    activeQuestionId,
  }
}

export async function insertDraftQuestion(
  data: CreateQuestionInput,
  db: Database = getDb(),
) {
  await ensureMainCompetition(db)

  const id = crypto.randomUUID()
  const now = new Date()

  const statements = [
    db.insert(questions).values({
      id,
      competitionId: 'main',
      type: data.type,
      status: 'draft',
      content: data.content,
      timeLimitSeconds: data.timeLimitSeconds,
      requiredAnswersCount: data.requiredAnswersCount,
      allowMultipleCorrect: data.allowMultipleCorrect,
      pointsPerCorrect: data.pointsPerCorrect,
      rerankScoringMethod: data.rerankScoringMethod,
      rerankMaxPoints: data.rerankMaxPoints,
      createdAt: now,
      updatedAt: now,
    }),
    ...(data.options.length > 0
      ? [
          db
            .insert(questionOptions)
            .values(createQuestionOptionRows(id, data.type, data.options)),
        ]
      : []),
    ...(data.mediaFileIds.length > 0
      ? [
          db
            .insert(questionMedia)
            .values(createQuestionMediaRows(id, data.mediaFileIds)),
        ]
      : []),
  ] as const
  await executeD1Batch(db, [...statements])

  return { id }
}

export async function updateDraftQuestionInDb(
  data: UpdateQuestionInput,
  db: Database = getDb(),
) {
  const now = new Date()
  const [existing] = await db
    .select({ status: questions.status })
    .from(questions)
    .where(eq(questions.id, data.id))
    .limit(1)

  if (!existing) throw new Error('السؤال غير موجود')
  if (existing.status !== 'draft') {
    throw new Error('لا يمكن تعديل سؤال بعد نشره')
  }

  const statements = [
    db
      .update(questions)
      .set({
        type: data.type,
        content: data.content,
        timeLimitSeconds: data.timeLimitSeconds,
        requiredAnswersCount: data.requiredAnswersCount,
        allowMultipleCorrect: data.allowMultipleCorrect,
        pointsPerCorrect: data.pointsPerCorrect,
        rerankScoringMethod: data.rerankScoringMethod,
        rerankMaxPoints: data.rerankMaxPoints,
        updatedAt: now,
      })
      .where(and(eq(questions.id, data.id), eq(questions.status, 'draft'))),
    db
      .delete(questionOptions)
      .where(eq(questionOptions.questionId, data.id)),
    ...(data.options.length > 0
      ? [
          db
            .insert(questionOptions)
            .values(createQuestionOptionRows(data.id, data.type, data.options)),
        ]
      : []),
    db.delete(questionMedia).where(eq(questionMedia.questionId, data.id)),
    ...(data.mediaFileIds.length > 0
      ? [
          db
            .insert(questionMedia)
            .values(createQuestionMediaRows(data.id, data.mediaFileIds)),
        ]
      : []),
  ] as const
  await executeD1Batch(db, [...statements])

  return { id: data.id }
}

export async function deleteQuestionInDb(
  questionId: string,
  db: Database = getDb(),
) {
  const [existing] = await db
    .select({ status: questions.status })
    .from(questions)
    .where(eq(questions.id, questionId))
    .limit(1)

  if (!existing) throw new Error('السؤال غير موجود')
  if (existing.status === 'active') {
    throw new Error('يجب إنهاء السؤال قبل حذفه')
  }

  const now = new Date()
  const statements: BatchItem<'sqlite'>[] = []
  if (existing.status !== 'draft') {
    statements.push(
      db
        .insert(realtimeOutbox)
        .values({
          id: `question-score-revoked:${questionId}:deleted`,
          eventType: 'question:score-revoked',
          payload: JSON.stringify({ questionId, reason: 'deleted' }),
          attempts: 0,
          nextAttemptAt: now,
          lockedUntil: null,
          lastError: null,
          createdAt: now,
        })
        .onConflictDoNothing(),
    )
  }
  statements.push(
    db.delete(scores).where(eq(scores.questionId, questionId)),
    db
      .delete(questions)
      .where(
        and(
          eq(questions.id, questionId),
          eq(questions.status, existing.status),
        ),
      ),
  )
  await executeD1Batch(db, statements)

  const [remaining] = await db
    .select({ id: questions.id })
    .from(questions)
    .where(eq(questions.id, questionId))
    .limit(1)
  if (remaining) throw new Error('تعذّر حذف السؤال')

  return {
    deleted: true,
    realtimeEventId:
      existing.status === 'draft'
        ? null
        : `question-score-revoked:${questionId}:deleted`,
  }
}

export async function activateQuestionInDb(
  questionId: string,
  db: Database = getDb(),
): Promise<ActiveQuestionDTO> {
  const [active] = await db
    .select({ id: questions.id })
    .from(questions)
    .where(eq(questions.status, 'active'))
    .limit(1)

  if (active) {
    throw new Error('يوجد سؤال نشط حالياً. أغلقه أولاً قبل نشر سؤال جديد')
  }

  const [question] = await db
    .select()
    .from(questions)
    .where(eq(questions.id, questionId))
    .limit(1)

  if (!question) throw new Error('السؤال غير موجود')
  if (question.status !== 'draft') {
    throw new Error('يمكن نشر الأسئلة المحفوظة كمسودة فقط')
  }

  const [options, mediaLinks] = await Promise.all([
    db
      .select()
      .from(questionOptions)
      .where(eq(questionOptions.questionId, question.id))
      .orderBy(asc(questionOptions.displayOrder)),
    db
      .select({
        id: questionMedia.id,
        mediaFileId: mediaFiles.id,
        mediaType: mediaFiles.mediaType,
        fileName: mediaFiles.fileName,
        mimeType: mediaFiles.mimeType,
      })
      .from(questionMedia)
      .innerJoin(mediaFiles, eq(questionMedia.mediaFileId, mediaFiles.id))
      .where(eq(questionMedia.questionId, question.id))
      .orderBy(asc(questionMedia.displayOrder)),
  ])

  const nowMs = Date.now()
  const deadlineMs = nowMs + question.timeLimitSeconds * 1000
  const now = new Date(nowMs)
  const deadline = new Date(deadlineMs)
  const activeQuestion: ActiveQuestionDTO = {
    id: question.id,
    type: question.type,
    status: 'active',
    content: question.content,
    timeLimitSeconds: question.timeLimitSeconds,
    requiredAnswersCount: question.requiredAnswersCount,
    allowMultipleCorrect: question.allowMultipleCorrect,
    pointsPerCorrect: question.pointsPerCorrect,
    rerankScoringMethod: question.rerankScoringMethod,
    rerankMaxPoints: question.rerankMaxPoints,
    publishedAtMs: nowMs,
    deadlineAtMs: deadlineMs,
    options:
      question.type === 'reranking'
        ? derangeRerankingOptions(options).map((option, index) => ({
            id: option.id,
            text: option.text,
            displayOrder: index,
          }))
        : options.map((option) => ({
            id: option.id,
            text: option.text,
            displayOrder: option.displayOrder,
          })),
    media: mediaLinks,
  }

  const draftQuestion = db
    .select({ id: questions.id })
    .from(questions)
    .where(
      and(eq(questions.id, question.id), eq(questions.status, 'draft')),
    )
  const activeCompetition = db
    .select({ id: competitions.id })
    .from(competitions)
    .where(
      and(
        eq(competitions.id, 'main'),
        eq(competitions.activeQuestionId, question.id),
      ),
    )
  const eventNow = now.getTime()
  const statements: BatchItem<'sqlite'>[] = [
    db
      .update(competitions)
      .set({
        status: 'active',
        activeQuestionId: question.id,
        updatedAt: now,
      })
      .where(
        and(
          eq(competitions.id, 'main'),
          isNull(competitions.activeQuestionId),
          exists(draftQuestion),
        ),
      ),
    db
      .update(questions)
      .set({
        status: 'active',
        publishedAt: now,
        deadlineAt: deadline,
        updatedAt: now,
      })
      .where(
        and(
          eq(questions.id, question.id),
          eq(questions.status, 'draft'),
          exists(activeCompetition),
        ),
      ),
    db
      .insert(realtimeOutbox)
      .select(
        db
          .select({
            id: sql<string>`${`question-published:${question.id}`}`.as('id'),
            eventType: sql<'question:published'>`'question:published'`.as(
              'event_type',
            ),
            payload: sql<string>`${JSON.stringify(activeQuestion)}`.as('payload'),
            attempts: sql<number>`0`.as('attempts'),
            nextAttemptAt: sql<number>`${eventNow}`.as('next_attempt_at'),
            lockedUntil: sql<null>`NULL`.as('locked_until'),
            lastError: sql<null>`NULL`.as('last_error'),
            createdAt: sql<number>`${eventNow}`.as('created_at'),
          })
          .from(questions)
          .where(
            and(
              eq(questions.id, question.id),
              eq(questions.status, 'active'),
              eq(questions.publishedAt, now),
            ),
          ),
      )
      .onConflictDoNothing(),
  ]
  await executeD1Batch(db, statements)

  const [activated] = await db
    .select({
      status: questions.status,
      publishedAt: questions.publishedAt,
      activeQuestionId: competitions.activeQuestionId,
    })
    .from(questions)
    .innerJoin(competitions, eq(competitions.id, questions.competitionId))
    .where(eq(questions.id, question.id))
    .limit(1)
  if (
    activated?.status !== 'active' ||
    activated.activeQuestionId !== question.id ||
    activated.publishedAt?.getTime() !== nowMs
  ) {
    const [currentActiveQuestion] = await db
      .select({ id: questions.id })
      .from(questions)
      .where(eq(questions.status, 'active'))
      .limit(1)
    if (currentActiveQuestion) {
      throw new Error('يوجد سؤال نشط حالياً. أغلقه أولاً قبل نشر سؤال جديد')
    }
    throw new Error('تعذّر نشر السؤال. حدّث الصفحة ثم حاول مرة أخرى')
  }

  return activeQuestion
}

export async function closeQuestionInDb(
  params: {
    questionId: string
    reason: 'cancelled' | 'manual' | 'expired'
    now?: Date
  },
  db: Database = getDb(),
) {
  const now = params.now ?? new Date()

  const [question] = await db
    .select({ type: questions.type, status: questions.status })
    .from(questions)
    .where(eq(questions.id, params.questionId))
    .limit(1)

  if (!question) throw new Error('السؤال غير موجود')
  if (params.reason !== 'cancelled' && question.status !== 'active') {
    return {
      status: question.status,
      changed: false,
      pendingSubmissionsCount: 0,
    }
  }
  if (question.status === 'cancelled') {
    return {
      status: question.status,
      changed: false,
      pendingSubmissionsCount: 0,
    }
  }
  if (params.reason === 'cancelled' && question.status === 'draft') {
    throw new Error('لا يمكن إلغاء سؤال لم يُنشر')
  }

  let status: 'cancelled' | 'completed' | 'evaluating'
  let pendingSubmissionsCount = 0
  if (params.reason === 'cancelled') {
    status = 'cancelled'
  } else if (question.type === 'open_ended') {
    const [pending] = await db
      .select({ total: count() })
      .from(submissions)
      .where(
        and(
          eq(submissions.questionId, params.questionId),
          eq(submissions.evaluationStatus, 'pending'),
        ),
      )
    pendingSubmissionsCount = Number(pending?.total ?? 0)
    status = pendingSubmissionsCount > 0 ? 'evaluating' : 'completed'
  } else {
    status = 'completed'
  }

  const isClosingQuestion = db
    .select({ id: questions.id })
    .from(questions)
    .where(
      and(
        eq(questions.id, params.questionId),
        eq(questions.status, 'cancelled'),
        eq(questions.closedAt, now),
      ),
    )
  const statements: BatchItem<'sqlite'>[] = [
    db
      .update(questions)
      .set({ status, closedAt: now, updatedAt: now })
      .where(
        and(
          eq(questions.id, params.questionId),
          eq(questions.status, question.status),
        ),
      ),
    ...(params.reason === 'cancelled'
      ? [
          db
            .update(scores)
            .set({ isFinalized: false, updatedAt: now })
            .where(
              and(
                eq(scores.questionId, params.questionId),
                exists(isClosingQuestion),
              ),
            ),
        ]
      : []),
    ...(params.reason === 'cancelled'
      ? [
          db
            .insert(realtimeOutbox)
            .select(
              db
                .select({
                  id: sql<string>`${`question-score-revoked:${params.questionId}:cancelled`}`.as(
                    'id',
                  ),
                  eventType: sql<'question:score-revoked'>`'question:score-revoked'`.as(
                    'event_type',
                  ),
                  payload: sql<string>`${JSON.stringify({
                    questionId: params.questionId,
                    reason: 'cancelled',
                  })}`.as('payload'),
                  attempts: sql<number>`0`.as('attempts'),
                  nextAttemptAt: sql<number>`${now.getTime()}`.as(
                    'next_attempt_at',
                  ),
                  lockedUntil: sql<null>`NULL`.as('locked_until'),
                  lastError: sql<null>`NULL`.as('last_error'),
                  createdAt: sql<number>`${now.getTime()}`.as('created_at'),
                })
                .from(questions)
                .where(
                  and(
                    eq(questions.id, params.questionId),
                    eq(questions.status, 'cancelled'),
                    eq(questions.closedAt, now),
                  ),
                ),
            )
            .onConflictDoNothing(),
        ]
      : []),
    db
      .update(competitions)
      .set({ activeQuestionId: null, updatedAt: now })
      .where(
        and(
          eq(competitions.id, 'main'),
          eq(competitions.activeQuestionId, params.questionId),
        ),
      ),
  ]
  await executeD1Batch(db, statements)

  const [closedQuestion] = await db
    .select({ status: questions.status, closedAt: questions.closedAt })
    .from(questions)
    .where(eq(questions.id, params.questionId))
    .limit(1)
  return {
    status: closedQuestion?.status ?? status,
    changed: closedQuestion?.closedAt?.getTime() === now.getTime(),
    pendingSubmissionsCount,
  }
}

export async function arePlayersSubmitted(
  questionId: string,
  playerIds: string[],
  db: Database = getDb(),
) {
  if (playerIds.length === 0) return false

  const [question] = await db
    .select({ status: questions.status })
    .from(questions)
    .where(eq(questions.id, questionId))
    .limit(1)
  if (question?.status !== 'active') return false

  const [players] = await db
    .select({ total: count() })
    .from(userTable)
    .where(
      and(
        inArray(userTable.id, playerIds),
        eq(userTable.role, 'player'),
        eq(userTable.isKicked, false),
      ),
    )
  const eligiblePlayers = Number(players?.total ?? 0)
  if (eligiblePlayers === 0) return false

  const [submissionsFromPlayers] = await db
    .select({ total: count() })
    .from(submissions)
    .innerJoin(userTable, eq(submissions.userId, userTable.id))
    .where(
      and(
        eq(submissions.questionId, questionId),
        inArray(submissions.userId, playerIds),
        eq(userTable.role, 'player'),
        eq(userTable.isKicked, false),
      ),
    )

  return Number(submissionsFromPlayers?.total ?? 0) >= eligiblePlayers
}
