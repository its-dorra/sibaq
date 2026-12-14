import { useEffect, useState } from 'react'
import { ArrowDown, ArrowUp, CheckCircle2, Send } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { formatArabicNumber } from '#/lib/format'
import { getErrorMessage } from '#/lib/errors'
import type {
  ActiveQuestionDTO,
  DraftAnswerPayload,
} from '#/schemas/competition.schema'
import { useCompetitionSocket } from '#/features/competition/hooks/use-competition-socket'
import { useSubmitAnswer } from '../hooks/use-submit-answer'

function buildInitialPayload(
  question: ActiveQuestionDTO,
  myDraft: DraftAnswerPayload | null,
): DraftAnswerPayload {
  if (myDraft && myDraft.type === question.type) {
    return myDraft
  }
  if (question.type === 'open_ended') {
    return {
      type: 'open_ended',
      textAnswers: Array.from(
        { length: question.requiredAnswersCount },
        () => '',
      ),
    }
  }
  if (question.type === 'mcq') {
    return {
      type: 'mcq',
      selectedOptionIds: [],
    }
  }
  return {
    type: 'reranking',
    orderedOptionIds: question.options.map((o) => o.id),
  }
}

export function AnswerInput({ question }: { question: ActiveQuestionDTO }) {
  const { myDraft, hasSubmitted, sendDraft, clockOffsetMs, draftSyncStatus } =
    useCompetitionSocket()
  const submitMutation = useSubmitAnswer()

  const [payload, setPayload] = useState<DraftAnswerPayload>(() =>
    buildInitialPayload(question, myDraft),
  )
  useEffect(() => {
    setPayload(buildInitialPayload(question, myDraft))
  }, [question, myDraft])

  const isExpired = Date.now() + clockOffsetMs > question.deadlineAtMs
  const disabled = hasSubmitted || isExpired || submitMutation.isPending

  const scheduleDraftSync = (next: DraftAnswerPayload) => {
    setPayload(next)
    sendDraft(question.id, next)
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (disabled) return
    submitMutation.mutate({ questionId: question.id, payload })
  }

  if (hasSubmitted) {
    return (
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/40 p-5 text-center space-y-2">
        <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" />
        <p className="font-semibold text-emerald-900 dark:text-emerald-200">
          تم استلام إجابتك بنجاح
        </p>
        <p className="text-sm text-emerald-700 dark:text-emerald-300">
          ستنتهي الجولة عند إجابة جميع اللاعبين أو عند انتهاء الوقت
        </p>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {payload.type === 'open_ended' && (
        <div className="space-y-2">
          {payload.textAnswers.map((val, idx) => (
            <div key={idx} className="space-y-1">
              <label className="text-xs font-medium text-zinc-500">
                الإجابة {formatArabicNumber(idx + 1)}
              </label>
              <Input
                disabled={disabled}
                placeholder={`اكتب الإجابة ${formatArabicNumber(idx + 1)}`}
                value={val}
                onChange={(e) => {
                  const nextAnswers = [...payload.textAnswers]
                  nextAnswers[idx] = e.target.value
                  scheduleDraftSync({
                    type: 'open_ended',
                    textAnswers: nextAnswers,
                  })
                }}
              />
            </div>
          ))}
        </div>
      )}

      {payload.type === 'mcq' && (
        <div className="space-y-2">
          {question.options.map((opt) => {
            const checked = payload.selectedOptionIds.includes(opt.id)
            return (
              <label
                key={opt.id}
                className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition-colors duration-150 ${
                  checked
                    ? 'border-teal-600 bg-teal-50/70 dark:bg-teal-950/40'
                    : 'border-border bg-card hover:bg-muted'
                } ${disabled ? 'opacity-60 cursor-not-allowed' : ''}`}
              >
                <input
                  type={question.allowMultipleCorrect ? 'checkbox' : 'radio'}
                  name={`mcq-${question.id}`}
                  disabled={disabled}
                  checked={checked}
                  onChange={() => {
                    const nextIds = question.allowMultipleCorrect
                      ? checked
                        ? payload.selectedOptionIds.filter((id) => id !== opt.id)
                        : [...payload.selectedOptionIds, opt.id]
                      : [opt.id]
                    scheduleDraftSync({
                      type: 'mcq',
                      selectedOptionIds: nextIds,
                    })
                  }}
                  className="h-4 w-4 accent-teal-700"
                />
                <span className="font-medium text-zinc-900 dark:text-zinc-100">
                  {opt.text}
                </span>
              </label>
            )
          })}
        </div>
      )}

      {payload.type === 'reranking' && (
        <div className="space-y-2">
          {payload.orderedOptionIds.map((optId, idx) => {
            const opt = question.options.find((o) => o.id === optId)
            if (!opt) return null
            return (
              <div
                key={optId}
                className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-3"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-teal-700 text-xs font-semibold text-white">
                    {formatArabicNumber(idx + 1)}
                  </span>
                  <span className="font-medium">{opt.text}</span>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={disabled || idx === 0}
                    onClick={() => {
                      const next = [...payload.orderedOptionIds]
                      const [moved] = next.splice(idx, 1)
                      next.splice(idx - 1, 0, moved)
                      scheduleDraftSync({
                        type: 'reranking',
                        orderedOptionIds: next,
                      })
                    }}
                  >
                    <ArrowUp className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={
                      disabled || idx === payload.orderedOptionIds.length - 1
                    }
                    onClick={() => {
                      const next = [...payload.orderedOptionIds]
                      const [moved] = next.splice(idx, 1)
                      next.splice(idx + 1, 0, moved)
                      scheduleDraftSync({
                        type: 'reranking',
                        orderedOptionIds: next,
                      })
                    }}
                  >
                    <ArrowDown className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {submitMutation.error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {getErrorMessage(submitMutation.error)}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-zinc-500" role="status" aria-live="polite">
          {draftSyncStatus === 'saving'
            ? 'جارٍ حفظ المسودة'
            : draftSyncStatus === 'saved'
              ? 'تم حفظ المسودة على الخادم'
              : draftSyncStatus === 'offline'
                ? 'غير متصل؛ ستتم مزامنة المسودة عند عودة الاتصال'
                : draftSyncStatus === 'error'
                  ? 'تعذر تأكيد حفظ آخر تعديل'
                  : 'تُحفظ المسودة تلقائياً أثناء الكتابة'}
        </span>
        <Button
          type="submit"
          disabled={disabled}
          className="bg-teal-700 hover:bg-teal-800 text-white"
        >
          <Send className="h-4 w-4 ms-2" />
          {submitMutation.isPending ? 'جارٍ الإرسال' : 'إرسال الإجابة'}
        </Button>
      </div>
    </form>
  )
}
