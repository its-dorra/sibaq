import { describe, expect, test } from 'bun:test'
import { getErrorMessage } from './errors'

describe('getErrorMessage', () => {
  test('preserves application messages written in Arabic', () => {
    expect(getErrorMessage(new Error('السؤال غير موجود'))).toBe(
      'السؤال غير موجود',
    )
  })

  test('translates database failures without exposing SQL details', () => {
    expect(getErrorMessage(new Error('Failed query: begin immediate params:')))
      .toBe('تعذّر حفظ البيانات بسبب مشكلة في قاعدة البيانات. يرجى المحاولة مرة أخرى.')
  })

  test('uses an Arabic fallback for unknown English errors', () => {
    expect(getErrorMessage(new Error('Internal server error'))).toBe(
      'حدث خطأ غير متوقع. يرجى المحاولة مرة أخرى.',
    )
  })
})
