import { useId, useState } from 'react'
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { Label } from '#/components/ui/label'
import { Switch } from '#/components/ui/switch'
import { Textarea } from '#/components/ui/textarea'
import { formatArabicNumber } from '#/lib/format'
import type { QuestionType } from '#/schemas/competition.schema'
import { createQuestionSchema } from '#/schemas/question.schema'
import type { SuggestedQuestion } from '#/features/questions/ai/question-tools'
import {
  QuestionOptionsEditor,
  type DraftOption,
} from './QuestionOptionsEditor'

const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  mcq: 'اختيار من متعدد',
  open_ended: 'سؤال مفتوح',
  reranking: 'إعادة ترتيب',
}

export interface SuggestedQuestionCardItem {
  question: SuggestedQuestion
  added: boolean
  dismissed: boolean
}

interface SuggestedQuestionCardProps {
  index: number
  item: SuggestedQuestionCardItem
  isAdding: boolean
  onUpdate: (updated: SuggestedQuestion) => void
  onAdd: () => void
  onDismiss: () => void
}

export function SuggestedQuestionCard({
  index,
  item,
  isAdding,
  onUpdate,
  onAdd,
  onDismiss,
}: SuggestedQuestionCardProps) {
  const { question, added, dismissed } = item
  const [isEditing, setIsEditing] = useState(false)

  const formId = useId()
  const contentId = `${formId}-content`
  const timeId = `${formId}-time`
  const pointsId = `${formId}-points`
  const requiredAnswersId = `${formId}-required`
  const multipleCorrectId = `${formId}-multiple`

  const [draftType, setDraftType] = useState<QuestionType>(question.type)
  const [draftContent, setDraftContent] = useState(question.content)
  const [draftTime, setDraftTime] = useState(question.timeLimitSeconds)
  const [draftPoints, setDraftPoints] = useState(question.pointsPerCorrect)
  const [draftRequired, setDraftRequired] = useState(
    question.requiredAnswersCount,
  )
  const [draftMultiple, setDraftMultiple] = useState(
    question.allowMultipleCorrect,
  )
  const [draftOptions, setDraftOptions] = useState<DraftOption[]>(
    question.options.length > 0
      ? question.options.map((o) => ({ text: o.text, isCorrect: o.isCorrect }))
      : [
          { text: '', isCorrect: true },
          { text: '', isCorrect: false },
        ],
  )
  const [editError, setEditError] = useState<string | null>(null)

  if (dismissed) {
    return null
  }

  const startEditing = () => {
    setDraftType(question.type)
    setDraftContent(question.content)
    setDraftTime(question.timeLimitSeconds)
    setDraftPoints(question.pointsPerCorrect)
    setDraftRequired(question.requiredAnswersCount)
    setDraftMultiple(question.allowMultipleCorrect)
    setDraftOptions(
      question.options.length > 0
        ? question.options.map((o) => ({
            text: o.text,
            isCorrect: o.isCorrect,
          }))
        : [
            { text: '', isCorrect: true },
            { text: '', isCorrect: false },
          ],
    )
    setEditError(null)
    setIsEditing(true)
  }

  const handleSaveEdit = () => {
    setEditError(null)
    const candidate = {
      type: draftType,
      content: draftContent,
      timeLimitSeconds: Number(draftTime),
      requiredAnswersCount: Number(draftRequired),
      allowMultipleCorrect: draftMultiple,
      pointsPerCorrect: Number(draftPoints),
      rerankScoringMethod: question.rerankScoringMethod,
      rerankMaxPoints: question.rerankMaxPoints,
      options:
        draftType === 'open_ended'
          ? []
          : draftOptions.map((o, idx) => ({
              text: o.text,
              isCorrect: draftType === 'mcq' ? o.isCorrect : false,
              correctRank: draftType === 'reranking' ? idx + 1 : undefined,
            })),
      mediaFileIds: [],
    }

    const parsed = createQuestionSchema.safeParse(candidate)
    if (!parsed.success) {
      setEditError(parsed.error.issues[0]?.message ?? 'يرجى مراجعة الحقول')
      return
    }

    onUpdate({
      type: parsed.data.type,
      content: parsed.data.content,
      timeLimitSeconds: parsed.data.timeLimitSeconds,
      requiredAnswersCount: parsed.data.requiredAnswersCount,
      allowMultipleCorrect: parsed.data.allowMultipleCorrect,
      pointsPerCorrect: parsed.data.pointsPerCorrect,
      rerankScoringMethod: parsed.data.rerankScoringMethod,
      rerankMaxPoints: parsed.data.rerankMaxPoints,
      options: parsed.data.options.map((o) => ({
        text: o.text,
        isCorrect: o.isCorrect,
        correctRank: o.correctRank,
      })),
    })
    setIsEditing(false)
  }

  if (isEditing) {
    return (
      <div className="space-y-3 rounded-xl border border-teal-300 bg-background p-3.5 shadow-sm dark:border-teal-800">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-teal-700 dark:text-teal-400">
            تعديل السؤال {formatArabicNumber(index + 1)}
          </span>
          <div className="flex flex-wrap gap-1">
            {(
              [
                ['mcq', 'اختيار من متعدد'],
                ['open_ended', 'سؤال مفتوح'],
                ['reranking', 'إعادة ترتيب'],
              ] as const
            ).map(([val, label]) => (
              <Button
                key={val}
                type="button"
                size="sm"
                variant={draftType === val ? 'default' : 'outline'}
                onClick={() => setDraftType(val)}
                className="h-7 px-2 text-xs"
              >
                {label}
              </Button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor={contentId} className="text-xs">
            نص السؤال
          </Label>
          <Textarea
            id={contentId}
            rows={2}
            value={draftContent}
            onChange={(e) => setDraftContent(e.target.value)}
            className="text-sm"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <Label htmlFor={timeId} className="text-xs">
              الوقت (ثانية)
            </Label>
            <Input
              id={timeId}
              type="number"
              min={10}
              max={3600}
              value={draftTime}
              onChange={(e) => setDraftTime(Number(e.target.value))}
              className="h-8 text-sm"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor={pointsId} className="text-xs">
              النقاط لكل إجابة
            </Label>
            <Input
              id={pointsId}
              type="number"
              min={1}
              max={100}
              value={draftPoints}
              onChange={(e) => setDraftPoints(Number(e.target.value))}
              className="h-8 text-sm"
            />
          </div>
        </div>

        {draftType === 'open_ended' && (
          <div className="space-y-1">
            <Label htmlFor={requiredAnswersId} className="text-xs">
              عدد الإجابات المطلوبة
            </Label>
            <Input
              id={requiredAnswersId}
              type="number"
              min={1}
              max={10}
              value={draftRequired}
              onChange={(e) => setDraftRequired(Number(e.target.value))}
              className="h-8 text-sm"
            />
          </div>
        )}

        {draftType === 'mcq' && (
          <div className="flex items-center gap-2">
            <Switch
              id={multipleCorrectId}
              checked={draftMultiple}
              onCheckedChange={(checked) => {
                setDraftMultiple(checked)
                if (!checked) {
                  setDraftOptions((prev) => {
                    const firstCorrect = prev.findIndex((o) => o.isCorrect)
                    const keepIdx = firstCorrect >= 0 ? firstCorrect : 0
                    return prev.map((o, idx) => ({
                      ...o,
                      isCorrect: idx === keepIdx,
                    }))
                  })
                }
              }}
            />
            <Label htmlFor={multipleCorrectId} className="text-xs">
              السماح بأكثر من إجابة صحيحة
            </Label>
          </div>
        )}

        {draftType !== 'open_ended' && (
          <QuestionOptionsEditor
            type={draftType}
            options={draftOptions}
            allowMultipleCorrect={draftMultiple}
            onOptionsChange={setDraftOptions}
          />
        )}

        {editError && (
          <p className="text-xs font-medium text-red-600 dark:text-red-400">
            {editError}
          </p>
        )}

        <div className="flex items-center justify-end gap-2 pt-1">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => setIsEditing(false)}
          >
            <X className="h-3.5 w-3.5 ms-1" />
            إلغاء
          </Button>
          <Button type="button" size="sm" onClick={handleSaveEdit}>
            <Check className="h-3.5 w-3.5 ms-1" />
            حفظ التعديل
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-2.5 rounded-xl border border-border bg-background p-3.5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-md bg-teal-50 px-2 py-0.5 text-xs font-medium text-teal-800 dark:bg-teal-950/60 dark:text-teal-300">
            {QUESTION_TYPE_LABELS[question.type]}
          </span>
          <span className="text-xs text-muted-foreground">
            {formatArabicNumber(question.timeLimitSeconds)} ث
          </span>
          <span className="text-xs text-muted-foreground">•</span>
          <span className="text-xs text-muted-foreground">
            {formatArabicNumber(question.pointsPerCorrect)} نقطة
          </span>
        </div>

        {added && (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
            <Check className="h-3 w-3" />
            تمت الإضافة
          </span>
        )}
      </div>

      <p className="text-sm font-medium leading-relaxed">{question.content}</p>

      {question.type === 'open_ended' ? (
        <p className="text-xs text-muted-foreground">
          عدد الإجابات المطلوبة:{' '}
          {formatArabicNumber(question.requiredAnswersCount)}
        </p>
      ) : (
        <ul className="space-y-1">
          {question.options.map((opt, optIdx) => (
            <li
              key={optIdx}
              className={`flex items-center gap-2 rounded-lg px-2.5 py-1 text-xs ${
                question.type === 'mcq' && opt.isCorrect
                  ? 'bg-emerald-50 font-medium text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200'
                  : 'bg-muted/50 text-foreground'
              }`}
            >
              {question.type === 'mcq' ? (
                <span
                  className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] ${
                    opt.isCorrect
                      ? 'bg-emerald-600 text-white'
                      : 'border border-border bg-background'
                  }`}
                >
                  {opt.isCorrect ? '✓' : ''}
                </span>
              ) : (
                <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded bg-muted text-[10px] font-semibold">
                  {formatArabicNumber(optIdx + 1)}
                </span>
              )}
              <span>{opt.text}</span>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={startEditing}
            disabled={isAdding}
            className="h-7 px-2.5 text-xs"
          >
            <Pencil className="h-3 w-3 ms-1" />
            تعديل
          </Button>
          {!added && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={onDismiss}
              disabled={isAdding}
              className="h-7 px-2 text-xs text-muted-foreground hover:text-destructive"
              aria-label="إزالة السؤال المقترح"
            >
              <Trash2 className="h-3 w-3" />
            </Button>
          )}
        </div>

        <Button
          type="button"
          size="sm"
          variant={added ? 'secondary' : 'default'}
          disabled={added || isAdding}
          onClick={onAdd}
          className="h-7 px-3 text-xs"
        >
          {added ? (
            <>
              <Check className="h-3.5 w-3.5 ms-1" />
              تمت الإضافة
            </>
          ) : (
            <>
              <Plus className="h-3.5 w-3.5 ms-1" />
              إضافة للمسودات
            </>
          )}
        </Button>
      </div>
    </div>
  )
}
