import { env } from 'cloudflare:workers'

export function getCompetitionDo(namespace = env.COMPETITION_DO) {
  const id = namespace.idFromName('main')
  return namespace.get(id)
}
