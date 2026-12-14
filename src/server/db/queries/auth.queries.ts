import { and, eq, notExists } from 'drizzle-orm'
import { getDb, type Database } from '#/server/db'
import { competitions, user as userTable } from '#/server/db/schema'

export async function findManagerAccount(db: Database = getDb()) {
  const [manager] = await db
    .select({ id: userTable.id })
    .from(userTable)
    .where(eq(userTable.role, 'manager'))
    .limit(1)
  return Boolean(manager)
}

export async function promoteUserToManagerAndInitCompetition(
  userId: string,
  db: Database = getDb(),
) {
  const now = new Date()

  const [promotedUser] = await db
    .update(userTable)
    .set({ role: 'manager', updatedAt: now })
    .where(
      and(
        eq(userTable.id, userId),
        notExists(
          db
            .select({ id: userTable.id })
            .from(userTable)
            .where(eq(userTable.role, 'manager')),
        ),
      ),
    )
    .returning({ id: userTable.id })

  if (!promotedUser) {
    throw new Error('حساب المدير مُعدّ مسبقاً ولا يمكن إنشاء مدير آخر')
  }

  const [existingComp] = await db
    .select({ id: competitions.id })
    .from(competitions)
    .limit(1)

  if (!existingComp) {
    await db.insert(competitions).values({
      id: 'main',
      title: 'مسابقة سباق',
      status: 'idle',
      createdAt: now,
      updatedAt: now,
    })
  }
}
