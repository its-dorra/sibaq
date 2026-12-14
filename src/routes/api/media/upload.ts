import { createFileRoute } from '@tanstack/react-router'
import { getSessionUser } from '#/server/auth/session.server'
import { insertMediaFile } from '#/server/db/queries/media.queries'
import { putMediaObject, validateMediaFile } from '#/server/storage/r2'

export const Route = createFileRoute('/api/media/upload')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const user = await getSessionUser(request.headers)
          if (!user || user.role !== 'manager') {
            return Response.json(
              { error: 'غير مصرح برفع الملفات' },
              { status: 403 },
            )
          }

          const formData = await request.formData()
          const file = formData.get('file')
          if (!(file instanceof File)) {
            return Response.json(
              { error: 'لم يتم إرفاق ملف صالح' },
              { status: 400 },
            )
          }

          const { mediaType, mimeType } = validateMediaFile(file)
          const id = crypto.randomUUID()
          const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
          const r2Key = `media/${id}-${safeName}`

          await putMediaObject(r2Key, file, mimeType)

          await insertMediaFile({
            id,
            uploaderId: user.id,
            r2Key,
            fileName: file.name,
            mimeType,
            mediaType,
            sizeBytes: file.size,
          })

          return Response.json({
            id,
            fileName: file.name,
            mimeType,
            mediaType,
            sizeBytes: file.size,
          })
        } catch (err) {
          return Response.json(
            {
              error: err instanceof Error ? err.message : 'تعذّر رفع الملف',
            },
            { status: 400 },
          )
        }
      },
    },
  },
})
