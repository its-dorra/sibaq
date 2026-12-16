import { z } from 'zod'
import {
  questionTypeSchema,
  rerankScoringMethodSchema,
} from './competition.schema'

export const questionOptionInputSchema = z.object({
  id: z.string().optional(),
  text: z.string().trim().min(1, 'نص الخيار مطلوب').max(300, 'نص الخيار طويل جداً'),
  isCorrect: z.boolean().default(false),
  correctRank: z.number().int().min(1).optional(),
})

export const createQuestionSchema = z
  .object({
    type: questionTypeSchema,
    content: z
      .string()
      .trim()
      .min(3, 'نص السؤال يجب أن يكون ٣ أحرف على الأقل')
      .max(2000, 'نص السؤال طويل جداً'),
    timeLimitSeconds: z
      .number()
      .int()
      .min(10, 'الحد الأدنى للوقت ١٠ ثوانٍ')
      .max(3600, 'الحد الأقصى للوقت ساعة واحدة'),
    requiredAnswersCount: z.number().int().min(1).max(10).default(1),
    allowMultipleCorrect: z.boolean().default(false),
    pointsPerCorrect: z.number().int().min(1).max(100).default(1),
    rerankScoringMethod: rerankScoringMethodSchema.default('exact_position'),
    rerankMaxPoints: z.number().int().min(1).max(100).default(10),
    options: z.array(questionOptionInputSchema).default([]),
    mediaFileIds: z.array(z.string()).max(4).default([]),
  })
  .superRefine((val, ctx) => {
    if (val.type === 'mcq') {
      if (val.options.length < 2) {
        ctx.addIssue({
          code: 'custom',
          message: 'سؤال الاختيار من متعدد يتطلب خيارين على الأقل',
          path: ['options'],
        })
      }
      const correctCount = val.options.filter((o) => o.isCorrect).length
      if (correctCount < 1) {
        ctx.addIssue({
          code: 'custom',
          message: 'يجب تحديد إجابة صحيحة واحدة على الأقل',
          path: ['options'],
        })
      }
      if (!val.allowMultipleCorrect && correctCount > 1) {
        ctx.addIssue({
          code: 'custom',
          message: 'السؤال مضبوط لإجابة صحيحة واحدة فقط',
          path: ['options'],
        })
      }
    }
    if (val.type === 'reranking' && val.options.length < 2) {
      ctx.addIssue({
        code: 'custom',
        message: 'سؤال إعادة الترتيب يتطلب عنصرين على الأقل',
        path: ['options'],
      })
    }
  })

export const updateQuestionSchema = createQuestionSchema.and(
  z.object({
    id: z.string().min(1),
  }),
)

export const questionIdSchema = z.object({
  questionId: z.string().min(1),
})

export const closeQuestionSchema = z.object({
  questionId: z.string().min(1),
  reason: z.enum(['manual', 'cancelled']),
})

export const managerQuestionGroupSchema = z.enum(['drafts', 'rounds'])

export type CreateQuestionInput = z.infer<typeof createQuestionSchema>
export type UpdateQuestionInput = z.infer<typeof updateQuestionSchema>
export type ManagerQuestionGroup = z.infer<typeof managerQuestionGroupSchema>
