import { describe, expect, test } from 'bun:test'
import { validateAndNormalizeSuggestedQuestions } from './question-tools.server'

describe('validateAndNormalizeSuggestedQuestions', () => {
  test('accepts valid mcq, open_ended, and reranking questions', () => {
    const result = validateAndNormalizeSuggestedQuestions([
      {
        type: 'mcq',
        content: 'ما هي عاصمة الجزائر؟',
        timeLimitSeconds: 45,
        requiredAnswersCount: 1,
        allowMultipleCorrect: false,
        pointsPerCorrect: 2,
        rerankScoringMethod: 'exact_position',
        rerankMaxPoints: 10,
        options: [
          { text: 'الجزائر', isCorrect: true },
          { text: 'وهران', isCorrect: false },
          { text: 'قسنطينة', isCorrect: false },
        ],
      },
      {
        type: 'open_ended',
        content: 'اذكر ثلاث دول مغاربية',
        timeLimitSeconds: 60,
        requiredAnswersCount: 3,
        allowMultipleCorrect: false,
        pointsPerCorrect: 1,
        rerankScoringMethod: 'exact_position',
        rerankMaxPoints: 10,
        options: [],
      },
      {
        type: 'reranking',
        content: 'رتّب الأرقام من الأصغر للأكبر',
        timeLimitSeconds: 60,
        requiredAnswersCount: 1,
        allowMultipleCorrect: false,
        pointsPerCorrect: 1,
        rerankScoringMethod: 'exact_position',
        rerankMaxPoints: 10,
        options: [
          { text: '٣', isCorrect: false, correctRank: 3 },
          { text: '١', isCorrect: false, correctRank: 1 },
          { text: '٢', isCorrect: false, correctRank: 2 },
        ],
      },
    ])

    expect(result.accepted).toBe(true)
    expect(result.errors).toEqual([])
    expect(result.questions).toHaveLength(3)
    expect(result.questions[2].options.map((o) => o.text)).toEqual([
      '١',
      '٢',
      '٣',
    ])
    expect(result.questions[2].options.map((o) => o.correctRank)).toEqual([
      1, 2, 3,
    ])
  })

  test('rejects mcq without a correct answer', () => {
    const result = validateAndNormalizeSuggestedQuestions([
      {
        type: 'mcq',
        content: 'سؤال بدون إجابة صحيحة',
        timeLimitSeconds: 60,
        requiredAnswersCount: 1,
        allowMultipleCorrect: false,
        pointsPerCorrect: 1,
        rerankScoringMethod: 'exact_position',
        rerankMaxPoints: 10,
        options: [
          { text: 'خيار ١', isCorrect: false },
          { text: 'خيار ٢', isCorrect: false },
        ],
      },
    ])

    expect(result.accepted).toBe(false)
    expect(result.questions).toEqual([])
    expect(result.errors).toHaveLength(1)
  })
})
