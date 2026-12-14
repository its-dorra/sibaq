import { z } from 'zod'

export const evaluateSubmissionSchema = z.object({
  submissionId: z.string().min(1),
  marks: z
    .array(
      z.object({
        submissionAnswerId: z.string().min(1),
        isCorrect: z.boolean(),
        pointsAwarded: z.number().int().min(0).max(1000),
      }),
    )
    .min(1),
})

export type EvaluateSubmissionInput = z.infer<typeof evaluateSubmissionSchema>
