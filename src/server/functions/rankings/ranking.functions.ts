import { env } from 'cloudflare:workers'
import { createServerFn } from '@tanstack/react-start'
import { APP_TIMEZONE } from '#/lib/format'
import { rankingFilterSchema } from '#/schemas/ranking.schema'
import { authMiddleware } from '#/server/auth/middleware'
import { getDb } from '#/server/db'
import { queryRankings } from '#/server/db/queries/ranking.queries'

export const getRankings = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .validator(rankingFilterSchema)
  .handler(async ({ data }) =>
    queryRankings(data, getDb(), env.APP_TIMEZONE || APP_TIMEZONE),
  )
