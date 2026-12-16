import { describe, expect, test } from 'bun:test'
import { calculateMcqScore } from './mcq'
import { calculateRerankingScore, derangeRerankingOptions } from './reranking'
import { getRankingPeriodBounds } from '../utils/timezone'

describe('MCQ scoring', () => {
  test('computes max(0, correctSelected - wrongSelected) * pointsPerCorrect', () => {
    expect(
      calculateMcqScore({
        selectedOptionIds: ['a', 'b'],
        correctOptionIds: ['a', 'b'],
        pointsPerCorrect: 5,
      }),
    ).toBe(10)

    expect(
      calculateMcqScore({
        selectedOptionIds: ['a', 'c', 'd'],
        correctOptionIds: ['a', 'b'],
        pointsPerCorrect: 5,
      }),
    ).toBe(0)

    expect(
      calculateMcqScore({
        selectedOptionIds: ['a', 'b', 'c'],
        correctOptionIds: ['a', 'b'],
        pointsPerCorrect: 3,
      }),
    ).toBe(3)
  })
})

describe('Reranking scoring', () => {
  const correctOrder = ['1', '2', '3', '4']

  test('awards points only for items in their exact correct positions', () => {
    expect(
      calculateRerankingScore({
        submittedOrder: ['2', '1', '3', '4'],
        correctOrder,
        pointsPerCorrect: 2,
      }),
    ).toBe(4)

    expect(
      calculateRerankingScore({
        submittedOrder: ['1', '2', '3', '4'],
        correctOrder,
        pointsPerCorrect: 2,
      }),
    ).toBe(8)
  })

  test('returns zero for invalid or incomplete submitted orders', () => {
    expect(
      calculateRerankingScore({
        submittedOrder: ['1', '2'],
        correctOrder,
        pointsPerCorrect: 1,
      }),
    ).toBe(0)
  })

  test('derangeRerankingOptions never leaves any item in its correctRank position', () => {
    for (const count of [2, 3, 4, 5]) {
      const options = Array.from({ length: count }, (_, idx) => ({
        id: `opt-${idx + 1}`,
        correctRank: idx + 1,
        displayOrder: idx,
      }))
      const expectedIds = options.map((o) => o.id)

      for (let run = 0; run < 25; run++) {
        const shuffled = derangeRerankingOptions(options)
        expect(shuffled.map((o) => o.id).sort()).toEqual([...expectedIds].sort())
        for (let i = 0; i < count; i++) {
          expect(shuffled[i]?.id !== expectedIds[i]).toBe(true)
        }
      }
    }
  })
})

describe('Ranking period bounds', () => {
  test('day bounds span 24 hours', () => {
    const { startMs, endMs } = getRankingPeriodBounds('day', 0, 'Asia/Riyadh')
    expect(endMs - startMs).toBe(24 * 60 * 60 * 1000)
  })

  test('week bounds span 7 days', () => {
    const { startMs, endMs } = getRankingPeriodBounds('week', -1, 'Asia/Riyadh')
    expect(endMs - startMs).toBe(7 * 24 * 60 * 60 * 1000)
  })

  test('selected day bounds use Algeria local midnight', () => {
    const { startMs, endMs } = getRankingPeriodBounds(
      'day',
      0,
      'Africa/Algiers',
      { date: '2026-12-11' },
    )

    expect(new Date(startMs).toISOString()).toBe('2026-12-10T23:00:00.000Z')
    expect(new Date(endMs).toISOString()).toBe('2026-12-11T23:00:00.000Z')
  })

  test('selected week uses the full Sunday-to-Saturday week', () => {
    const { startMs, endMs } = getRankingPeriodBounds(
      'week',
      0,
      'Africa/Algiers',
      { weekDate: '2026-12-10' },
    )

    expect(new Date(startMs).toISOString()).toBe('2026-12-05T23:00:00.000Z')
    expect(new Date(endMs).toISOString()).toBe('2026-12-12T23:00:00.000Z')
  })

  test('selected month spans one Algeria-local calendar month', () => {
    const { startMs, endMs } = getRankingPeriodBounds(
      'month',
      0,
      'Africa/Algiers',
      { month: '2026-12' },
    )

    expect(new Date(startMs).toISOString()).toBe('2026-11-30T23:00:00.000Z')
    expect(new Date(endMs).toISOString()).toBe('2026-12-31T23:00:00.000Z')
  })
})
