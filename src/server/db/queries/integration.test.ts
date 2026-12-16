import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeEach, describe, expect, mock, test } from 'bun:test'
import { Database as BunSqlite } from 'bun:sqlite'
import { hashPassword, verifyPassword } from 'better-auth/crypto'
import { drizzle } from 'drizzle-orm/bun-sqlite'
import { eq, sql } from 'drizzle-orm'

mock.module('cloudflare:workers', () => ({ env: {} }))

import type { Database } from '#/server/db'
import * as schema from '#/server/db/schema'

const { findManagerAccount, promoteUserToManagerAndInitCompetition } =
  await import('./auth.queries')
const { listPendingEvaluations, saveSubmissionEvaluation } =
  await import('./evaluation.queries')
const {
  queryManagerHistory,
  queryManagerQuestionResults,
  queryPlayerAutoGradedResult,
  queryPlayerHistory,
} = await import('./history.queries')
const { kickPlayerInDb, listRegisteredPlayers, resetPlayerPasswordInDb } =
  await import('./player.queries')
const {
  activateQuestionInDb,
  arePlayersSubmitted,
  closeQuestionInDb,
  deleteQuestionInDb,
  insertDraftQuestion,
  listManagerQuestions,
  updateDraftQuestionInDb,
} = await import('./question.queries')
const { queryRankings } = await import('./ranking.queries')
const { submitPlayerAnswerInDb } = await import('./submission.queries')
const { finalizeSubmissionInD1 } = await import('./submission-finalize')
const { dispatchRealtimeOutbox } = await import('#/server/realtime/outbox')

const migrationSql = [
  '0000_adorable_captain_stacy.sql',
  '0001_realtime_outbox.sql',
  '0002_history_cursor_index.sql',
].map((file) =>
  readFileSync(join(process.cwd(), 'src/server/db/migrations', file), 'utf8'),
)

function createTestDb(): Database {
  const sqlite = new BunSqlite(':memory:')
  for (const migration of migrationSql) {
    for (const stmt of migration.split('--> statement-breakpoint')) {
      const trimmed = stmt.trim()
      if (trimmed) sqlite.exec(trimmed)
    }
  }
  const db = drizzle(sqlite, { schema }) as unknown as Database
  Object.defineProperty(db, 'batch', {
    value: async (queries: readonly unknown[]) => {
      sqlite.exec(
        'BEGIN',
      )
      try {
        const results = []
        for (const query of queries) {
          results.push(await query)
        }
        sqlite.exec('COMMIT')
        return results
      } catch (error) {
        sqlite.exec('ROLLBACK')
        throw error
      }
    },
  })
  return db
}

async function seedUser(
  db: Database,
  params: { id: string; username: string; name: string; role?: 'manager' | 'player' },
) {
  const now = new Date()
  await db.insert(schema.user).values({
    id: params.id,
    name: params.name,
    email: `${params.username}@sibaq.local`,
    emailVerified: false,
    username: params.username,
    role: params.role ?? 'player',
    isKicked: false,
    createdAt: now,
    updatedAt: now,
  })
}

describe('End-to-end DB & Business Logic Integration', () => {
  let db: Database

  beforeEach(() => {
    db = createTestDb()
  })

  test('manager promotion cannot assign a second manager', async () => {
    await seedUser(db, {
      id: 'm1',
      username: 'admin',
      name: 'المدير',
    })
    await seedUser(db, {
      id: 'm2',
      username: 'admin2',
      name: 'مدير آخر',
    })

    const promotions = await Promise.allSettled([
      promoteUserToManagerAndInitCompetition('m1', db),
      promoteUserToManagerAndInitCompetition('m2', db),
    ])
    expect(promotions.filter((result) => result.status === 'fulfilled')).toHaveLength(1)

    const managers = await db
      .select()
      .from(schema.user)
      .where(eq(schema.user.role, 'manager'))
    expect(managers).toHaveLength(1)
  })

  test('manager provisioning & player management (pagination + kick)', async () => {
    await seedUser(db, { id: 'm1', username: 'admin', name: 'المدير' })
    expect(await findManagerAccount(db)).toBe(false)

    await promoteUserToManagerAndInitCompetition('m1', db)
    expect(await findManagerAccount(db)).toBe(true)

    await seedUser(db, { id: 'p1', username: 'ali', name: 'علي' })
    await seedUser(db, { id: 'p2', username: 'omar', name: 'عمر' })
    await seedUser(db, { id: 'p3', username: 'zaid', name: 'زيد' })

    const page1 = await listRegisteredPlayers({ page: 1, pageSize: 2 }, db)
    expect(page1.total).toBe(3)
    expect(page1.items).toHaveLength(2)

    const page2 = await listRegisteredPlayers({ page: 2, pageSize: 2 }, db)
    expect(page2.items).toHaveLength(1)

    await db.insert(schema.session).values({
      id: 'sess-p2',
      token: 'tok-p2',
      userId: 'p2',
      expiresAt: new Date(Date.now() + 60_000),
      createdAt: new Date(),
      updatedAt: new Date(),
    })

    const kick = await kickPlayerInDb('p2', db)
    expect(kick.eventId?.startsWith('player-kicked:')).toBe(true)
    const [kicked] = await db
      .select()
      .from(schema.user)
      .where(eq(schema.user.id, 'p2'))
    expect(kicked.isKicked).toBe(true)

    const sessionsAfter = await db
      .select()
      .from(schema.session)
      .where(eq(schema.session.userId, 'p2'))
    expect(sessionsAfter).toHaveLength(0)

    const kickedUserIds: string[] = []
    await dispatchRealtimeOutbox(
      db,
      {
        publishQuestion: async () => {},
        markSubmitted: async () => {},
        notifySubmissionEvaluated: async () => {},
        notifyEvaluationCompleted: async () => {},
        notifyQuestionScoreRevoked: async () => {},
        kickPlayer: async (userId) => {
          kickedUserIds.push(userId)
        },
      },
      { eventId: kick.eventId ?? undefined },
    )
    expect(kickedUserIds[0]).toBe('p2')

    await expect(kickPlayerInDb('m1', db)).rejects.toThrow()
  })

  test('manager resets player password and invalidates existing sessions', async () => {
    await seedUser(db, { id: 'm1', username: 'admin', name: 'المدير' })
    await promoteUserToManagerAndInitCompetition('m1', db)
    await seedUser(db, { id: 'p1', username: 'ali', name: 'علي' })

    const oldHash = await hashPassword('oldpass123')
    const now = new Date()
    await db.insert(schema.account).values({
      id: 'acc-p1',
      accountId: 'p1',
      providerId: 'credential',
      userId: 'p1',
      password: oldHash,
      createdAt: now,
      updatedAt: now,
    })
    await db.insert(schema.session).values({
      id: 'sess-p1',
      token: 'tok-p1',
      userId: 'p1',
      expiresAt: new Date(Date.now() + 60_000),
      createdAt: now,
      updatedAt: now,
    })

    const newHash = await hashPassword('newpass123')
    await resetPlayerPasswordInDb('p1', newHash, db)

    const [updatedAccount] = await db
      .select({ password: schema.account.password })
      .from(schema.account)
      .where(eq(schema.account.userId, 'p1'))
    expect(updatedAccount.password).toBe(newHash)
    expect(
      await verifyPassword({ hash: updatedAccount.password!, password: 'newpass123' }),
    ).toBe(true)
    expect(
      await verifyPassword({ hash: updatedAccount.password!, password: 'oldpass123' }),
    ).toBe(false)

    const sessionsAfter = await db
      .select()
      .from(schema.session)
      .where(eq(schema.session.userId, 'p1'))
    expect(sessionsAfter).toHaveLength(0)

    await expect(resetPlayerPasswordInDb('m1', newHash, db)).rejects.toThrow()
    await expect(
      resetPlayerPasswordInDb('missing', newHash, db),
    ).rejects.toThrow()
  })

  test('question lifecycle: draft, edit, delete, publish, single-active guard', async () => {
    await seedUser(db, {
      id: 'm1',
      username: 'admin',
      name: 'المدير',
    })
    await promoteUserToManagerAndInitCompetition('m1', db)

    const q1 = await insertDraftQuestion(
      {
        type: 'mcq',
        content: 'اختر الإجابة الصحيحة',
        timeLimitSeconds: 60,
        requiredAnswersCount: 1,
        allowMultipleCorrect: false,
        pointsPerCorrect: 5,
        rerankScoringMethod: 'exact_position',
        rerankMaxPoints: 10,
        options: [
          { text: 'خيار ١', isCorrect: true },
          { text: 'خيار ٢', isCorrect: false },
        ],
        mediaFileIds: [],
      },
      db,
    )

    await updateDraftQuestionInDb(
      {
        id: q1.id,
        type: 'mcq',
        content: 'اختر الإجابة الصحيحة (معدل)',
        timeLimitSeconds: 90,
        requiredAnswersCount: 1,
        allowMultipleCorrect: false,
        pointsPerCorrect: 10,
        rerankScoringMethod: 'exact_position',
        rerankMaxPoints: 10,
        options: [
          { text: 'خيار ١', isCorrect: true },
          { text: 'خيار ٢', isCorrect: false },
        ],
        mediaFileIds: [],
      },
      db,
    )

    const q2 = await insertDraftQuestion(
      {
        type: 'open_ended',
        content: 'سؤال للحذف',
        timeLimitSeconds: 30,
        requiredAnswersCount: 1,
        allowMultipleCorrect: false,
        pointsPerCorrect: 5,
        rerankScoringMethod: 'exact_position',
        rerankMaxPoints: 10,
        options: [],
        mediaFileIds: [],
      },
      db,
    )
    await deleteQuestionInDb(q2.id, db)

    const list = await listManagerQuestions({ page: 1, pageSize: 10 }, db)
    expect(list.total).toBe(1)
    expect(list.items[0].content).toBe('اختر الإجابة الصحيحة (معدل)')

    const active = await activateQuestionInDb(q1.id, db)
    expect(active.status).toBe('active')

    // Cannot edit or delete after publishing
    await expect(
      deleteQuestionInDb(q1.id, db),
    ).rejects.toThrow()

    // Cannot publish another question while one is active
    const q3 = await insertDraftQuestion(
      {
        type: 'open_ended',
        content: 'سؤال ثانٍ',
        timeLimitSeconds: 30,
        requiredAnswersCount: 1,
        allowMultipleCorrect: false,
        pointsPerCorrect: 5,
        rerankScoringMethod: 'exact_position',
        rerankMaxPoints: 10,
        options: [],
        mediaFileIds: [],
      },
      db,
    )
    const pageWithActiveQuestion = await listManagerQuestions(
      { page: 1, pageSize: 1 },
      db,
    )
    expect(pageWithActiveQuestion.items[0].status).toBe('draft')
    expect(pageWithActiveQuestion.activeQuestionId).toBe(q1.id)

    const draftQuestions = await listManagerQuestions(
      { page: 1, pageSize: 10, group: 'drafts' },
      db,
    )
    const publishedRounds = await listManagerQuestions(
      { page: 1, pageSize: 10, group: 'rounds' },
      db,
    )
    expect(draftQuestions.items.map((question) => question.status)).toEqual([
      'draft',
    ])
    expect(draftQuestions.draftCount).toBe(1)
    expect(draftQuestions.roundCount).toBe(1)
    expect(publishedRounds.items.map((question) => question.status)).toEqual([
      'active',
    ])

    await expect(activateQuestionInDb(q3.id, db)).rejects.toThrow()
  })

  test('closing an unanswered open-ended question completes it', async () => {
    await seedUser(db, {
      id: 'm1',
      username: 'admin',
      name: 'المدير',
    })
    await promoteUserToManagerAndInitCompetition('m1', db)

    const q = await insertDraftQuestion(
      {
        type: 'open_ended',
        content: 'سؤال بلا إجابات',
        timeLimitSeconds: 30,
        requiredAnswersCount: 1,
        allowMultipleCorrect: false,
        pointsPerCorrect: 5,
        rerankScoringMethod: 'exact_position',
        rerankMaxPoints: 10,
        options: [],
        mediaFileIds: [],
      },
      db,
    )
    await activateQuestionInDb(q.id, db)

    const result = await closeQuestionInDb(
      { questionId: q.id, reason: 'expired' },
      db,
    )
    const [closedQuestion] = await db
      .select()
      .from(schema.questions)
      .where(eq(schema.questions.id, q.id))
    const [competition] = await db
      .select()
      .from(schema.competitions)
      .where(eq(schema.competitions.id, 'main'))

    expect(result).toMatchObject({ status: 'completed', changed: true })
    expect(closedQuestion.status).toBe('completed')
    expect(competition.activeQuestionId).toBeNull()
  })

  test('round ends when connected players submit, excluding offline and kicked players', async () => {
    await seedUser(db, { id: 'm1', username: 'admin', name: 'المدير' })
    await promoteUserToManagerAndInitCompetition('m1', db)
    await seedUser(db, { id: 'p1', username: 'ali', name: 'علي' })
    await seedUser(db, { id: 'p2', username: 'sara', name: 'سارة' })
    await seedUser(db, { id: 'p3', username: 'kicked', name: 'مطرود' })
    await seedUser(db, { id: 'p4', username: 'offline', name: 'غير متصل' })
    await db
      .update(schema.user)
      .set({ isKicked: true })
      .where(eq(schema.user.id, 'p3'))

    const q = await insertDraftQuestion(
      {
        type: 'mcq',
        content: 'اختر الإجابة الصحيحة',
        timeLimitSeconds: 60,
        requiredAnswersCount: 1,
        allowMultipleCorrect: false,
        pointsPerCorrect: 5,
        rerankScoringMethod: 'exact_position',
        rerankMaxPoints: 10,
        options: [
          { text: 'صحيح', isCorrect: true },
          { text: 'خاطئ', isCorrect: false },
        ],
        mediaFileIds: [],
      },
      db,
    )
    const active = await activateQuestionInDb(q.id, db)
    const [correctOption, wrongOption] = active.options

    expect(await arePlayersSubmitted(q.id, [], db)).toBe(false)
    expect(await arePlayersSubmitted(q.id, ['p1', 'p2'], db)).toBe(false)
    expect(
      await queryPlayerAutoGradedResult(q.id, 'p1', db),
    ).toBeNull()

    await submitPlayerAnswerInDb(
      {
        questionId: q.id,
        userId: 'p1',
        username: 'ali',
        payload: { type: 'mcq', selectedOptionIds: [wrongOption.id] },
      },
      db,
    )
    expect(await arePlayersSubmitted(q.id, ['p1', 'p2'], db)).toBe(false)

    await submitPlayerAnswerInDb(
      {
        questionId: q.id,
        userId: 'p2',
        username: 'sara',
        payload: { type: 'mcq', selectedOptionIds: [correctOption.id] },
      },
      db,
    )
    expect(await arePlayersSubmitted(q.id, ['p1', 'p2', 'p3'], db)).toBe(true)
    await closeQuestionInDb(
      { questionId: q.id, reason: 'manual' },
      db,
    )

    const result = await queryPlayerAutoGradedResult(q.id, 'p1', db)
    expect(result).toMatchObject({
      type: 'mcq',
      pointsEarned: 0,
      options: [
        { isCorrect: true, wasSelected: false },
        { isCorrect: false, wasSelected: true },
      ],
    })
    expect(await queryPlayerAutoGradedResult(q.id, 'p2', db)).toMatchObject({
      type: 'mcq',
      pointsEarned: 5,
      options: [
        { isCorrect: true, wasSelected: true },
        { isCorrect: false, wasSelected: false },
      ],
    })
  })

  test('player reranking results show submitted and correct positions after closure', async () => {
    await seedUser(db, { id: 'p1', username: 'ali', name: 'علي' })
    const q = await insertDraftQuestion(
      {
        type: 'reranking',
        content: 'رتب العناصر',
        timeLimitSeconds: 60,
        requiredAnswersCount: 1,
        allowMultipleCorrect: false,
        pointsPerCorrect: 1,
        rerankScoringMethod: 'adjacent_pairs',
        rerankMaxPoints: 100,
        options: [
          { text: 'الأول', isCorrect: false, correctRank: 1 },
          { text: 'الثاني', isCorrect: false, correctRank: 2 },
          { text: 'الثالث', isCorrect: false, correctRank: 3 },
        ],
        mediaFileIds: [],
      },
      db,
    )
    await activateQuestionInDb(q.id, db)
    const correctOrder = await db
      .select()
      .from(schema.questionOptions)
      .where(eq(schema.questionOptions.questionId, q.id))
      .orderBy(schema.questionOptions.correctRank)
    await submitPlayerAnswerInDb(
      {
        questionId: q.id,
        userId: 'p1',
        username: 'ali',
        payload: {
          type: 'reranking',
          orderedOptionIds: [
            correctOrder[1].id,
            correctOrder[0].id,
            correctOrder[2].id,
          ],
        },
      },
      db,
    )
    await closeQuestionInDb(
      { questionId: q.id, reason: 'manual' },
      db,
    )

    const result = await queryPlayerAutoGradedResult(q.id, 'p1', db)
    expect(result).toMatchObject({
      type: 'reranking',
      pointsEarned: 1,
      options: [
        { text: 'الثاني', submittedPosition: 1, correctPosition: 2, isCorrect: false },
        { text: 'الأول', submittedPosition: 2, correctPosition: 1, isCorrect: false },
        { text: 'الثالث', submittedPosition: 3, correctPosition: 3, isCorrect: true },
      ],
    })
    expect(await queryPlayerAutoGradedResult(q.id, 'p2', db)).toBeNull()
  })

  test('MCQ submission, duplicate guard, deadline guard, rankings, and history isolation', async () => {
    await seedUser(db, {
      id: 'm1',
      username: 'admin',
      name: 'المدير',
    })
    await promoteUserToManagerAndInitCompetition('m1', db)
    await seedUser(db, { id: 'p1', username: 'ali', name: 'علي' })
    await seedUser(db, { id: 'p2', username: 'sara', name: 'سارة' })

    const q = await insertDraftQuestion(
      {
        type: 'mcq',
        content: 'اختر الأعداد الزوجية',
        timeLimitSeconds: 60,
        requiredAnswersCount: 1,
        allowMultipleCorrect: true,
        pointsPerCorrect: 5,
        rerankScoringMethod: 'exact_position',
        rerankMaxPoints: 10,
        options: [
          { text: '٢', isCorrect: true },
          { text: '٣', isCorrect: false },
          { text: '٤', isCorrect: true },
        ],
        mediaFileIds: [],
      },
      db,
    )
    const active = await activateQuestionInDb(q.id, db)
    const opt2 = active.options[0].id
    const opt3 = active.options[1].id
    const opt4 = active.options[2].id

    await expect(
      submitPlayerAnswerInDb(
        {
          questionId: q.id,
          userId: 'p1',
          username: 'ali',
          payload: { type: 'mcq', selectedOptionIds: ['not-an-option'] },
        },
        db,
      ),
    ).rejects.toThrow()

    await expect(
      finalizeSubmissionInD1({
        db,
        questionId: q.id,
        userId: 'p1',
        payload: { type: 'reranking', orderedOptionIds: [opt2, opt3, opt4] },
        status: 'auto_finalized',
      }),
    ).rejects.toThrow('نوع الإجابة لا يطابق نوع السؤال')

    // p1 gets both correct -> 10 pts
    const sub1 = await submitPlayerAnswerInDb(
      {
        questionId: q.id,
        userId: 'p1',
        username: 'ali',
        payload: { type: 'mcq', selectedOptionIds: [opt2, opt4] },
      },
      db,
    )
    expect(sub1.alreadySubmitted).toBe(false)
    const submissionEvent = await db
      .select()
      .from(schema.realtimeOutbox)
      .where(eq(schema.realtimeOutbox.id, `submission:${sub1.submissionId}`))
      .limit(1)
    expect(JSON.parse(submissionEvent[0].payload)).toEqual({
      questionId: q.id,
      userId: 'p1',
      username: 'ali',
    })

    // Duplicate submission is idempotent
    const dup = await submitPlayerAnswerInDb(
      {
        questionId: q.id,
        userId: 'p1',
        username: 'ali',
        payload: { type: 'mcq', selectedOptionIds: [opt3] },
      },
      db,
    )
    expect(dup.alreadySubmitted).toBe(true)

    // p2 selects 1 correct and 1 wrong -> max(0, 1 - 1) * 5 = 0 pts
    await submitPlayerAnswerInDb(
      {
        questionId: q.id,
        userId: 'p2',
        username: 'sara',
        payload: { type: 'mcq', selectedOptionIds: [opt2, opt3] },
      },
      db,
    )

    // Expired deadline is rejected
    await expect(
      submitPlayerAnswerInDb(
        {
          questionId: q.id,
          userId: 'p2',
          username: 'sara',
          payload: { type: 'mcq', selectedOptionIds: [opt2] },
          nowMs: active.deadlineAtMs + 5000,
        },
        db,
      ),
    ).rejects.toThrow()

    const rankings = await queryRankings(
      { period: 'day', offset: 0, page: 1, pageSize: 10 },
      db,
    )
    expect(rankings.entries[0].userId).toBe('p1')
    expect(rankings.entries[0].totalPoints).toBe(10)
    expect(rankings.entries[1].userId).toBe('p2')
    expect(rankings.entries[1].totalPoints).toBe(0)

    // Close question so it appears in history
    await db
      .update(schema.questions)
      .set({ status: 'completed', closedAt: new Date() })
      .where(eq(schema.questions.id, q.id))

    const p1History = await queryPlayerHistory(
      'p1',
      { cursor: null, pageSize: 10 },
      db,
    )
    expect(p1History.items).toHaveLength(1)
    expect(p1History.items[0].submission?.pointsEarned).toBe(10)

    const managerResults = await queryManagerQuestionResults(q.id, db)
    expect(managerResults).toHaveLength(2)
    const managerHistory = await queryManagerHistory(
      { cursor: null, pageSize: 10 },
      db,
    )
    expect(managerHistory.items[0].submissions[0].name).toBe('علي')
    expect(managerHistory.items[0].submissions[0].answers[0].text).toBe('٢')
  })

  test('player and manager history use stable date cursors across pages', async () => {
    const dates = [3_000, 2_000, 2_000, 1_000]
    const insertedQuestions: Array<{ id: string; publishedAtMs: number }> = []

    for (const [index, publishedAtMs] of dates.entries()) {
      const question = await insertDraftQuestion(
        {
          type: 'mcq',
          content: `سؤال ${index}`,
          timeLimitSeconds: 60,
          requiredAnswersCount: 1,
          allowMultipleCorrect: false,
          pointsPerCorrect: 1,
          rerankScoringMethod: 'exact_position',
          rerankMaxPoints: 10,
          options: [],
          mediaFileIds: [],
        },
        db,
      )
      await db
        .update(schema.questions)
        .set({
          status: 'completed',
          publishedAt: new Date(publishedAtMs),
          closedAt: new Date(publishedAtMs),
        })
        .where(eq(schema.questions.id, question.id))
      insertedQuestions.push({ id: question.id, publishedAtMs })
    }

    const expectedIds = [...insertedQuestions]
      .sort((a, b) =>
        b.publishedAtMs - a.publishedAtMs ||
        (a.id < b.id ? 1 : a.id > b.id ? -1 : 0),
      )
      .map((question) => question.id)

    const historyFetchers = [
      (cursor: { publishedAtMs: number; questionId: string } | null) =>
        queryPlayerHistory('p1', { cursor, pageSize: 2 }, db),
      (cursor: { publishedAtMs: number; questionId: string } | null) =>
        queryManagerHistory({ cursor, pageSize: 2 }, db),
    ]

    for (const getPage of historyFetchers) {
      const firstPage = await getPage(null)
      expect(firstPage.items.map((item) => item.questionId)).toEqual(
        expectedIds.slice(0, 2),
      )
      expect(firstPage.nextCursor).toMatchObject({
        publishedAtMs: 2_000,
        questionId: expectedIds[1],
      })

      const secondPage = await getPage(firstPage.nextCursor)
      expect(secondPage.items.map((item) => item.questionId)).toEqual(
        expectedIds.slice(2),
      )
      expect(secondPage.nextCursor).toBeNull()
    }
  })

  test('history date filter uses Algeria local-day bounds for players and managers', async () => {
    const publishedAtValues = [
      new Date('2026-12-10T22:59:59.999Z').getTime(),
      new Date('2026-12-10T23:00:00.000Z').getTime(),
      new Date('2026-12-11T22:59:59.999Z').getTime(),
      new Date('2026-12-11T23:00:00.000Z').getTime(),
    ]
    const insertedQuestions: Array<{ id: string; publishedAtMs: number }> = []

    for (const [index, publishedAtMs] of publishedAtValues.entries()) {
      const question = await insertDraftQuestion(
        {
          type: 'mcq',
          content: `سؤال ${index}`,
          timeLimitSeconds: 60,
          requiredAnswersCount: 1,
          allowMultipleCorrect: false,
          pointsPerCorrect: 1,
          rerankScoringMethod: 'exact_position',
          rerankMaxPoints: 10,
          options: [],
          mediaFileIds: [],
        },
        db,
      )
      await db
        .update(schema.questions)
        .set({
          status: 'completed',
          publishedAt: new Date(publishedAtMs),
          closedAt: new Date(publishedAtMs),
        })
        .where(eq(schema.questions.id, question.id))
      insertedQuestions.push({ id: question.id, publishedAtMs })
    }

    const expectedIds = insertedQuestions
      .filter(
        ({ publishedAtMs }) =>
          publishedAtMs >= new Date('2026-12-10T23:00:00.000Z').getTime() &&
          publishedAtMs < new Date('2026-12-11T23:00:00.000Z').getTime(),
      )
      .reverse()
      .map(({ id }) => id)
    const playerHistory = await queryPlayerHistory(
      'p1',
      { cursor: null, pageSize: 10, date: '2026-12-11' },
      db,
    )
    const managerHistory = await queryManagerHistory(
      { cursor: null, pageSize: 10, date: '2026-12-11' },
      db,
    )

    expect(playerHistory.items.map((item) => item.questionId)).toEqual(
      expectedIds,
    )
    expect(managerHistory.items.map((item) => item.questionId)).toEqual(
      expectedIds,
    )
  })

  test('cancelling an active scored question removes its points from rankings', async () => {
    await seedUser(db, {
      id: 'm1',
      username: 'admin',
      name: 'المدير',
    })
    await promoteUserToManagerAndInitCompetition('m1', db)
    await seedUser(db, { id: 'p1', username: 'ali', name: 'علي' })

    const q = await insertDraftQuestion(
      {
        type: 'mcq',
        content: 'اختر الإجابة الصحيحة',
        timeLimitSeconds: 60,
        requiredAnswersCount: 1,
        allowMultipleCorrect: false,
        pointsPerCorrect: 5,
        rerankScoringMethod: 'exact_position',
        rerankMaxPoints: 10,
        options: [
          { text: 'صحيح', isCorrect: true },
          { text: 'خطأ', isCorrect: false },
        ],
        mediaFileIds: [],
      },
      db,
    )
    const active = await activateQuestionInDb(q.id, db)
    await submitPlayerAnswerInDb(
      {
        questionId: q.id,
        userId: 'p1',
        username: 'ali',
        payload: { type: 'mcq', selectedOptionIds: [active.options[0].id] },
      },
      db,
    )

    const beforeCancel = await queryRankings(
      { period: 'day', offset: 0, page: 1, pageSize: 10 },
      db,
    )
    expect(beforeCancel.entries[0].totalPoints).toBe(5)

    await closeQuestionInDb({ questionId: q.id, reason: 'cancelled' }, db)

    const afterCancel = await queryRankings(
      { period: 'day', offset: 0, page: 1, pageSize: 10 },
      db,
    )
    expect(afterCancel.entries[0].totalPoints).toBe(0)
  })

  test('cancelling a completed scored question removes its points from rankings', async () => {
    await seedUser(db, {
      id: 'm1',
      username: 'admin',
      name: 'المدير',
    })
    await promoteUserToManagerAndInitCompetition('m1', db)
    await seedUser(db, { id: 'p1', username: 'ali', name: 'علي' })

    const q = await insertDraftQuestion(
      {
        type: 'mcq',
        content: 'اختر الإجابة الصحيحة',
        timeLimitSeconds: 60,
        requiredAnswersCount: 1,
        allowMultipleCorrect: false,
        pointsPerCorrect: 5,
        rerankScoringMethod: 'exact_position',
        rerankMaxPoints: 10,
        options: [
          { text: 'صحيح', isCorrect: true },
          { text: 'خطأ', isCorrect: false },
        ],
        mediaFileIds: [],
      },
      db,
    )
    const active = await activateQuestionInDb(q.id, db)
    await submitPlayerAnswerInDb(
      {
        questionId: q.id,
        userId: 'p1',
        username: 'ali',
        payload: { type: 'mcq', selectedOptionIds: [active.options[0].id] },
      },
      db,
    )

    const beforeCancel = await queryRankings(
      { period: 'day', offset: 0, page: 1, pageSize: 10 },
      db,
    )
    expect(beforeCancel.entries[0].totalPoints).toBe(5)

    await closeQuestionInDb({ questionId: q.id, reason: 'manual' }, db)
    await closeQuestionInDb(
      { questionId: q.id, reason: 'cancelled' },
      db,
    )

    const afterCancel = await queryRankings(
      { period: 'day', offset: 0, page: 1, pageSize: 10 },
      db,
    )
    const history = await queryPlayerHistory(
      'p1',
      { cursor: null, pageSize: 10 },
      db,
    )
    const managerResults = await queryManagerQuestionResults(q.id, db)

    expect(afterCancel.entries[0].totalPoints).toBe(0)
    expect(history.items[0].status).toBe('cancelled')
    expect(history.items[0].submission?.pointsEarned).toBeNull()
    expect(managerResults[0].points).toBeNull()
    const [revocationEvent] = await db
      .select()
      .from(schema.realtimeOutbox)
      .where(
        eq(
          schema.realtimeOutbox.id,
          `question-score-revoked:${q.id}:cancelled`,
        ),
      )
      .limit(1)
    expect(JSON.parse(revocationEvent.payload)).toEqual({
      questionId: q.id,
      reason: 'cancelled',
    })
    let deliveredRevocation:
      | { questionId: string; reason: 'cancelled' | 'deleted' }
      | null = null
    await dispatchRealtimeOutbox(
      db,
      {
        publishQuestion: async () => {},
        markSubmitted: async () => {},
        notifySubmissionEvaluated: async () => {},
        notifyEvaluationCompleted: async () => {},
        notifyQuestionScoreRevoked: async (event) => {
          deliveredRevocation = event
        },
        kickPlayer: async () => {},
      },
      { eventId: `question-score-revoked:${q.id}:cancelled` },
    )
    expect(deliveredRevocation).toEqual({
      questionId: q.id,
      reason: 'cancelled',
    })
  })

  test('deleting a completed question removes its points and history', async () => {
    await seedUser(db, {
      id: 'm1',
      username: 'admin',
      name: 'المدير',
    })
    await promoteUserToManagerAndInitCompetition('m1', db)
    await seedUser(db, { id: 'p1', username: 'ali', name: 'علي' })

    const q = await insertDraftQuestion(
      {
        type: 'mcq',
        content: 'سؤال مكتمل للحذف',
        timeLimitSeconds: 30,
        requiredAnswersCount: 1,
        allowMultipleCorrect: false,
        pointsPerCorrect: 5,
        rerankScoringMethod: 'exact_position',
        rerankMaxPoints: 10,
        options: [
          { text: 'صحيح', isCorrect: true },
          { text: 'خطأ', isCorrect: false },
        ],
        mediaFileIds: [],
      },
      db,
    )
    const active = await activateQuestionInDb(q.id, db)
    await submitPlayerAnswerInDb(
      {
        questionId: q.id,
        userId: 'p1',
        username: 'ali',
        payload: { type: 'mcq', selectedOptionIds: [active.options[0].id] },
      },
      db,
    )
    await closeQuestionInDb({ questionId: q.id, reason: 'manual' }, db)

    const beforeDelete = await queryRankings(
      { period: 'day', offset: 0, page: 1, pageSize: 10 },
      db,
    )
    expect(beforeDelete.entries[0].totalPoints).toBe(5)

    await deleteQuestionInDb(q.id, db)

    const afterDelete = await queryRankings(
      { period: 'day', offset: 0, page: 1, pageSize: 10 },
      db,
    )
    const playerHistory = await queryPlayerHistory(
      'p1',
      { cursor: null, pageSize: 10 },
      db,
    )
    expect(afterDelete.entries[0].totalPoints).toBe(0)
    expect(playerHistory.items.some((item) => item.questionId === q.id)).toBe(
      false,
    )
    expect(
      await db
        .select()
        .from(schema.scores)
        .where(eq(schema.scores.questionId, q.id)),
    ).toHaveLength(0)
    const [revocationEvent] = await db
      .select()
      .from(schema.realtimeOutbox)
      .where(
        eq(
          schema.realtimeOutbox.id,
          `question-score-revoked:${q.id}:deleted`,
        ),
      )
      .limit(1)
    expect(JSON.parse(revocationEvent.payload)).toEqual({
      questionId: q.id,
      reason: 'deleted',
    })
  })

  test('failed answer persistence rolls back the submission and score', async () => {
    await seedUser(db, {
      id: 'm1',
      username: 'admin',
      name: 'المدير',
    })
    await promoteUserToManagerAndInitCompetition('m1', db)
    await seedUser(db, { id: 'p1', username: 'ali', name: 'علي' })

    const q = await insertDraftQuestion(
      {
        type: 'open_ended',
        content: 'اكتب إجابة',
        timeLimitSeconds: 60,
        requiredAnswersCount: 1,
        allowMultipleCorrect: false,
        pointsPerCorrect: 5,
        rerankScoringMethod: 'exact_position',
        rerankMaxPoints: 10,
        options: [],
        mediaFileIds: [],
      },
      db,
    )
    await activateQuestionInDb(q.id, db)
    await db.run(
      sql.raw(
        "CREATE TRIGGER fail_submission_answers BEFORE INSERT ON submission_answers BEGIN SELECT RAISE(FAIL, 'forced test failure'); END;",
      ),
    )

    await expect(
      submitPlayerAnswerInDb(
        {
          questionId: q.id,
          userId: 'p1',
          username: 'ali',
          payload: { type: 'open_ended', textAnswers: ['إجابة'] },
        },
        db,
      ),
    ).rejects.toThrow('forced test failure')

    expect(await db.select().from(schema.submissions)).toHaveLength(0)
    expect(await db.select().from(schema.submissionAnswers)).toHaveLength(0)
    expect(await db.select().from(schema.scores)).toHaveLength(0)
    expect(await db.select().from(schema.realtimeOutbox)).toHaveLength(1)
    expect(
      await db
        .select()
        .from(schema.realtimeOutbox)
        .where(eq(schema.realtimeOutbox.eventType, 'submission:created')),
    ).toHaveLength(0)
  })

  test('failed realtime delivery is retried and removed after success', async () => {
    await seedUser(db, {
      id: 'm1',
      username: 'admin',
      name: 'المدير',
    })
    await promoteUserToManagerAndInitCompetition('m1', db)
    const q = await insertDraftQuestion(
      {
        type: 'mcq',
        content: 'اختر الإجابة الصحيحة',
        timeLimitSeconds: 30,
        requiredAnswersCount: 1,
        allowMultipleCorrect: false,
        pointsPerCorrect: 1,
        rerankScoringMethod: 'exact_position',
        rerankMaxPoints: 10,
        options: [{ text: 'صحيح', isCorrect: true }],
        mediaFileIds: [],
      },
      db,
    )
    await activateQuestionInDb(q.id, db)
    const eventId = `question-published:${q.id}`
    let deliveryAttempts = 0
    const target = {
      publishQuestion: async () => {
        deliveryAttempts += 1
        if (deliveryAttempts === 1) throw new Error('Temporary DO outage')
      },
      markSubmitted: async () => {},
      notifySubmissionEvaluated: async () => {},
      notifyEvaluationCompleted: async () => {},
      notifyQuestionScoreRevoked: async () => {},
      kickPlayer: async () => {},
    }
    const now = new Date(Date.now() + 1_000)

    const firstAttempt = await dispatchRealtimeOutbox(db, target, {
      eventId,
      now,
    })
    expect(firstAttempt.failed).toBe(1)
    const [pending] = await db
      .select()
      .from(schema.realtimeOutbox)
      .where(eq(schema.realtimeOutbox.id, eventId))
      .limit(1)
    expect(pending.attempts).toBe(1)
    expect(pending.lastError).toBe('Temporary DO outage')

    const retry = await dispatchRealtimeOutbox(db, target, {
      eventId,
      now: new Date(now.getTime() + 6_000),
    })
    expect(retry.delivered).toBe(1)
    expect(deliveryAttempts).toBe(2)
    expect(
      await db
        .select()
        .from(schema.realtimeOutbox)
        .where(eq(schema.realtimeOutbox.id, eventId)),
    ).toHaveLength(0)
  })

  test('unknown realtime events remain in the outbox instead of being discarded', async () => {
    const now = new Date()
    await db.run(sql`
      INSERT INTO realtime_outbox (
        id, event_type, payload, attempts, next_attempt_at,
        locked_until, last_error, created_at
      ) VALUES (
        'unknown-event', 'unknown:event', '{}', 0, ${now.getTime()},
        NULL, NULL, ${now.getTime()}
      )
    `)

    const target = {
      publishQuestion: async () => {},
      markSubmitted: async () => {},
      notifySubmissionEvaluated: async () => {},
      notifyEvaluationCompleted: async () => {},
      notifyQuestionScoreRevoked: async () => {},
      kickPlayer: async () => {},
    }
    const result = await dispatchRealtimeOutbox(db, target, { now })
    const [remainingEvent] = await db
      .select()
      .from(schema.realtimeOutbox)
      .where(eq(schema.realtimeOutbox.id, 'unknown-event'))
      .limit(1)

    expect(result.failed).toBe(1)
    expect(result.delivered).toBe(0)
    expect(remainingEvent.attempts).toBe(1)
    expect(remainingEvent.lastError).toBe(
      'Unknown realtime event type: unknown:event',
    )
  })

  test('open-ended evaluation flow updates rankings and completes question', async () => {
    await seedUser(db, {
      id: 'm1',
      username: 'admin',
      name: 'المدير',
    })
    await promoteUserToManagerAndInitCompetition('m1', db)
    await seedUser(db, { id: 'p1', username: 'ali', name: 'علي' })
    await seedUser(db, { id: 'p2', username: 'sara', name: 'سارة' })

    const q = await insertDraftQuestion(
      {
        type: 'open_ended',
        content: 'اذكر دولتين عربيتين',
        timeLimitSeconds: 60,
        requiredAnswersCount: 2,
        allowMultipleCorrect: false,
        pointsPerCorrect: 5,
        rerankScoringMethod: 'exact_position',
        rerankMaxPoints: 10,
        options: [],
        mediaFileIds: [],
      },
      db,
    )
    await activateQuestionInDb(q.id, db)

    await submitPlayerAnswerInDb(
      {
        questionId: q.id,
        userId: 'p1',
        username: 'ali',
        payload: { type: 'open_ended', textAnswers: ['السعودية', 'مصر'] },
      },
      db,
    )
    await expect(
      submitPlayerAnswerInDb(
        {
          questionId: q.id,
          userId: 'p2',
          username: 'sara',
          payload: { type: 'open_ended', textAnswers: ['فقط إجابة واحدة'] },
        },
        db,
      ),
    ).rejects.toThrow('عدد الإجابات لا يطابق السؤال')
    await submitPlayerAnswerInDb(
      {
        questionId: q.id,
        userId: 'p2',
        username: 'sara',
        payload: { type: 'open_ended', textAnswers: ['الأردن', 'العراق'] },
      },
      db,
    )

    // Pending open-ended does not count in rankings yet
    const beforeEval = await queryRankings(
      { period: 'day', offset: 0, page: 1, pageSize: 10 },
      db,
    )
    expect(beforeEval.entries[0].totalPoints).toBe(0)

    await db
      .update(schema.questions)
      .set({ status: 'evaluating', closedAt: new Date() })
      .where(eq(schema.questions.id, q.id))

    const pending = await listPendingEvaluations({ page: 1, pageSize: 10 }, db)
    expect(pending.items).toHaveLength(1)
    const playerHistoryBeforeEvaluation = await queryPlayerHistory(
      'p1',
      { cursor: null, pageSize: 10 },
      db,
    )
    expect(playerHistoryBeforeEvaluation.items[0].submission?.evaluationStatus)
      .toBe('pending')
    const sub = pending.items[0].submissions.find(
      (submission) => submission.userId === 'p1',
    )
    const otherSub = pending.items[0].submissions.find(
      (submission) => submission.userId === 'p2',
    )
    if (!sub || !otherSub) {
      throw new Error('Expected submissions for both players')
    }

    await expect(
      saveSubmissionEvaluation(
        {
          evaluatorId: 'm1',
          data: {
            submissionId: sub.submissionId,
            marks: [
              {
                submissionAnswerId: otherSub.answers[0].id,
                isCorrect: true,
                pointsAwarded: 100,
              },
            ],
          },
        },
        db,
      ),
    ).rejects.toThrow('يجب تقييم كل إجابات التسليم مرة واحدة فقط')
    await expect(
      saveSubmissionEvaluation(
        {
          evaluatorId: 'm1',
          data: {
            submissionId: sub!.submissionId,
            marks: [
              {
                submissionAnswerId: sub!.answers[0].id,
                isCorrect: true,
                pointsAwarded: 5,
              },
            ],
          },
        },
        db,
      ),
    ).rejects.toThrow('يجب تقييم كل إجابات التسليم مرة واحدة فقط')

    const evalRes = await saveSubmissionEvaluation(
      {
        evaluatorId: 'm1',
        data: {
          submissionId: sub!.submissionId,
          marks: [
            { submissionAnswerId: sub!.answers[0].id, isCorrect: true, pointsAwarded: 5 },
            { submissionAnswerId: sub!.answers[1].id, isCorrect: true, pointsAwarded: 5 },
          ],
        },
      },
      db,
    )

    expect(evalRes.totalPoints).toBe(10)
    expect(evalRes.questionCompleted).toBe(false)
    const submissionEvaluatedEventId = `submission-evaluated:${sub.submissionId}`
    const [submissionEvaluatedEvent] = await db
      .select()
      .from(schema.realtimeOutbox)
      .where(eq(schema.realtimeOutbox.id, submissionEvaluatedEventId))
      .limit(1)
    expect(submissionEvaluatedEvent.eventType).toBe('submission:evaluated')
    expect(JSON.parse(submissionEvaluatedEvent.payload)).toEqual({
      questionId: q.id,
      userId: 'p1',
      totalPoints: 10,
    })
    let deliveredEvaluation: { questionId: string; userId: string } | null =
      null
    await dispatchRealtimeOutbox(
      db,
      {
        publishQuestion: async () => {},
        markSubmitted: async () => {},
        notifySubmissionEvaluated: async (params) => {
          deliveredEvaluation = params
        },
        notifyEvaluationCompleted: async () => {},
        notifyQuestionScoreRevoked: async () => {},
        kickPlayer: async () => {},
      },
      { eventId: submissionEvaluatedEventId },
    )
    expect(deliveredEvaluation).toEqual({
      questionId: q.id,
      userId: 'p1',
      totalPoints: 10,
    })

    const otherEval = await saveSubmissionEvaluation(
      {
        evaluatorId: 'm1',
        data: {
          submissionId: otherSub!.submissionId,
          marks: otherSub!.answers.map((answer) => ({
            submissionAnswerId: answer.id,
            isCorrect: false,
            pointsAwarded: 0,
          })),
        },
      },
      db,
    )
    expect(otherEval.questionCompleted).toBe(true)
    const completionEvent = await db
      .select()
      .from(schema.realtimeOutbox)
      .where(eq(schema.realtimeOutbox.id, `evaluation:${q.id}`))
      .limit(1)
    expect(JSON.parse(completionEvent[0].payload)).toEqual({
      questionId: q.id,
    })

    const afterEval = await queryRankings(
      { period: 'day', offset: 0, page: 1, pageSize: 10 },
      db,
    )
    expect(afterEval.entries[0].totalPoints).toBe(10)

    const managerHistory = await queryManagerHistory(
      { cursor: null, pageSize: 10 },
      db,
    )
    expect(managerHistory.items[0].submissions[0].answers[0]).toMatchObject({
      text: 'السعودية',
      isCorrect: true,
      pointsAwarded: 5,
    })
    const playerHistoryAfterEvaluation = await queryPlayerHistory(
      'p1',
      { cursor: null, pageSize: 10 },
      db,
    )
    expect(playerHistoryAfterEvaluation.items[0].submission).toMatchObject({
      evaluationStatus: 'completed',
      pointsEarned: 10,
    })

    const completedEvaluations = await listPendingEvaluations(
      { page: 1, pageSize: 10 },
      db,
    )
    expect(completedEvaluations.items[0].status).toBe('completed')
    await db
      .delete(schema.realtimeOutbox)
      .where(eq(schema.realtimeOutbox.id, `evaluation:${q.id}`))

    const reevaluation = await saveSubmissionEvaluation(
      {
        evaluatorId: 'm1',
        data: {
          submissionId: sub.submissionId,
          marks: [
            {
              submissionAnswerId: sub.answers[0].id,
              isCorrect: false,
              pointsAwarded: 0,
            },
            {
              submissionAnswerId: sub.answers[1].id,
              isCorrect: true,
              pointsAwarded: 3,
            },
          ],
        },
      },
      db,
    )
    expect(reevaluation).toMatchObject({
      totalPoints: 3,
      questionCompleted: true,
      questionJustCompleted: false,
    })
    const reevaluationEvent = await db
      .select()
      .from(schema.realtimeOutbox)
      .where(eq(schema.realtimeOutbox.id, submissionEvaluatedEventId))
    expect(reevaluationEvent).toHaveLength(1)
    expect(
      await db
        .select()
        .from(schema.realtimeOutbox)
        .where(eq(schema.realtimeOutbox.id, `evaluation:${q.id}`)),
    ).toHaveLength(0)

    const afterReevaluation = await queryRankings(
      { period: 'day', offset: 0, page: 1, pageSize: 10 },
      db,
    )
    expect(afterReevaluation.entries[0].totalPoints).toBe(3)
    const playerHistoryAfterReevaluation = await queryPlayerHistory(
      'p1',
      { cursor: null, pageSize: 10 },
      db,
    )
    expect(playerHistoryAfterReevaluation.items[0].submission).toMatchObject({
      evaluationStatus: 'completed',
      pointsEarned: 3,
    })
    expect(playerHistoryAfterReevaluation.items[0].submission?.answers[0])
      .toMatchObject({ isCorrect: false, pointsAwarded: 0 })
  })

  test('open-ended closure reports pending submission count and evaluation outbox includes totalPoints', async () => {
    await seedUser(db, { id: 'm1', username: 'admin', name: 'المدير' })
    await promoteUserToManagerAndInitCompetition('m1', db)
    await seedUser(db, { id: 'p1', username: 'ali', name: 'علي' })

    const openQ = await insertDraftQuestion(
      {
        type: 'open_ended',
        content: 'ما عاصمة الجزائر؟',
        timeLimitSeconds: 60,
        requiredAnswersCount: 1,
        allowMultipleCorrect: false,
        pointsPerCorrect: 5,
        rerankScoringMethod: 'exact_position',
        rerankMaxPoints: 10,
        options: [],
        mediaFileIds: [],
      },
      db,
    )
    await activateQuestionInDb(openQ.id, db)
    const submission = await submitPlayerAnswerInDb(
      {
        questionId: openQ.id,
        userId: 'p1',
        username: 'ali',
        payload: { type: 'open_ended', textAnswers: ['الجزائر'] },
      },
      db,
    )

    const closedOpen = await closeQuestionInDb(
      { questionId: openQ.id, reason: 'manual' },
      db,
    )
    expect(closedOpen).toMatchObject({
      status: 'evaluating',
      changed: true,
      pendingSubmissionsCount: 1,
    })

    const mcqQ = await insertDraftQuestion(
      {
        type: 'mcq',
        content: 'اختر الإجابة الصحيحة',
        timeLimitSeconds: 60,
        requiredAnswersCount: 1,
        allowMultipleCorrect: false,
        pointsPerCorrect: 2,
        rerankScoringMethod: 'exact_position',
        rerankMaxPoints: 10,
        options: [
          { text: 'نعم', isCorrect: true },
          { text: 'لا', isCorrect: false },
        ],
        mediaFileIds: [],
      },
      db,
    )
    await activateQuestionInDb(mcqQ.id, db)
    const closedMcq = await closeQuestionInDb(
      { questionId: mcqQ.id, reason: 'expired' },
      db,
    )
    expect(closedMcq).toMatchObject({
      status: 'completed',
      changed: true,
      pendingSubmissionsCount: 0,
    })

    const pending = await listPendingEvaluations({ page: 1, pageSize: 10 }, db)
    const targetSub = pending.items[0]?.submissions.find(
      (s) => s.submissionId === submission.submissionId,
    )
    if (!targetSub) throw new Error('Expected pending submission')

    await saveSubmissionEvaluation(
      {
        evaluatorId: 'm1',
        data: {
          submissionId: targetSub.submissionId,
          marks: [
            {
              submissionAnswerId: targetSub.answers[0].id,
              isCorrect: true,
              pointsAwarded: 5,
            },
          ],
        },
      },
      db,
    )

    const deliveredEvaluations: Array<{
      questionId: string
      userId: string
      totalPoints?: number
    }> = []
    await dispatchRealtimeOutbox(db, {
      publishQuestion: async () => {},
      markSubmitted: async () => {},
      notifySubmissionEvaluated: async (params) => {
        deliveredEvaluations.push(params)
      },
      notifyEvaluationCompleted: async () => {},
      notifyQuestionScoreRevoked: async () => {},
      kickPlayer: async () => {},
    })

    expect(deliveredEvaluations).toEqual([
      {
        questionId: openQ.id,
        userId: 'p1',
        totalPoints: 5,
      },
    ])
  })
})
