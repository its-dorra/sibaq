import { useEffect, useRef, useState } from 'react'
import { fetchServerSentEvents, useChat, type UIMessage } from '@tanstack/ai-react'
import { Loader2, RotateCcw, Send, Sparkles, Square } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { ErrorAlert } from '#/components/ui/error-alert'
import { Textarea } from '#/components/ui/textarea'
import type {
  SuggestedQuestion,
  SuggestQuestionsOutput,
} from '#/features/questions/ai/question-tools'
import { SuggestedQuestionsBatch } from './SuggestedQuestionsBatch'

const STARTER_PROMPTS = [
  'أضف ٣ أسئلة اختيار من متعدد في التاريخ الإسلامي',
  'أنشئ سؤال إعادة ترتيب عن مراحل تطور الحاسوب',
  'أضف سؤالاً مفتوحاً يتطلب ٣ إجابات عن عواصم عربية',
]

function extractSuggestedQuestions(part: {
  state: string
  input?: unknown
  output?: unknown
}): SuggestedQuestion[] | null {
  const output = part.output as SuggestQuestionsOutput | undefined
  if (output?.accepted && Array.isArray(output.questions) && output.questions.length > 0) {
    return output.questions
  }
  const input = part.input as { questions?: SuggestedQuestion[] } | undefined
  if (
    part.state === 'input-complete' &&
    Array.isArray(input?.questions) &&
    input.questions.length > 0
  ) {
    return input.questions
  }
  return null
}

export function QuestionAiChat() {
  const [input, setInput] = useState('')
  const [threadId, setThreadId] = useState(() => crypto.randomUUID())
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const { messages, sendMessage, isLoading, error, stop, clear } = useChat({
    connection: fetchServerSentEvents('/api/ai/questions'),
    threadId,
  })

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length, isLoading])

  const handleSubmit = () => {
    const trimmed = input.trim()
    if (!trimmed || isLoading) return
    void sendMessage(trimmed)
    setInput('')
  }

  return (
    <section
      aria-label="مساعد إنشاء الأسئلة بالذكاء الاصطناعي"
      className="flex h-[680px] flex-col rounded-2xl border border-border bg-card shadow-sm"
    >
      <header className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300">
            <Sparkles className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-sm font-semibold">مساعد إنشاء الأسئلة</h2>
            <p className="text-xs text-muted-foreground">
              اقترح، عدّل، وأضف الأسئلة مباشرة
            </p>
          </div>
        </div>

        {messages.length > 0 && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => {
              clear()
              setThreadId(crypto.randomUUID())
            }}
            disabled={isLoading}
            className="h-8 px-2 text-xs text-muted-foreground"
            title="محادثة جديدة"
          >
            <RotateCcw className="h-3.5 w-3.5 ms-1" />
            جديد
          </Button>
        )}
      </header>

      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center space-y-4 text-center">
            <div className="space-y-1.5">
              <p className="text-sm font-medium">
                اطلب أسئلة جاهزة أو الصق نصاً لتحويله إلى أسئلة
              </p>
              <p className="text-xs text-muted-foreground">
                يمكنك تعديل نص السؤال والخيارات والإجابة الصحيحة قبل إضافتها للمسودات
              </p>
            </div>
            <div className="flex flex-col gap-2 w-full">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void sendMessage(prompt)}
                  className="rounded-xl border border-border bg-muted/40 px-3 py-2 text-start text-xs transition-colors hover:bg-muted"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((message: UIMessage) => (
            <div
              key={message.id}
              className={`flex flex-col gap-2 ${
                message.role === 'user' ? 'items-end' : 'items-start'
              }`}
            >
              {message.parts.map((part, idx) => {
                if (part.type === 'text') {
                  if (!part.content.trim()) return null
                  return (
                    <div
                      key={idx}
                      className={`max-w-[92%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                        message.role === 'user'
                          ? 'bg-teal-700 text-white'
                          : 'bg-muted/60 text-foreground'
                      }`}
                    >
                      {part.content}
                    </div>
                  )
                }

                if (part.type === 'tool-call' && part.name === 'suggest_questions') {
                  const suggested = extractSuggestedQuestions(part)
                  if (!suggested) {
                    const output = part.output as SuggestQuestionsOutput | undefined
                    if (output && !output.accepted) {
                      return (
                        <div
                          key={part.id}
                          className="w-full rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200"
                        >
                          جارٍ مراجعة صيغة الأسئلة...
                        </div>
                      )
                    }
                    return (
                      <div
                        key={part.id}
                        className="inline-flex items-center gap-2 rounded-xl border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground"
                      >
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        جارٍ تجهيز الأسئلة المقترحة...
                      </div>
                    )
                  }

                  return (
                    <div key={part.id} className="w-full">
                      <SuggestedQuestionsBatch questions={suggested} />
                    </div>
                  )
                }

                return null
              })}
            </div>
          ))
        )}

        {isLoading && messages[messages.length - 1]?.role === 'user' && (
          <div className="inline-flex items-center gap-2 rounded-xl bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            جارٍ التفكير...
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {error && (
        <div className="px-4 pb-2">
          <ErrorAlert error={error} />
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault()
          handleSubmit()
        }}
        className="border-t border-border p-3"
      >
        <div className="flex items-end gap-2">
          <Textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                handleSubmit()
              }
            }}
            placeholder="اكتب طلبك أو الصق نصاً لتحويله إلى أسئلة..."
            disabled={isLoading}
            className="min-h-[56px] resize-none text-sm"
          />
          {isLoading ? (
            <Button
              type="button"
              size="icon"
              variant="destructive"
              onClick={stop}
              aria-label="إيقاف"
              title="إيقاف"
              className="shrink-0"
            >
              <Square className="h-4 w-4" />
            </Button>
          ) : (
            <Button
              type="submit"
              size="icon"
              disabled={!input.trim()}
              aria-label="إرسال"
              title="إرسال"
              className="shrink-0"
            >
              <Send className="h-4 w-4" />
            </Button>
          )}
        </div>
      </form>
    </section>
  )
}
