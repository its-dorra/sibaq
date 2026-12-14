import { env } from 'cloudflare:workers'
import { createFileRoute } from '@tanstack/react-router'
import { getSessionUser } from '#/server/auth/session.server'
import { findMediaFileById } from '#/server/db/queries/media.queries'

export const Route = createFileRoute('/api/media/$id')({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        try {
          const user = await getSessionUser(request.headers)
          if (!user) {
            return new Response('Unauthorized', { status: 401 })
          }

          const meta = await findMediaFileById(params.id)
          if (!meta) {
            return new Response('Not found', { status: 404 })
          }

          const range = request.headers.get('range')
          const object = range
            ? await env.MEDIA_BUCKET.get(meta.r2Key, {
                range: request.headers,
              })
            : await env.MEDIA_BUCKET.get(meta.r2Key)

          if (!object) {
            return new Response('Not found', { status: 404 })
          }

          const headers = new Headers()
          headers.set('content-type', meta.mimeType)
          headers.set('cache-control', 'private, max-age=3600')
          headers.set('accept-ranges', 'bytes')

          if (
            object.range &&
            'offset' in object.range &&
            'length' in object.range
          ) {
            const offset = object.range.offset ?? 0
            const length = object.range.length ?? meta.sizeBytes
            headers.set(
              'content-range',
              `bytes ${offset}-${offset + length - 1}/${meta.sizeBytes}`,
            )
            headers.set('content-length', String(length))
            return new Response(object.body, { status: 206, headers })
          }

          headers.set('content-length', String(meta.sizeBytes))
          return new Response(object.body, { status: 200, headers })
        } catch {
          return new Response('Internal server error', { status: 500 })
        }
      },
    },
  },
})
