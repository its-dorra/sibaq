import { createServerFn } from '@tanstack/react-start'
import { hashPassword } from 'better-auth/crypto'
import { z } from 'zod'
import { resetPlayerPasswordSchema } from '#/schemas/auth.schema'
import { paginationSchema } from '#/schemas/pagination.schema'
import { managerMiddleware } from '#/server/auth/middleware'
import {
  kickPlayerInDb,
  listRegisteredPlayers,
  resetPlayerPasswordInDb,
} from '#/server/db/queries/player.queries'
import { getCompetitionDo } from '#/server/realtime/do-client'
import { tryDeliverRealtimeEvent } from '#/server/realtime/outbox'

export const getPlayers = createServerFn({ method: 'GET' })
  .middleware([managerMiddleware])
  .validator(paginationSchema)
  .handler(async ({ data }) => {
    const [result, connected] = await Promise.all([
      listRegisteredPlayers(data),
      getCompetitionDo().getConnectedPlayers(),
    ])

    const connectedSet = new Set(connected.map((c) => c.userId))
    return {
      ...result,
      items: result.items.map((p) => ({
        id: p.id,
        username: p.username,
        name: p.name,
        isKicked: p.isKicked,
        isConnected: connectedSet.has(p.id),
        createdAtMs: p.createdAt.getTime(),
      })),
    }
  })

export const kickPlayer = createServerFn({ method: 'POST' })
  .middleware([managerMiddleware])
  .validator(z.object({ userId: z.string().min(1) }))
  .handler(async ({ data }) => {
    const { eventId } = await kickPlayerInDb(data.userId)
    if (!eventId) return { ok: true, realtimePending: false }
    const realtimePending = await tryDeliverRealtimeEvent(eventId)
    return { ok: true, realtimePending }
  })

export const resetPlayerPassword = createServerFn({ method: 'POST' })
  .middleware([managerMiddleware])
  .validator(resetPlayerPasswordSchema)
  .handler(async ({ data }) => {
    const passwordHash = await hashPassword(data.newPassword)
    await resetPlayerPasswordInDb(data.userId, passwordHash)
    return { ok: true }
  })
