import { z } from 'zod'

export const historyCursorSchema = z.object({
  publishedAtMs: z.number().int(),
  questionId: z.string().min(1),
})

export const historyDateSchema = z.iso.date()

export const historySearchSchema = z.object({
  date: z.union([historyDateSchema, z.literal("all")]).optional(),
})

export const historyPaginationSchema = z.object({
  cursor: historyCursorSchema.nullable().optional(),
  pageSize: z.number().int().min(1).max(50).default(10),
  date: historyDateSchema.optional(),
})

export type HistoryCursor = z.infer<typeof historyCursorSchema>
export type HistoryPaginationInput = z.infer<typeof historyPaginationSchema>
