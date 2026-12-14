import { env } from 'cloudflare:workers'

const ALLOWED_MIME_MAP: Record<string, 'image' | 'audio' | 'video'> = {
  'image/jpeg': 'image',
  'image/png': 'image',
  'image/webp': 'image',
  'image/gif': 'image',
  'audio/mpeg': 'audio',
  'audio/mp4': 'audio',
  'audio/ogg': 'audio',
  'audio/wav': 'audio',
  'audio/webm': 'audio',
  'video/mp4': 'video',
  'video/webm': 'video',
  'video/quicktime': 'video',
}

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024
export const MAX_AV_BYTES = 25 * 1024 * 1024

export function validateMediaFile(file: File): {
  mediaType: 'image' | 'audio' | 'video'
  mimeType: string
} {
  const mimeType = file.type.toLowerCase()
  const mediaType = ALLOWED_MIME_MAP[mimeType]
  if (!mediaType) {
    throw new Error('نوع الملف غير مدعوم. يُسمح بالصور والصوت والفيديو فقط')
  }

  const maxBytes = mediaType === 'image' ? MAX_IMAGE_BYTES : MAX_AV_BYTES
  if (file.size <= 0 || file.size > maxBytes) {
    const limitMb = Math.round(maxBytes / (1024 * 1024))
    throw new Error(`حجم الملف يجب ألا يتجاوز ${limitMb} ميجابايت`)
  }

  return { mediaType, mimeType }
}

export async function putMediaObject(
  key: string,
  file: File,
  mimeType: string,
): Promise<void> {
  const buffer = await file.arrayBuffer()
  await env.MEDIA_BUCKET.put(key, buffer, {
    httpMetadata: {
      contentType: mimeType,
    },
  })
}
