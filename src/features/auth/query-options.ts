import { queryOptions } from '@tanstack/react-query'
import {
  getCurrentUser,
  hasManagerAccount,
} from '#/server/functions/auth/auth.functions'

export const currentUserQueryOptions = () =>
  queryOptions({
    queryKey: ['auth', 'currentUser'],
    queryFn: () => getCurrentUser(),
    staleTime: 30_000,
  })

export const hasManagerQueryOptions = () =>
  queryOptions({
    queryKey: ['auth', 'hasManager'],
    queryFn: () => hasManagerAccount(),
    staleTime: 60_000,
  })
