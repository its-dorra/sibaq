import { createAuthClient } from 'better-auth/react'
import { inferAdditionalFields, usernameClient } from 'better-auth/client/plugins'
import type { AuthInstance } from '#/server/auth/auth'

export const authClient = createAuthClient({
  plugins: [usernameClient(), inferAdditionalFields<AuthInstance>()],
})
