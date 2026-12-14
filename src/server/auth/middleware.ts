import { createMiddleware } from '@tanstack/react-start'
import type { AuthUser } from './session.server'

export type { AuthUser }

export const authMiddleware = createMiddleware({ type: 'function' }).server(
  async ({ next }) => {
    const { getSessionUser } = await import('./session.server')
    const user = await getSessionUser()
    if (!user) {
      throw new Error('يجب تسجيل الدخول للمتابعة')
    }
    return next({ context: { user } })
  },
)

export const managerMiddleware = createMiddleware({ type: 'function' })
  .middleware([authMiddleware])
  .server(async ({ next, context }) => {
    if (context.user.role !== 'manager') {
      throw new Error('هذه العملية متاحة لمدير المسابقة فقط')
    }
    return next({ context })
  })
