export function calculateRerankingScore(params: {
  submittedOrder: string[]
  correctOrder: string[]
  pointsPerCorrect: number
}): number {
  const { submittedOrder, correctOrder, pointsPerCorrect } = params
  const n = correctOrder.length
  if (n === 0 || submittedOrder.length !== n) {
    return 0
  }

  let matches = 0
  for (let i = 0; i < n; i++) {
    if (submittedOrder[i] === correctOrder[i]) {
      matches += 1
    }
  }

  return matches * Math.max(1, pointsPerCorrect)
}

/**
 * Shuffles reranking options into a strict derangement relative to their
 * correct rank order so no item starts in its exact correct position.
 */
export function derangeRerankingOptions<
  T extends { id: string; correctRank: number | null; displayOrder: number },
>(options: readonly T[]): T[] {
  if (options.length <= 1) {
    return [...options]
  }

  const correct = [...options].sort(
    (a, b) =>
      (a.correctRank ?? a.displayOrder + 1) -
      (b.correctRank ?? b.displayOrder + 1),
  )

  const isDerangement = (candidate: readonly T[]) =>
    candidate.every((item, index) => item.id !== correct[index]?.id)

  for (let attempt = 0; attempt < 16; attempt++) {
    const candidate = [...correct]
    for (let i = candidate.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      const tmp = candidate[i]!
      candidate[i] = candidate[j]!
      candidate[j] = tmp
    }
    if (isDerangement(candidate)) {
      return candidate
    }
  }

  // Sattolo's algorithm guarantees a single-cycle strict derangement for n >= 2.
  const fallback = [...correct]
  for (let i = fallback.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * i)
    const tmp = fallback[i]!
    fallback[i] = fallback[j]!
    fallback[j] = tmp
  }
  return fallback
}
