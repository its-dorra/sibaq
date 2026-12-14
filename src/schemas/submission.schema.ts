import { z } from 'zod'
import { draftAnswerPayloadSchema } from './competition.schema'

export const submitAnswerSchema = z.object({
  questionId: z.string().min(1),
  payload: draftAnswerPayloadSchema,
})

export type SubmitAnswerInput = z.infer<typeof submitAnswerSchema>
