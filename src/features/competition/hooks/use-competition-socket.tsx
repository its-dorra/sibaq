import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { toast } from 'sonner'
import { formatArabicNumber } from '#/lib/format'
import type {
  ActiveQuestionDTO,
  ConnectedPlayer,
  DraftAnswerPayload,
  ServerWsEvent,
} from '#/schemas/competition.schema'
import type {
  CompetitionLiveState,
  ConnectionStatus,
  DraftSyncStatus,
} from '../types'

interface PendingDraft {
  questionId: string
  payload: DraftAnswerPayload
  revision: number
}

const CompetitionSocketContext = createContext<CompetitionLiveState | null>(
  null,
)

export function CompetitionSocketProvider({
  userId,
  userRole,
  children,
}: {
  userId: string
  userRole: 'manager' | 'player'
  children: ReactNode
}) {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const wsRef = useRef<WebSocket | null>(null)
  const snapshotReadyRef = useRef(false)
  const pendingDraftRef = useRef<PendingDraft | null>(null)
  const draftRevisionRef = useRef(0)
  const draftTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const eventTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [status, setStatus] = useState<ConnectionStatus>('connecting')
  const [activeQuestion, setActiveQuestion] =
    useState<ActiveQuestionDTO | null>(null)
  const [lastAutoGradedQuestionId, setLastAutoGradedQuestionId] = useState<
    string | null
  >(null)
  const [connectedPlayers, setConnectedPlayers] = useState<ConnectedPlayer[]>(
    [],
  )
  const [myDraft, setMyDraft] = useState<DraftAnswerPayload | null>(null)
  const [hasSubmitted, setHasSubmitted] = useState(false)
  const [clockOffsetMs, setClockOffsetMs] = useState(0)
  const [draftSyncStatus, setDraftSyncStatus] =
    useState<DraftSyncStatus>('idle')
  const [lastEventMessage, setLastEventMessage] = useState<string | null>(null)

  const showEventMessage = (message: string) => {
    setLastEventMessage(message)
    if (eventTimerRef.current) clearTimeout(eventTimerRef.current)
    eventTimerRef.current = setTimeout(() => {
      setLastEventMessage(null)
      eventTimerRef.current = null
    }, 5000)
  }

  const transmitPendingDraft = (socket: WebSocket) => {
    const pending = pendingDraftRef.current
    if (
      !pending ||
      socket !== wsRef.current ||
      socket.readyState !== WebSocket.OPEN ||
      !snapshotReadyRef.current
    ) {
      return
    }

    try {
      socket.send(
        JSON.stringify({
          type: 'draft:save',
          questionId: pending.questionId,
          revision: pending.revision,
          payload: pending.payload,
        }),
      )
      setDraftSyncStatus('saving')
    } catch {
      setDraftSyncStatus('offline')
    }
  }

  useEffect(() => {
    let disposed = false
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null
    let pingTimer: ReturnType<typeof setInterval> | null = null
    let attempt = 0

    const connectWs = () => {
      if (disposed) return
      setStatus('connecting')
      snapshotReadyRef.current = false
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
      const ws = new WebSocket(`${protocol}//${window.location.host}/api/ws`)
      wsRef.current = ws

      ws.onopen = () => {
        if (disposed) {
          ws.close()
          return
        }
        pingTimer = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            try {
              ws.send(JSON.stringify({ type: 'ping' }))
            } catch {
              // The close handler will schedule a reconnect.
            }
          }
        }, 25_000)
      }

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data as string) as ServerWsEvent
          switch (data.type) {
            case 'competition:state': {
              snapshotReadyRef.current = true
              attempt = 0
              setStatus('connected')
              setActiveQuestion(data.state.activeQuestion)
              setLastAutoGradedQuestionId(
                data.state.activeQuestion
                  ? null
                  : data.state.lastAutoGradedQuestionId,
              )
              setConnectedPlayers(data.state.connectedPlayers)
              setHasSubmitted(data.state.hasSubmitted)
              setClockOffsetMs(data.state.serverTimeMs - Date.now())

              const pending = pendingDraftRef.current
              if (
                pending &&
                pending.questionId === data.state.activeQuestion?.id &&
                !data.state.hasSubmitted
              ) {
                setMyDraft(pending.payload)
                if (draftTimerRef.current) {
                  clearTimeout(draftTimerRef.current)
                  draftTimerRef.current = null
                }
                transmitPendingDraft(ws)
              } else {
                if (pending) pendingDraftRef.current = null
                setMyDraft(data.state.myDraft)
                setDraftSyncStatus(data.state.myDraft ? 'saved' : 'idle')
              }
              break
            }
            case 'question:published': {
              pendingDraftRef.current = null
              if (draftTimerRef.current) {
                clearTimeout(draftTimerRef.current)
                draftTimerRef.current = null
              }
              setActiveQuestion(data.question)
              setLastAutoGradedQuestionId(null)
              setMyDraft(null)
              setHasSubmitted(false)
              setDraftSyncStatus('idle')
              setClockOffsetMs(data.serverTimeMs - Date.now())
              showEventMessage('تم نشر سؤال جديد')
              void queryClient.invalidateQueries({ queryKey: ['questions'] })
              void queryClient.invalidateQueries({ queryKey: ['competition'] })
              break
            }
            case 'question:closed': {
              const lostDraft =
                pendingDraftRef.current?.questionId === data.questionId
              if (lostDraft) pendingDraftRef.current = null
              if (draftTimerRef.current) {
                clearTimeout(draftTimerRef.current)
                draftTimerRef.current = null
              }
              setActiveQuestion(null)
              setLastAutoGradedQuestionId(
                data.reason !== 'cancelled' &&
                  data.questionType !== 'open_ended'
                  ? data.questionId
                  : null,
              )
              if (lostDraft) setDraftSyncStatus('error')
              const closeMessage =
                data.reason === 'cancelled'
                  ? 'تم إلغاء السؤال الحالي'
                  : data.reason === 'all-submitted'
                    ? 'أجاب جميع اللاعبين، انتهت الجولة مبكراً'
                    : data.reason === 'manual'
                      ? 'أنهى المدير الجولة'
                      : 'انتهى وقت السؤال وأُغلق التسليم'
              showEventMessage(
                lostDraft
                  ? 'انتهى السؤال قبل تأكيد حفظ آخر تعديل للمسودة.'
                  : closeMessage,
              )
              const pendingCount = data.pendingSubmissionsCount ?? 0
              if (
                userRole === 'manager' &&
                data.reason !== 'cancelled' &&
                data.questionType === 'open_ended' &&
                pendingCount > 0
              ) {
                toast.info(
                  pendingCount === 1
                    ? 'أرسل لاعب إجابة على السؤال المفتوح وبانتظار التقييم'
                    : `أرسل ${formatArabicNumber(pendingCount)} لاعبين إجابات على السؤال المفتوح وبانتظار التقييم`,
                  {
                    action: {
                      label: 'الانتقال إلى التقييم',
                      onClick: () => {
                        void navigate({ to: '/manage/evaluations' })
                      },
                    },
                  },
                )
              }
              void queryClient.invalidateQueries({ queryKey: ['questions'] })
              void queryClient.invalidateQueries({ queryKey: ['submissions'] })
              void queryClient.invalidateQueries({ queryKey: ['evaluations'] })
              void queryClient.invalidateQueries({ queryKey: ['rankings'] })
              void queryClient.invalidateQueries({ queryKey: ['history'] })
              break
            }
            case 'player:joined': {
              setConnectedPlayers((prev) => {
                const filtered = prev.filter(
                  (player) => player.userId !== data.player.userId,
                )
                return [...filtered, data.player]
              })
              void queryClient.invalidateQueries({ queryKey: ['players'] })
              break
            }
            case 'player:left': {
              setConnectedPlayers((prev) =>
                prev.filter((player) => player.userId !== data.userId),
              )
              void queryClient.invalidateQueries({ queryKey: ['players'] })
              break
            }
            case 'player:kicked': {
              if (data.userId === userId) {
                setStatus('kicked')
                disposed = true
                ws.close()
              } else {
                setConnectedPlayers((prev) =>
                  prev.filter((player) => player.userId !== data.userId),
                )
                void queryClient.invalidateQueries({ queryKey: ['players'] })
              }
              break
            }
            case 'draft:ack': {
              const pending = pendingDraftRef.current
              if (
                pending?.questionId === data.questionId &&
                pending.revision === data.revision
              ) {
                pendingDraftRef.current = null
                setDraftSyncStatus('saved')
              }
              break
            }
            case 'submission:created': {
              if (data.userId === userId) {
                pendingDraftRef.current = null
                if (draftTimerRef.current) {
                  clearTimeout(draftTimerRef.current)
                  draftTimerRef.current = null
                }
                setHasSubmitted(true)
                setDraftSyncStatus('saved')
              }
              void queryClient.invalidateQueries({ queryKey: ['evaluations'] })
              void queryClient.invalidateQueries({ queryKey: ['submissions'] })
              break
            }
            case 'evaluation:completed': {
              showEventMessage('تم اعتماد تقييم الإجابات وتحديث النقاط')
              void queryClient.invalidateQueries({ queryKey: ['rankings'] })
              void queryClient.invalidateQueries({ queryKey: ['history'] })
              void queryClient.invalidateQueries({ queryKey: ['evaluations'] })
              void queryClient.invalidateQueries({ queryKey: ['questions'] })
              break
            }
            case 'submission:evaluated': {
              if (userRole === 'player' && data.userId === userId) {
                toast.success(
                  typeof data.totalPoints === 'number'
                    ? `تم تقييم إجابتك: حصلت على ${formatArabicNumber(data.totalPoints)} نقطة`
                    : 'تم تقييم إجابتك',
                  {
                    action: {
                      label: 'عرض السجل',
                      onClick: () => {
                        void navigate({ to: '/history' })
                      },
                    },
                  },
                )
              }
              void queryClient.invalidateQueries({ queryKey: ['rankings'] })
              void queryClient.invalidateQueries({ queryKey: ['history'] })
              void queryClient.invalidateQueries({ queryKey: ['evaluations'] })
              break
            }
            case 'question:score-revoked': {
              showEventMessage(
                data.reason === 'cancelled'
                  ? 'تم إلغاء السؤال وخصم نقاطه'
                  : 'تم حذف السؤال وتحديث النقاط',
              )
              void queryClient.invalidateQueries({ queryKey: ['rankings'] })
              void queryClient.invalidateQueries({ queryKey: ['history'] })
              void queryClient.invalidateQueries({ queryKey: ['questions'] })
              void queryClient.invalidateQueries({ queryKey: ['submissions'] })
              break
            }
            case 'error': {
              if (pendingDraftRef.current) setDraftSyncStatus('error')
              showEventMessage(data.message)
              break
            }
            case 'pong':
              break
          }
        } catch {
          // Ignore malformed server messages.
        }
      }

      ws.onclose = (event) => {
        if (pingTimer) {
          clearInterval(pingTimer)
          pingTimer = null
        }
        if (wsRef.current === ws) wsRef.current = null
        snapshotReadyRef.current = false
        if (event.code === 4003) {
          setStatus('kicked')
          return
        }
        if (pendingDraftRef.current) setDraftSyncStatus('offline')
        if (disposed) return
        setStatus('disconnected')
        const delay = Math.min(10_000, 1000 * Math.pow(2, attempt))
        attempt += 1
        reconnectTimer = setTimeout(connectWs, delay)
      }
    }

    connectWs()

    return () => {
      disposed = true
      if (reconnectTimer) clearTimeout(reconnectTimer)
      if (pingTimer) clearInterval(pingTimer)
      if (draftTimerRef.current) clearTimeout(draftTimerRef.current)
      if (eventTimerRef.current) clearTimeout(eventTimerRef.current)
      snapshotReadyRef.current = false
      wsRef.current?.close()
    }
  }, [navigate, queryClient, userId, userRole])

  const sendDraft = useCallback(
    (questionId: string, payload: DraftAnswerPayload) => {
      const pending: PendingDraft = {
        questionId,
        payload,
        revision: ++draftRevisionRef.current,
      }
      pendingDraftRef.current = pending
      setMyDraft(payload)
      setDraftSyncStatus('saving')

      if (draftTimerRef.current) clearTimeout(draftTimerRef.current)
      draftTimerRef.current = setTimeout(() => {
        draftTimerRef.current = null
        const socket = wsRef.current
        if (
          socket &&
          socket.readyState === WebSocket.OPEN &&
          snapshotReadyRef.current
        ) {
          transmitPendingDraft(socket)
        } else {
          setDraftSyncStatus('offline')
        }
      }, 350)
    },
    [],
  )

  const markLocalSubmitted = useCallback((questionId: string) => {
    if (pendingDraftRef.current?.questionId === questionId) {
      pendingDraftRef.current = null
    }
    if (draftTimerRef.current) {
      clearTimeout(draftTimerRef.current)
      draftTimerRef.current = null
    }
    setHasSubmitted(true)
    setDraftSyncStatus('saved')
  }, [])

  return (
    <CompetitionSocketContext.Provider
      value={{
        status,
        activeQuestion,
        lastAutoGradedQuestionId,
        connectedPlayers,
        myDraft,
        hasSubmitted,
        clockOffsetMs,
        draftSyncStatus,
        lastEventMessage,
        sendDraft,
        markLocalSubmitted,
      }}
    >
      {children}
    </CompetitionSocketContext.Provider>
  )
}

export function useCompetitionSocket(): CompetitionLiveState {
  const ctx = useContext(CompetitionSocketContext)
  if (!ctx) {
    throw new Error(
      'useCompetitionSocket must be used inside CompetitionSocketProvider',
    )
  }
  return ctx
}
