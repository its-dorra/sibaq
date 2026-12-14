import type {
  ActiveQuestionDTO,
  ConnectedPlayer,
  DraftAnswerPayload,
} from '#/schemas/competition.schema'

export type ConnectionStatus =
  | 'connecting'
  | 'connected'
  | 'disconnected'
  | 'kicked'

export type DraftSyncStatus = 'idle' | 'saving' | 'saved' | 'offline' | 'error'

export interface CompetitionLiveState {
  status: ConnectionStatus
  activeQuestion: ActiveQuestionDTO | null
  lastAutoGradedQuestionId: string | null
  connectedPlayers: ConnectedPlayer[]
  myDraft: DraftAnswerPayload | null
  hasSubmitted: boolean
  clockOffsetMs: number
  draftSyncStatus: DraftSyncStatus
  lastEventMessage: string | null
  sendDraft: (questionId: string, payload: DraftAnswerPayload) => void
  markLocalSubmitted: (questionId: string) => void
}
