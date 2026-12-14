import { and, count, desc, eq, gte, lt, sql } from 'drizzle-orm'
import type { RankingFilterInput } from '#/schemas/ranking.schema'
import { getDb, type Database } from '#/server/db'
import { scores, user as userTable } from '#/server/db/schema'
import { getRankingPeriodBounds } from '#/server/utils/timezone'

export async function queryRankings(
  filter: RankingFilterInput,
  db: Database = getDb(),
  timeZone = 'Asia/Riyadh',
) {
  const { startMs, endMs, label } = getRankingPeriodBounds(
    filter.period,
    filter.offset,
    timeZone,
    filter,
  )

  const whereClause = and(
    eq(userTable.role, 'player'),
    eq(userTable.isKicked, false),
  )

  const [{ total }] = await db
    .select({ total: count() })
    .from(userTable)
    .where(whereClause)

  const offset = (filter.page - 1) * filter.pageSize

  const rows = await db
    .select({
      userId: userTable.id,
      username: userTable.username,
      name: userTable.name,
      totalPoints: sql<number>`coalesce(sum(${scores.points}), 0)`.as(
        'total_points',
      ),
      answeredCount: sql<number>`count(${scores.id})`.as('answered_count'),
    })
    .from(userTable)
    .leftJoin(
      scores,
      and(
        eq(scores.userId, userTable.id),
        eq(scores.isFinalized, true),
        gte(scores.awardedAt, new Date(startMs)),
        lt(scores.awardedAt, new Date(endMs)),
      ),
    )
    .where(whereClause)
    .groupBy(userTable.id)
    .orderBy(desc(sql`total_points`), userTable.name)
    .limit(filter.pageSize)
    .offset(offset)

  return {
    period: filter.period,
    offset: filter.offset,
    page: filter.page,
    pageSize: filter.pageSize,
    total: Number(total ?? 0),
    periodLabel: label,
    entries: rows.map((r, idx) => ({
      rank: offset + idx + 1,
      userId: r.userId,
      username: r.username,
      name: r.name,
      totalPoints: Number(r.totalPoints ?? 0),
      answeredCount: Number(r.answeredCount ?? 0),
    })),
  }
}
