import { useRouteContext } from '@tanstack/react-router'
import { Radio } from 'lucide-react'
import { useCompetitionSocket } from '../hooks/use-competition-socket'
import { QuestionTimer } from './QuestionTimer'
import { LastRoundResult } from './LastRoundResult'
import { MediaPreview } from '#/features/media/components/MediaPreview'
import { AnswerInput } from '#/features/submissions/components/AnswerInput'

export function LiveQuestionStage() {
  const { user } = useRouteContext({ from: '/_app' })
  const {
    activeQuestion,
    clockOffsetMs,
    lastAutoGradedQuestionId,
  } = useCompetitionSocket()

  if (!activeQuestion) {
    return (
      <div className="space-y-4">
        {user.role === 'player' && lastAutoGradedQuestionId && (
          <LastRoundResult questionId={lastAutoGradedQuestionId} />
        )}
        <div className="space-y-2 rounded-2xl border border-dashed border-border bg-muted p-8 text-center">
          <Radio className="mx-auto h-8 w-8 text-teal-600/70" />
          <h3 className="text-lg font-semibold text-zinc-800 dark:text-zinc-200">
            لا يوجد سؤال نشط حالياً
          </h3>
          <p className="text-sm text-zinc-500">
            {user.role === 'manager'
              ? 'انشر سؤالاً من قائمة المسودات ليظهر لجميع اللاعبين فوراً.'
              : 'بانتظار نشر السؤال التالي من مدير المسابقة'}
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-5 rounded-2xl border border-border border-s-2 border-s-teal-700 bg-card p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="inline-flex items-center gap-2 rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800 dark:bg-teal-950 dark:text-teal-200">
          <span aria-hidden="true" className="h-2 w-2 rounded-full bg-emerald-500" />
          سؤال مباشر الآن
        </span>
        <QuestionTimer
          deadlineAtMs={activeQuestion.deadlineAtMs}
          clockOffsetMs={clockOffsetMs}
        />
      </div>

      <h2 className="text-xl font-semibold leading-relaxed text-zinc-900 dark:text-zinc-50">
        {activeQuestion.content}
      </h2>

      {activeQuestion.media.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {activeQuestion.media.map((m) => (
            <MediaPreview key={m.mediaFileId} media={m} />
          ))}
        </div>
      )}

      {user.role === 'player' ? (
        <AnswerInput question={activeQuestion} />
      ) : (
        <div className="rounded-xl bg-muted p-4 text-sm text-muted-foreground">
          السؤال معروض حالياً للاعبين. يمكنك إنهاؤه مبكراً أو إلغاؤه من لوحة الأسئلة.
        </div>
      )}
    </div>
  )
}
