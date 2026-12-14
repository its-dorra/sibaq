import { z } from 'zod'

export const questionTypeSchema = z.enum(['open_ended', 'mcq', 'reranking'])
export type QuestionType = z.infer<typeof questionTypeSchema>

export const questionStatusSchema = z.enum([
  'draft',
  'active',
  'closed',
  'evaluating',
  'completed',
  'cancelled',
])
export type QuestionStatus = z.infer<typeof questionStatusSchema>

export const rerankScoringMethodSchema = z.enum([
  'exact_position',
  'adjacent_pairs',
  'kendall_tau',
])
export type RerankScoringMethod = z.infer<typeof rerankScoringMethodSchema>

export const draftAnswerPayloadSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('open_ended'),
    textAnswers: z.array(z.string()),
  }),
  z.object({
    type: z.literal('mcq'),
    selectedOptionIds: z.array(z.string()),
  }),
  z.object({
    type: z.literal('reranking'),
    orderedOptionIds: z.array(z.string()),
  }),
])
export type DraftAnswerPayload = z.infer<typeof draftAnswerPayloadSchema>

export const clientWsMessageSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('draft:save'),
    questionId: z.string().min(1),
    revision: z.number().int().positive(),
    payload: draftAnswerPayloadSchema,
  }),
  z.object({
    type: z.literal('ping'),
  }),
])
export type ClientWsMessage = z.infer<typeof clientWsMessageSchema>

export interface ConnectedPlayer {
  userId: string
  username: string
  name: string
  role: 'manager' | 'player'
}

export interface PublicQuestionOption {
  id: string
  text: string
  displayOrder: number
}

export interface PublicQuestionMedia {
  id: string
  mediaFileId: string
  mediaType: 'image' | 'audio' | 'video'
  fileName: string
  mimeType: string
}

export interface ActiveQuestionDTO {
  id: string
  type: QuestionType
  status: QuestionStatus
  content: string
  timeLimitSeconds: number
  requiredAnswersCount: number
  allowMultipleCorrect: boolean
  pointsPerCorrect: number
  rerankScoringMethod: RerankScoringMethod
  rerankMaxPoints: number
  publishedAtMs: number
  deadlineAtMs: number
  options: PublicQuestionOption[]
  media: PublicQuestionMedia[]
}

export interface CompetitionSnapshot {
  activeQuestion: ActiveQuestionDTO | null
  lastAutoGradedQuestionId: string | null
  connectedPlayers: ConnectedPlayer[]
  myDraft: DraftAnswerPayload | null
  hasSubmitted: boolean
  serverTimeMs: number
}

export type ServerWsEvent =
  | { type: 'competition:state'; state: CompetitionSnapshot }
  | { type: 'question:published'; question: ActiveQuestionDTO; serverTimeMs: number }
  | {
      type: 'question:closed'
      questionId: string
      reason: 'expired' | 'cancelled' | 'manual' | 'all-submitted'
      questionType: QuestionType
      pendingSubmissionsCount?: number
    }
  | { type: 'player:joined'; player: ConnectedPlayer }
  | { type: 'player:left'; userId: string }
  | { type: 'player:kicked'; userId: string }
  | {
      type: 'draft:ack'
      questionId: string
      revision: number
      savedAt: number
    }
  | {
      type: 'submission:created'
      questionId: string
      userId: string
      username: string
    }
  | {
      type: 'submission:evaluated'
      questionId: string
      userId: string
      totalPoints?: number
    }
  | { type: 'evaluation:completed'; questionId: string }
  | {
      type: 'question:score-revoked'
      questionId: string
      reason: 'cancelled' | 'deleted'
    }
  | { type: 'pong' }
  | { type: 'error'; message: string }
