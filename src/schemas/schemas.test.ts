import { describe, expect, test } from 'bun:test'
import {
  bootstrapManagerSchema,
  loginSchema,
  registerSchema,
  resetPlayerPasswordSchema,
} from './auth.schema'
import {
  clientWsMessageSchema,
  draftAnswerPayloadSchema,
} from './competition.schema'
import { evaluateSubmissionSchema } from './evaluation.schema'
import { paginationSchema } from './pagination.schema'
import { createQuestionSchema } from './question.schema'
import { rankingFilterSchema } from './ranking.schema'
import { submitAnswerSchema } from './submission.schema'

describe('Shared Zod schemas', () => {
  test('auth schemas validate username and password rules', () => {
    expect(
      loginSchema.safeParse({ username: 'ahmed_1', password: 'secret' })
        .success,
    ).toBe(true)
    expect(
      loginSchema.safeParse({ username: 'ab', password: 'secret' }).success,
    ).toBe(false)
    expect(
      registerSchema.safeParse({
        username: 'sara_99',
        name: 'سارة',
        password: 'password123',
      }).success,
    ).toBe(true)
    expect(
      bootstrapManagerSchema.safeParse({
        username: 'admin',
        name: 'مدير',
        password: 'password123',
      }).success,
    ).toBe(true)
    expect(
      resetPlayerPasswordSchema.safeParse({
        userId: 'p1',
        newPassword: 'newpassword123',
      }).success,
    ).toBe(true)
    expect(
      resetPlayerPasswordSchema.safeParse({
        userId: '',
        newPassword: 'newpassword123',
      }).success,
    ).toBe(false)
    expect(
      resetPlayerPasswordSchema.safeParse({
        userId: 'p1',
        newPassword: '123',
      }).success,
    ).toBe(false)
  })

  test('question schema enforces MCQ and reranking rules', () => {
    expect(
      createQuestionSchema.safeParse({
        type: 'mcq',
        content: 'ما هي عاصمة المملكة؟',
        timeLimitSeconds: 30,
        allowMultipleCorrect: false,
        pointsPerCorrect: 5,
        options: [
          { text: 'الرياض', isCorrect: true },
          { text: 'جدة', isCorrect: false },
        ],
      }).success,
    ).toBe(true)

    expect(
      createQuestionSchema.safeParse({
        type: 'mcq',
        content: 'سؤال بدون إجابة صحيحة',
        timeLimitSeconds: 30,
        options: [
          { text: 'أ', isCorrect: false },
          { text: 'ب', isCorrect: false },
        ],
      }).success,
    ).toBe(false)

    expect(
      createQuestionSchema.safeParse({
        type: 'reranking',
        content: 'رتّب الكواكب',
        timeLimitSeconds: 45,
        options: [{ text: 'عطارد' }],
      }).success,
    ).toBe(false)
  })

  test('question schema defaults points per correct answer to one for every type', () => {
    const questions = [
      {
        type: 'mcq',
        content: 'ما هي عاصمة المملكة؟',
        timeLimitSeconds: 30,
        options: [
          { text: 'الرياض', isCorrect: true },
          { text: 'جدة', isCorrect: false },
        ],
      },
      {
        type: 'open_ended',
        content: 'اذكر عاصمة المملكة',
        timeLimitSeconds: 30,
      },
      {
        type: 'reranking',
        content: 'رتّب الكواكب',
        timeLimitSeconds: 30,
        options: [{ text: 'عطارد' }, { text: 'الزهرة' }],
      },
    ] as const

    for (const question of questions) {
      expect(createQuestionSchema.parse(question).pointsPerCorrect).toBe(1)
    }
  })

  test('WS, submission, evaluation, ranking, and pagination schemas', () => {
    const draft = { type: 'mcq', selectedOptionIds: ['opt-1'] } as const
    expect(draftAnswerPayloadSchema.safeParse(draft).success).toBe(true)
    expect(
      clientWsMessageSchema.safeParse({
        type: 'draft:save',
        questionId: 'q1',
        revision: 1,
        payload: draft,
      }).success,
    ).toBe(true)
    expect(
      submitAnswerSchema.safeParse({ questionId: 'q1', payload: draft })
        .success,
    ).toBe(true)
    expect(
      evaluateSubmissionSchema.safeParse({
        submissionId: 's1',
        marks: [{ submissionAnswerId: 'a1', isCorrect: true, pointsAwarded: 5 }],
      }).success,
    ).toBe(true)
    expect(rankingFilterSchema.parse({})).toEqual({
      period: 'day',
      offset: 0,
      page: 1,
      pageSize: 20,
    })
    expect(
      rankingFilterSchema.safeParse({
        period: 'week',
        weekDate: '2026-12-10',
      }).success,
    ).toBe(true)
    expect(paginationSchema.parse({})).toEqual({ page: 1, pageSize: 10 })
  })
})
