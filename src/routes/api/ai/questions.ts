import { env } from 'cloudflare:workers'
import { createFileRoute } from '@tanstack/react-router'
import { chat, toServerSentEventsResponse } from '@tanstack/ai'
import { createGeminiChat } from '@tanstack/ai-gemini'
import { getSessionUser } from '#/server/auth/session.server'
import { suggestQuestionsTool } from '#/server/ai/question-tools.server'

const MANAGER_QUESTION_SYSTEM_PROMPT = `أنت مساعد ذكي لمدير مسابقة "سباق" (Sibaq) العربية.
مهمتك مساعدة المدير على صياغة واقتراح وتعديل أسئلة المسابقة بسرعة ودقة دون أن يضطر للنسخ واللصق.

أنواع الأسئلة المدعومة في التطبيق:
1. "mcq" (اختيار من متعدد):
   - يتطلب خيارين على الأقل (يفضل ٤ خيارات ما لم يطلب المدير غير ذلك).
   - يجب تحديد إجابة صحيحة واحدة على الأقل (isCorrect: true).
   - إذا كان هناك أكثر من إجابة صحيحة، اضبط allowMultipleCorrect: true. إذا كانت إجابة واحدة فقط صحيحة، اضبط allowMultipleCorrect: false.
2. "open_ended" (سؤال مفتوح):
   - بدون خيارات (options: []).
   - يحدد requiredAnswersCount (من ١ إلى ١٠، الافتراضي ١) لعدد الإجابات المطلوبة من اللاعب.
3. "reranking" (إعادة ترتيب):
   - يتطلب عنصرين على الأقل (يفضل ٣ إلى ٥ عناصر).
   - رتب العناصر في مصفوفة options بالترتيب الصحيح من الأعلى للأسفل مع ضبط correctRank من 1 إلى N.

الإعدادات الافتراضية الموصى بها ما لم يحدد المدير غيرها:
- timeLimitSeconds: 60 (بين 10 و 3600 ثانية).
- pointsPerCorrect: 1 (بين 1 و 100).
- اللغة: العربية الفصحى الواضحة (إلا إذا طلب المدير لغة أو مصطلحات أخرى).

قواعد العمل:
- استخدم الأداة "suggest_questions" دائماً عند اقتراح أسئلة جديدة أو تعديل أسئلة سابقة، ليتمكن المدير من مراجعتها وتعديلها وإضافتها مباشرة من بطاقات الدردشة.
- إذا أرسل المدير نصاً أو ملاحظات خام وطلب تحويلها إلى أسئلة، استخرج الأسئلة والخيارات وحدد الإجابات الصحيحة تلقائياً عبر الأداة.
- إذا طلب المدير تعديل سؤال أو خيار اقترحته سابقاً، أعد استدعاء "suggest_questions" بالنسخة المعدلة.
- إذا أرجعت الأداة أخطاء تحقق (accepted: false)، أصلحها فوراً وأعد استدعاء الأداة.
- بعد نجاح الأداة، قدّم رداً عربياً مختصراً وواضحاً يخبر المدير بما تم تجهيزه وإمكانية تعديله أو إضافته للمسودات.`

function getGeminiApiKey(): string | undefined {
  const workerEnv = env as unknown as Record<string, string | undefined>
  return (
    workerEnv.GEMINI_API_KEY ||
    workerEnv.GOOGLE_API_KEY ||
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_API_KEY
  )
}

export const Route = createFileRoute('/api/ai/questions')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const user = await getSessionUser(request.headers)
        if (!user || user.role !== 'manager') {
          return Response.json(
            { error: 'هذه العملية متاحة لمدير المسابقة فقط' },
            { status: 403 },
          )
        }

        const apiKey = getGeminiApiKey()
        if (!apiKey) {
          return Response.json(
            { error: 'مفتاح Gemini API غير مُعدّ على الخادم (GEMINI_API_KEY).' },
            { status: 500 },
          )
        }

        let body: { messages?: unknown; threadId?: string }
        try {
          body = (await request.json()) as {
            messages?: unknown
            threadId?: string
          }
        } catch {
          return Response.json(
            { error: 'صيغة الطلب غير صالحة' },
            { status: 400 },
          )
        }

        if (!Array.isArray(body.messages)) {
          return Response.json(
            { error: 'قائمة الرسائل مطلوبة' },
            { status: 400 },
          )
        }

        const abortController = new AbortController()
        const stream = chat({
          adapter: createGeminiChat('gemini-2.5-flash', apiKey),
          messages: body.messages as Parameters<typeof chat>[0]['messages'],
          threadId: body.threadId || crypto.randomUUID(),
          systemPrompts: [MANAGER_QUESTION_SYSTEM_PROMPT],
          tools: [suggestQuestionsTool],
          abortController,
        })

        return toServerSentEventsResponse(stream, { abortController })
      },
    },
  },
})
