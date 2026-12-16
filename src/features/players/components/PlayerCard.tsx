import { useState } from 'react'
import { Check, Copy, KeyRound, UserX, Wifi, WifiOff } from 'lucide-react'
import { Button } from '#/components/ui/button'

export interface PlayerItem {
  id: string
  username: string
  name: string
  isConnected: boolean
  isKicked: boolean
}

export function PlayerCard({
  player,
  disabled,
  onResetPassword,
  onKick,
}: {
  player: PlayerItem
  disabled: boolean
  onResetPassword: (player: PlayerItem) => void
  onKick: (player: PlayerItem) => void
}) {
  const [copied, setCopied] = useState(false)

  const handleCopyUsername = async () => {
    if (typeof navigator === 'undefined' || !navigator.clipboard) return
    try {
      await navigator.clipboard.writeText(player.username)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Ignore clipboard permission errors
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm">
      <div className="flex items-center gap-3">
        <span
          className={`flex h-9 w-9 items-center justify-center rounded-full ${
            player.isConnected
              ? 'bg-emerald-100 text-emerald-700'
              : 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800'
          }`}
        >
          {player.isConnected ? (
            <Wifi className="h-4 w-4" />
          ) : (
            <WifiOff className="h-4 w-4" />
          )}
        </span>
        <div>
          <div className="font-semibold">
            {player.name}{' '}
            {player.isKicked && (
              <span className="rounded bg-red-100 px-2 py-0.5 text-xs text-red-700">
                مطرود
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 text-xs text-zinc-500">
            <span dir="ltr">@{player.username}</span>
            <button
              type="button"
              onClick={() => void handleCopyUsername()}
              aria-label={`نسخ اسم المستخدم ${player.username}`}
              className="inline-flex items-center rounded p-0.5 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </div>
      </div>

      {!player.isKicked && (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={disabled}
            onClick={() => onResetPassword(player)}
          >
            <KeyRound className="h-4 w-4 ms-1" />
            تعيين كلمة مرور
          </Button>
          <Button
            size="sm"
            variant="destructive"
            disabled={disabled}
            onClick={() => onKick(player)}
          >
            <UserX className="h-4 w-4 ms-1" />
            طرد من المسابقة
          </Button>
        </div>
      )}
    </div>
  )
}
