import { useId, useState } from 'react'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { Label } from '#/components/ui/label'
import { getErrorMessage } from '#/lib/errors'
import { Switch } from '#/components/ui/switch'
import { Textarea } from '#/components/ui/textarea'
import type {
  PublicQuestionMedia,
  QuestionType,
} from '#/schemas/competition.schema'
import { createQuestionSchema } from '#/schemas/question.schema'
import { MediaUploader } from '#/features/media/components/MediaUploader'
import {
  QuestionOptionsEditor,
  type DraftOption,
} from './QuestionOptionsEditor'
import {
  useCreateQuestion,
  useUpdateQuestion,
} from '../hooks/use-question-mutations'
import type { getManagerQuestions } from '#/server/functions/questions/question.functions'

type ManagerQuestionItem = Awaited<
  ReturnType<typeof getManagerQuestions>
>['items'][number]

interface QuestionFormProps {
  initialQuestion?: ManagerQuestionItem | null
  onDone?: () => void
}

export function QuestionForm({ initialQuestion, onDone }: QuestionFormProps) {
  const formId = useId()
  const headingId = `${formId}-heading`
  const contentId = `${formId}-content`
  const timeId = `${formId}-time`
  const requiredAnswersId = `${formId}-required-answers`
  const pointsId = `${formId}-points`
  const multipleCorrectId = `${formId}-multiple-correct`
  const [type, setType] = useState<QuestionType>(
    initialQuestion?.type ?? 'mcq',
  )
  const [content, setContent] = useState(initialQuestion?.content ?? '')
  const [timeLimitSeconds, setTimeLimitSeconds] = useState(
    initialQuestion?.timeLimitSeconds ?? 60,
  )
  const [requiredAnswersCount, setRequiredAnswersCount] = useState(
    initialQuestion?.requiredAnswersCount ?? 1,
  )
  const [allowMultipleCorrect, setAllowMultipleCorrect] = useState(
    initialQuestion?.allowMultipleCorrect ?? false,
  )
  const [pointsPerCorrect, setPointsPerCorrect] = useState(
    initialQuestion?.pointsPerCorrect ?? 1,
  )
  const [options, setOptions] = useState<DraftOption[]>(
    initialQuestion?.options.length
      ? initialQuestion.options.map((o) => ({
          text: o.text,
          isCorrect: o.isCorrect,
        }))
      : [
          { text: '', isCorrect: true },
          { text: '', isCorrect: false },
        ],
  )
  const [media, setMedia] = useState<PublicQuestionMedia[]>(
    initialQuestion?.media ?? [],
  )
  const [formError, setFormError] = useState<string | null>(null)

  const createMutation = useCreateQuestion()
  const updateMutation = useUpdateQuestion()
  const isPending = createMutation.isPending || updateMutation.isPending

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)

    const payload = {
      type,
      content,
      timeLimitSeconds: Number(timeLimitSeconds),
      requiredAnswersCount: Number(requiredAnswersCount),
      allowMultipleCorrect,
      pointsPerCorrect: Number(pointsPerCorrect),
      options:
        type === 'open_ended'
          ? []
          : options.map((o, idx) => ({
              text: o.text,
              isCorrect: type === 'mcq' ? o.isCorrect : false,
              correctRank: type === 'reranking' ? idx + 1 : undefined,
            })),
      mediaFileIds: media.map((m) => m.mediaFileId),
    }

    const parsed = createQuestionSchema.safeParse(payload)
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'يرجى مراجعة الحقول')
      return
    }

    if (initialQuestion) {
      updateMutation.mutate(
        { ...parsed.data, id: initialQuestion.id },
        { onSuccess: () => onDone?.() },
      )
    } else {
      createMutation.mutate(parsed.data, {
        onSuccess: () => {
          setContent('')
          setMedia([])
          setOptions([
            { text: '', isCorrect: true },
            { text: '', isCorrect: false },
          ])
          onDone?.()
        },
      })
    }
  }

  const mutationError =
    formError ??
    (createMutation.error
      ? getErrorMessage(createMutation.error)
      : updateMutation.error
        ? getErrorMessage(updateMutation.error)
        : null)

  return (
    <form
      onSubmit={handleSubmit}
      aria-labelledby={headingId}
      className="space-y-5 rounded-2xl border border-border bg-card p-5 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id={headingId} className="text-lg font-semibold">
          {initialQuestion ? 'تعديل المسودة' : 'إعداد سؤال جديد'}
        </h2>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['mcq', 'اختيار من متعدد'],
              ['open_ended', 'سؤال مفتوح'],
              ['reranking', 'إعادة ترتيب'],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setType(value)}
              className={`min-h-11 rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-150 ${
                type === value
                  ? 'bg-teal-700 text-white'
                  : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor={contentId}>نص السؤال</Label>
        <Textarea
          id={contentId}
          rows={3}
          placeholder="اكتب نص السؤال"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          required
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-2">
          <Label htmlFor={timeId}>المدة (بالثواني)</Label>
          <Input
            id={timeId}
            type="number"
            min={10}
            max={3600}
            value={timeLimitSeconds}
            onChange={(e) => setTimeLimitSeconds(Number(e.target.value))}
          />
        </div>

        {type === 'open_ended' && (
          <div className="space-y-2">
            <Label htmlFor={requiredAnswersId}>عدد الإجابات المطلوبة</Label>
            <Input
              id={requiredAnswersId}
              type="number"
              min={1}
              max={10}
              value={requiredAnswersCount}
              onChange={(e) => setRequiredAnswersCount(Number(e.target.value))}
            />
          </div>
        )}

        <div className="space-y-2">
          <Label htmlFor={pointsId}>نقاط لكل إجابة صحيحة</Label>
          <Input
            id={pointsId}
            type="number"
            min={1}
            max={100}
            value={pointsPerCorrect}
            onChange={(e) => setPointsPerCorrect(Number(e.target.value))}
          />
        </div>

        {type === 'mcq' && (
          <div className="flex items-center justify-between rounded-lg border border-zinc-200 dark:border-zinc-800 px-3 py-2">
            <Label htmlFor={multipleCorrectId} className="cursor-pointer">
              السماح بأكثر من إجابة صحيحة
            </Label>
            <Switch
              id={multipleCorrectId}
              checked={allowMultipleCorrect}
              onCheckedChange={setAllowMultipleCorrect}
            />
          </div>
        )}

      </div>

      {type !== 'open_ended' && (
        <QuestionOptionsEditor
          type={type}
          options={options}
          allowMultipleCorrect={allowMultipleCorrect}
          onOptionsChange={setOptions}
        />
      )}

      <div className="space-y-2">
        <p className="text-sm leading-none font-medium">
          الوسائط المرفقة (اختياري)
        </p>
        <MediaUploader items={media} onChange={setMedia} />
      </div>

      {mutationError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {mutationError}
        </div>
      )}

      <div className="flex items-center justify-end gap-2">
        {initialQuestion && onDone && (
          <Button type="button" variant="outline" onClick={onDone}>
            إلغاء
          </Button>
        )}
        <Button
          type="submit"
          disabled={isPending}
          className="bg-teal-700 hover:bg-teal-800 text-white"
        >
          {isPending
            ? 'جارٍ حفظ السؤال'
            : initialQuestion
              ? 'حفظ التعديلات'
              : 'حفظ كمسودة'}
        </Button>
      </div>
    </form>
  )
}
