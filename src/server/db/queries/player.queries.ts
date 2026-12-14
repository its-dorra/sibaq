import { and, count, desc, eq } from 'drizzle-orm'
import type { PaginationInput } from '#/schemas/pagination.schema'
import { executeD1Batch, getDb, type Database } from '#/server/db'
import {
  account as accountTable,
  realtimeOutbox,
  session as sessionTable,
  user as userTable,
} from '#/server/db/schema'

export async function listRegisteredPlayers(
  pagination: PaginationInput = { page: 1, pageSize: 20 },
  db: Database = getDb(),
) {
  const offset = (pagination.page - 1) * pagination.pageSize
  const [{ total }] = await db
    .select({ total: count() })
    .from(userTable)
    .where(eq(userTable.role, 'player'))

  const items = await db
    .select({
      id: userTable.id,
      username: userTable.username,
      name: userTable.name,
      isKicked: userTable.isKicked,
      createdAt: userTable.createdAt,
    })
    .from(userTable)
    .where(eq(userTable.role, 'player'))
    .orderBy(desc(userTable.createdAt))
    .limit(pagination.pageSize)
    .offset(offset)

  return {
    items,
    page: pagination.page,
    pageSize: pagination.pageSize,
    total: Number(total ?? 0),
  }
}

export async function kickPlayerInDb(
  userId: string,
  db: Database = getDb(),
) {
  const [target] = await db
    .select({
      id: userTable.id,
      role: userTable.role,
      isKicked: userTable.isKicked,
    })
    .from(userTable)
    .where(eq(userTable.id, userId))
    .limit(1)

  if (!target || target.role === 'manager') {
    throw new Error('لا يمكن طرد هذا الحساب')
  }

  if (target.isKicked) return { eventId: null }

  const now = new Date()
  const eventId = `player-kicked:${crypto.randomUUID()}`
  await executeD1Batch(db, [
    db
      .update(userTable)
      .set({ isKicked: true, updatedAt: now })
      .where(
        and(
          eq(userTable.id, userId),
          eq(userTable.role, 'player'),
          eq(userTable.isKicked, false),
        ),
      ),
    db.delete(sessionTable).where(eq(sessionTable.userId, userId)),
    db
      .insert(realtimeOutbox)
      .values({
        id: eventId,
        eventType: 'player:kicked',
        payload: JSON.stringify({ userId }),
        attempts: 0,
        nextAttemptAt: now,
        lockedUntil: null,
        lastError: null,
        createdAt: now,
      }),
  ])
  return { eventId }
}

export async function resetPlayerPasswordInDb(
  userId: string,
  passwordHash: string,
  db: Database = getDb(),
) {
  const [target] = await db
    .select({
      id: userTable.id,
      role: userTable.role,
    })
    .from(userTable)
    .where(eq(userTable.id, userId))
    .limit(1)

  if (!target || target.role !== 'player') {
    throw new Error('لا يمكن إعادة تعيين كلمة مرور هذا الحساب')
  }

  const [credentialAccount] = await db
    .select({ id: accountTable.id })
    .from(accountTable)
    .where(
      and(
        eq(accountTable.userId, userId),
        eq(accountTable.providerId, 'credential'),
      ),
    )
    .limit(1)

  if (!credentialAccount) {
    throw new Error('تعذّر العثور على بيانات تسجيل الدخول لهذا اللاعب')
  }

  const now = new Date()
  await executeD1Batch(db, [
    db
      .update(accountTable)
      .set({ password: passwordHash, updatedAt: now })
      .where(
        and(
          eq(accountTable.userId, userId),
          eq(accountTable.providerId, 'credential'),
        ),
      ),
    db.delete(sessionTable).where(eq(sessionTable.userId, userId)),
  ])
}
