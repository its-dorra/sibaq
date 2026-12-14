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
