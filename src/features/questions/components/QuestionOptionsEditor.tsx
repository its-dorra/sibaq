import type { Dispatch, SetStateAction } from 'react'
import { useId } from 'react'
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import type { QuestionType } from '#/schemas/competition.schema'
import { formatArabicNumber } from '#/lib/format'

export interface DraftOption {
  text: string
  isCorrect: boolean
}

export function QuestionOptionsEditor({
  type,
  options,
  allowMultipleCorrect,
  onOptionsChange,
}: {
  type: Exclude<QuestionType, 'open_ended'>
  options: DraftOption[]
  allowMultipleCorrect: boolean
  onOptionsChange: Dispatch<SetStateAction<DraftOption[]>>
}) {
  const correctOptionGroupName = useId()
  const optionsHeadingId = useId()

  const moveOption = (index: number, delta: -1 | 1) => {
    onOptionsChange((currentOptions) => {
      const target = index + delta
      if (target < 0 || target >= currentOptions.length) return currentOptions

      const next = [...currentOptions]
      const [moved] = next.splice(index, 1)
      next.splice(target, 0, moved)
      return next
    })
  }

  return (
    <div
      role="group"
      aria-labelledby={optionsHeadingId}
      className="space-y-2"
    >
      <div className="flex items-center justify-between">
        <p id={optionsHeadingId} className="text-sm leading-none font-medium">
          {type === 'mcq'
            ? 'الخيارات (حدّد الإجابات الصحيحة)'
            : 'العناصر بالترتيب الصحيح (من الأعلى للأسفل)'}
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() =>
            onOptionsChange((currentOptions) => [
              ...currentOptions,
              { text: '', isCorrect: false },
            ])
          }
        >
          <Plus className="h-4 w-4 ms-1" />
          إضافة خيار
        </Button>
      </div>

      <div className="space-y-2">
        {options.map((option, index) => {
          const optionNumber = formatArabicNumber(index + 1)

          return (
            <div key={index} className="flex items-center gap-2">
              {type === 'mcq' ? (
                <input
                  type={allowMultipleCorrect ? 'checkbox' : 'radio'}
                  name={correctOptionGroupName}
                  checked={option.isCorrect}
                  onChange={(event) => {
                    const isCorrect = event.target.checked
                    onOptionsChange((currentOptions) =>
                      allowMultipleCorrect
                        ? currentOptions.map((currentOption, currentIndex) =>
                            currentIndex === index
                              ? { ...currentOption, isCorrect }
                              : currentOption,
                          )
                        : currentOptions.map((currentOption, currentIndex) => ({
                            ...currentOption,
                            isCorrect: currentIndex === index,
                          })),
                    )
                  }}
                  aria-label={`تحديد الخيار ${optionNumber} كإجابة صحيحة`}
                  className="h-4 w-4 accent-teal-700"
                />
              ) : (
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-zinc-100 text-xs font-semibold dark:bg-zinc-800">
                  {optionNumber}
                </span>
              )}

              <Input
                placeholder={`الخيار ${optionNumber}`}
                value={option.text}
                onChange={(event) =>
                  onOptionsChange((currentOptions) =>
                    currentOptions.map((currentOption, currentIndex) =>
                      currentIndex === index
                        ? { ...currentOption, text: event.target.value }
                        : currentOption,
                    ),
                  )
                }
              />

              {type === 'reranking' && (
                <>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => moveOption(index, -1)}
                    disabled={index === 0}
                    aria-label={`نقل الخيار ${optionNumber} للأعلى`}
                  >
                    <ArrowUp className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => moveOption(index, 1)}
                    disabled={index === options.length - 1}
                    aria-label={`نقل الخيار ${optionNumber} للأسفل`}
                  >
                    <ArrowDown className="h-4 w-4" />
                  </Button>
                </>
              )}

              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={options.length <= 2}
                onClick={() =>
                  onOptionsChange((currentOptions) =>
                    currentOptions.filter(
                      (_, currentIndex) => currentIndex !== index,
                    ),
                  )
                }
                aria-label={`حذف الخيار ${optionNumber}`}
              >
                <Trash2 className="h-4 w-4 text-red-500" />
              </Button>
            </div>
          )
        })}
      </div>
    </div>
  )
}
