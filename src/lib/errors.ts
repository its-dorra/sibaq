export function getErrorMessage(
  err: unknown,
  fallback = 'حدث خطأ غير متوقع. يرجى المحاولة مرة أخرى.',
): string {
  const message =
    err instanceof Error
      ? err.message.trim()
      : typeof err === 'string'
        ? err.trim()
        : ''

  if (!message) return fallback

  if (
    /failed query|sql|sqlite|d1 database|database error|constraint failed|begin immediate/i.test(
      message,
    )
  ) {
    return 'تعذّر حفظ البيانات بسبب مشكلة في قاعدة البيانات. يرجى المحاولة مرة أخرى.'
  }

  if (/network|fetch failed|failed to fetch|connection/i.test(message)) {
    return 'تعذّر الاتصال بالخادم. تحقق من اتصال الإنترنت وحاول مرة أخرى.'
  }

  if (/validation|invalid input|bad request/i.test(message)) {
    return 'يرجى التحقق من البيانات المدخلة والمحاولة مرة أخرى.'
  }

  if (/[\u0600-\u06ff]/.test(message)) {
    return message
  }

  return fallback
}
