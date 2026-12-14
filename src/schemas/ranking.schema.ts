import { z } from 'zod'
import { historyDateSchema } from './history.schema'

const rankingMonthSchema = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'اختر شهرًا صالحًا بصيغة السنة والشهر')

export const rankingFilterSchema = z
  .object({
    period: z.enum(['day', 'week', 'month']).default('day'),
    offset: z.number().int().min(-120).max(0).default(0),
    page: z.number().int().min(1).default(1),
    pageSize: z.number().int().min(1).max(50).default(20),
    date: historyDateSchema.optional(),
    weekDate: historyDateSchema.optional(),
    month: rankingMonthSchema.optional(),
  })

export type RankingFilterInput = z.infer<typeof rankingFilterSchema>
