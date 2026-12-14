import { eq } from 'drizzle-orm'
import { getDb } from '#/server/db'
import { mediaFiles } from '#/server/db/schema'

export async function insertMediaFile(params: {
  id: string
  uploaderId: string
  r2Key: string
  fileName: string
  mimeType: string
  mediaType: 'image' | 'audio' | 'video'
  sizeBytes: number
}) {
  const db = getDb()
  await db.insert(mediaFiles).values({
    ...params,
    createdAt: new Date(),
  })
}

export async function findMediaFileById(id: string) {
  const db = getDb()
  const [meta] = await db
    .select()
    .from(mediaFiles)
    .where(eq(mediaFiles.id, id))
    .limit(1)
  return meta ?? null
}
