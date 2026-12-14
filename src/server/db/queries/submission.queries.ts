import { eq } from 'drizzle-orm'
import type { DraftAnswerPayload } from '#/schemas/competition.schema'
import { getDb, type Database } from '#/server/db'
import { questions } from '#/server/db/schema'
import { finalizeSubmissionInD1 } from './submission-finalize'

export async function submitPlayerAnswerInDb(
  params: {
    questionId: string
    userId: string
    username: string
    payload: DraftAnswerPayload
    nowMs?: number
  },
  db: Database = getDb(),
) {
  const [question] = await db
    .select()
    .from(questions)
    .where(eq(questions.id, params.questionId))
    .limit(1)

  if (!question) throw new Error('السؤال غير موجود')
  if (question.status !== 'active') {
    throw new Error('السؤال غير نشط حالياً ولا يقبل إجابات')
  }

  const nowMs = params.nowMs ?? Date.now()
  if (!question.deadlineAt || nowMs > question.deadlineAt.getTime()) {
    throw new Error('انتهى الوقت المحدد للإجابة على هذا السؤال')
  }

  if (params.payload.type !== question.type) {
    throw new Error('نوع الإجابة لا يطابق نوع السؤال')
  }

  return finalizeSubmissionInD1({
    db,
    questionId: question.id,
    userId: params.userId,
    username: params.username,
    payload: params.payload,
    status: 'submitted',
    now: new Date(nowMs),
  })
}
