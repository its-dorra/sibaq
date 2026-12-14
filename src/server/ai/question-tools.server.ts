import type { z } from 'zod'
import { createQuestionSchema } from '#/schemas/question.schema'
import {
  suggestQuestionsDef,
  suggestedQuestionSchema,
  type SuggestedQuestion,
  type SuggestQuestionsOutput,
} from '#/features/questions/ai/question-tools'

type SuggestedQuestionInput = z.input<typeof suggestedQuestionSchema>

export function validateAndNormalizeSuggestedQuestions(
  questions: SuggestedQuestionInput[],
): SuggestQuestionsOutput {
  const normalized: SuggestedQuestion[] = []
  const errors: string[] = []

  for (let i = 0; i < questions.length; i++) {
    const raw = questions[i]
    const q = suggestedQuestionSchema.parse(raw)
    const preparedOptions =
      q.type === 'open_ended'
        ? []
        : q.options.map((opt, optIdx) => ({
            text: opt.text,
            isCorrect: q.type === 'mcq' ? Boolean(opt.isCorrect) : false,
            correctRank:
              q.type === 'reranking'
                ? (opt.correctRank ?? optIdx + 1)
                : undefined,
          }))

    const sortedOptions =
      q.type === 'reranking'
        ? [...preparedOptions]
            .sort((a, b) => (a.correctRank ?? 0) - (b.correctRank ?? 0))
            .map((opt, idx) => ({ ...opt, correctRank: idx + 1 }))
        : preparedOptions

    const candidate = {
      ...q,
      options: sortedOptions,
      mediaFileIds: [],
    }

    const parsed = createQuestionSchema.safeParse(candidate)
    if (!parsed.success) {
      const issueMsg = parsed.error.issues[0]?.message ?? 'بيانات السؤال غير صالحة'
      errors.push(`السؤال ${i + 1}: ${issueMsg}`)
      continue
    }

    normalized.push({
      type: parsed.data.type,
      content: parsed.data.content,
      timeLimitSeconds: parsed.data.timeLimitSeconds,
      requiredAnswersCount: parsed.data.requiredAnswersCount,
      allowMultipleCorrect: parsed.data.allowMultipleCorrect,
      pointsPerCorrect: parsed.data.pointsPerCorrect,
      rerankScoringMethod: parsed.data.rerankScoringMethod,
      rerankMaxPoints: parsed.data.rerankMaxPoints,
      options: parsed.data.options.map((o) => ({
        text: o.text,
        isCorrect: o.isCorrect,
        correctRank: o.correctRank,
      })),
    })
  }

  if (errors.length > 0) {
    return {
      accepted: false,
      questions: [],
      errors,
    }
  }

  return {
    accepted: true,
    questions: normalized,
    errors: [],
  }
}

export const suggestQuestionsTool = suggestQuestionsDef.server(
  async ({ questions }) => validateAndNormalizeSuggestedQuestions(questions),
)
