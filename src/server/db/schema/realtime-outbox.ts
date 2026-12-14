import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'

export const realtimeOutbox = sqliteTable(
  'realtime_outbox',
  {
    id: text('id').primaryKey(),
    eventType: text('event_type', {
      enum: [
        'question:published',
        'submission:created',
        'submission:evaluated',
        'evaluation:completed',
        'question:score-revoked',
        'player:kicked',
      ],
    }).notNull(),
    payload: text('payload').notNull(),
    attempts: integer('attempts').notNull().default(0),
    nextAttemptAt: integer('next_attempt_at', { mode: 'timestamp_ms' }).notNull(),
    lockedUntil: integer('locked_until', { mode: 'timestamp_ms' }),
    lastError: text('last_error'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (table) => [
    index('realtime_outbox_retry_idx').on(
      table.nextAttemptAt,
      table.lockedUntil,
    ),
  ],
)
