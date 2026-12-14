import type { PublicQuestionMedia } from '#/schemas/competition.schema'

export function MediaPreview({ media }: { media: PublicQuestionMedia }) {
  const src = `/api/media/${media.mediaFileId}`

  if (media.mediaType === 'image') {
    return (
      <div className="overflow-hidden rounded-xl border border-border bg-muted">
        <img
          src={src}
          alt={media.fileName}
          className="max-h-72 w-full object-contain"
          loading="lazy"
        />
      </div>
    )
  }

  if (media.mediaType === 'audio') {
    return (
      <div className="rounded-xl border border-border bg-muted p-3">
        <p className="mb-2 text-xs text-zinc-500 truncate">{media.fileName}</p>
        <audio controls src={src} className="w-full" preload="metadata" />
      </div>
    )
  }

  return (
    <div className="overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800 bg-black">
      <video
        controls
        src={src}
        className="max-h-80 w-full"
        preload="metadata"
      />
    </div>
  )
}
