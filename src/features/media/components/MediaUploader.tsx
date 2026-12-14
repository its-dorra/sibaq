import { useRef, useState } from 'react'
import { Loader2, Paperclip, X } from 'lucide-react'
import { Button } from '#/components/ui/button'
import type { PublicQuestionMedia } from '#/schemas/competition.schema'
import { MediaPreview } from './MediaPreview'

interface MediaUploaderProps {
  items: PublicQuestionMedia[]
  onChange: (items: PublicQuestionMedia[]) => void
}

export function MediaUploader({ items, onChange }: MediaUploaderProps) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    setUploading(true)
    setError(null)
    try {
      const formData = new FormData()
      formData.append('file', file)
      const res = await fetch('/api/media/upload', {
        method: 'POST',
        body: formData,
      })
      const json = (await res.json()) as {
        id?: string
        fileName?: string
        mimeType?: string
        mediaType?: 'image' | 'audio' | 'video'
        error?: string
      }
      if (!res.ok || !json.id || !json.mediaType || !json.fileName || !json.mimeType) {
        throw new Error(json.error || 'تعذّر رفع الملف')
      }
      onChange([
        ...items,
        {
          id: json.id,
          mediaFileId: json.id,
          mediaType: json.mediaType,
          fileName: json.fileName,
          mimeType: json.mimeType,
        },
      ])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذّر رفع الملف')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <input
          ref={inputRef}
          type="file"
          accept="image/*,audio/*,video/*"
          className="hidden"
          onChange={handleFileChange}
        />
        <Button
          type="button"
          variant="outline"
          disabled={uploading || items.length >= 4}
          onClick={() => inputRef.current?.click()}
        >
          {uploading ? (
            <Loader2 className="h-4 w-4 animate-spin ms-2" />
          ) : (
            <Paperclip className="h-4 w-4 ms-2" />
          )}
          إرفاق صورة / صوت / فيديو
        </Button>
        <span className="text-xs text-zinc-500">
          الحد الأقصى ٤ ملفات (١٠ ميجا للصور، ٢٥ ميجا للصوت والفيديو)
        </span>
      </div>

      {error && (
        <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
      )}

      {items.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {items.map((item) => (
            <div key={item.mediaFileId} className="relative">
              <button
                type="button"
                aria-label="إزالة الملف"
                onClick={() =>
                  onChange(
                    items.filter((i) => i.mediaFileId !== item.mediaFileId),
                  )
                }
                className="absolute top-2 start-2 z-10 inline-flex size-11 items-center justify-center rounded-full bg-black/70 text-white hover:bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <X className="h-4 w-4" />
              </button>
              <MediaPreview media={item} />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
