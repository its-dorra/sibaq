import { useState } from 'react'
import { CheckCheck, Plus } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { ErrorAlert } from '#/components/ui/error-alert'
import { getErrorMessage } from '#/lib/errors'
import { formatArabicNumber } from '#/lib/format'
import type { SuggestedQuestion } from '#/features/questions/ai/question-tools'
import { useCreateQuestion } from '#/features/questions/hooks/use-question-mutations'
import {
  SuggestedQuestionCard,
  type SuggestedQuestionCardItem,
} from './SuggestedQuestionCard'

interface SuggestedQuestionsBatchProps {
  questions: SuggestedQuestion[]
}

export function SuggestedQuestionsBatch({
  questions,
}: SuggestedQuestionsBatchProps) {
  const [items, setItems] = useState<SuggestedQuestionCardItem[]>(() =>
    questions.map((question) => ({
      question,
      added: false,
      dismissed: false,
    })),
  )
  const [addingIndex, setAddingIndex] = useState<number | null>(null)
  const [isAddingAll, setIsAddingAll] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const createQuestion = useCreateQuestion()

  const activeItems = items.filter((item) => !item.dismissed)
  const pendingCount = activeItems.filter((item) => !item.added).length

  if (activeItems.length === 0) {
    return (
      <p className="text-xs text-muted-foreground">
        تمت إزالة جميع الأسئلة المقترحة في هذه المجموعة.
      </p>
    )
  }

  const addSingle = async (idx: number) => {
    const target = items[idx]
    if (!target || target.added || target.dismissed) return

    setErrorMsg(null)
    setAddingIndex(idx)
    try {
      await createQuestion.mutateAsync({
        ...target.question,
        mediaFileIds: [],
      })
      setItems((prev) =>
        prev.map((item, i) => (i === idx ? { ...item, added: true } : item)),
      )
    } catch (err) {
      setErrorMsg(getErrorMessage(err))
    } finally {
      setAddingIndex(null)
    }
  }

  const addAll = async () => {
    setErrorMsg(null)
    setIsAddingAll(true)
    try {
      for (let i = 0; i < items.length; i++) {
        const current = items[i]
        if (current.added || current.dismissed) continue
        await createQuestion.mutateAsync({
          ...current.question,
          mediaFileIds: [],
        })
        setItems((prev) =>
          prev.map((item, idx) => (idx === i ? { ...item, added: true } : item)),
        )
      }
    } catch (err) {
      setErrorMsg(getErrorMessage(err))
    } finally {
      setIsAddingAll(false)
    }
  }

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">
          الأسئلة المقترحة ({formatArabicNumber(activeItems.length)})
        </span>
        {activeItems.length > 1 && (
          <Button
            type="button"
            size="sm"
            variant={pendingCount === 0 ? 'secondary' : 'outline'}
            disabled={pendingCount === 0 || isAddingAll || addingIndex !== null}
            onClick={() => void addAll()}
            className="h-7 px-2.5 text-xs"
          >
            {pendingCount === 0 ? (
              <>
                <CheckCheck className="h-3.5 w-3.5 ms-1" />
                تمت إضافة الكل
              </>
            ) : (
              <>
                <Plus className="h-3.5 w-3.5 ms-1" />
                إضافة الكل للمسودات ({formatArabicNumber(pendingCount)})
              </>
            )}
          </Button>
        )}
      </div>

      {errorMsg && <ErrorAlert error={errorMsg} />}

      <div className="space-y-2.5">
        {items.map((item, idx) => (
          <SuggestedQuestionCard
            key={idx}
            index={idx}
            item={item}
            isAdding={isAddingAll || addingIndex === idx}
            onUpdate={(updated) =>
              setItems((prev) =>
                prev.map((curr, i) =>
                  i === idx ? { ...curr, question: updated, added: false } : curr,
                ),
              )
            }
            onAdd={() => void addSingle(idx)}
            onDismiss={() =>
              setItems((prev) =>
                prev.map((curr, i) =>
                  i === idx ? { ...curr, dismissed: true } : curr,
                ),
              )
            }
          />
        ))}
      </div>
    </div>
  )
}
