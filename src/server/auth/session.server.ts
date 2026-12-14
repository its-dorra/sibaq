import { getRequestHeaders } from '@tanstack/react-start/server'
import { getAuth } from './auth'

export interface AuthUser {
  id: string
  username: string
  name: string
  role: 'manager' | 'player'
}

export async function getSessionUser(
  headers?: Headers,
): Promise<AuthUser | null> {
  const reqHeaders = headers ?? getRequestHeaders()
  const session = await getAuth().api.getSession({ headers: reqHeaders })
  if (!session?.user) {
    return null
  }

  const user = session.user as typeof session.user & {
    username?: string | null
    role?: 'manager' | 'player'
    isKicked?: boolean
  }

  if (user.isKicked) {
    return null
  }

  return {
    id: user.id,
    username: user.username ?? '',
    name: user.name,
    role: user.role === 'manager' ? 'manager' : 'player',
  }
}
