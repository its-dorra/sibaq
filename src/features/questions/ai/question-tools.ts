import { toolDefinition } from '@tanstack/ai'
import { z } from 'zod'
import {
  questionTypeSchema,
  rerankScoringMethodSchema,
} from '#/schemas/competition.schema'

export const suggestedOptionSchema = z.object({
  text: z.string().trim().min(1).max(300),
  isCorrect: z.boolean().default(false),
  correctRank: z.number().int().min(1).optional(),
})

export const suggestedQuestionSchema = z.object({
  type: questionTypeSchema,
  content: z.string().trim().min(3).max(2000),
  timeLimitSeconds: z.number().int().min(10).max(3600).default(60),
  requiredAnswersCount: z.number().int().min(1).max(10).default(1),
  allowMultipleCorrect: z.boolean().default(false),
  pointsPerCorrect: z.number().int().min(1).max(100).default(1),
  rerankScoringMethod: rerankScoringMethodSchema.default('exact_position'),
  rerankMaxPoints: z.number().int().min(1).max(100).default(10),
  options: z.array(suggestedOptionSchema).default([]),
})

export type SuggestedQuestion = z.infer<typeof suggestedQuestionSchema>

export const suggestQuestionsInputSchema = z.object({
  questions: z
    .array(suggestedQuestionSchema)
    .min(1)
    .max(20)
    .meta({ description: 'قائمة الأسئلة المقترحة ليراجعها المدير ويعدلها أو يضيفها' }),
})

export const suggestQuestionsOutputSchema = z.object({
  accepted: z.boolean(),
  questions: z.array(suggestedQuestionSchema).default([]),
  errors: z.array(z.string()).default([]),
})

export type SuggestQuestionsOutput = z.infer<typeof suggestQuestionsOutputSchema>

export const suggestQuestionsDef = toolDefinition({
  name: 'suggest_questions',
  description:
    'اقتراح سؤال واحد أو أكثر (اختيار من متعدد، سؤال مفتوح، أو إعادة ترتيب) لعرضها على المدير في الدردشة بحيث يمكنه تعديلها وإضافتها إلى مسودات المسابقة.',
  inputSchema: suggestQuestionsInputSchema,
  outputSchema: suggestQuestionsOutputSchema,
})
