export function calculateMcqScore(params: {
  selectedOptionIds: string[]
  correctOptionIds: string[]
  pointsPerCorrect: number
}): number {
  const correctSet = new Set(params.correctOptionIds)
  const uniqueSelected = new Set(params.selectedOptionIds)

  let correctSelected = 0
  let wrongSelected = 0

  for (const id of uniqueSelected) {
    if (correctSet.has(id)) {
      correctSelected += 1
    } else {
      wrongSelected += 1
    }
  }

  const netCorrect = Math.max(0, correctSelected - wrongSelected)
  return netCorrect * Math.max(1, params.pointsPerCorrect)
}
