import { useState } from 'react'
import { useSuspenseQuery } from '@tanstack/react-query'
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  UserX,
  Wifi,
  WifiOff,
} from 'lucide-react'
import { resetPlayerPasswordSchema } from '#/schemas/auth.schema'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { Label } from '#/components/ui/label'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '#/components/ui/alert-dialog'
import { ErrorAlert } from '#/components/ui/error-alert'
import { PaginationControls } from '#/components/ui/pagination-controls'
import { useKickPlayer } from '../hooks/use-kick-player'
import { useResetPlayerPassword } from '../hooks/use-reset-player-password'
import { playersQueryOptions } from '../query-options'

export function PlayerList() {
  const [page, setPage] = useState(1)
  const { data } = useSuspenseQuery(playersQueryOptions({ page, pageSize: 20 }))
  type PlayerItem = (typeof data.items)[number]
  const [pendingPlayer, setPendingPlayer] = useState<PlayerItem | null>(null)
  const [resetTarget, setResetTarget] = useState<PlayerItem | null>(null)
  const [newPassword, setNewPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [copiedUsernameId, setCopiedUsernameId] = useState<string | null>(null)

  const kickMutation = useKickPlayer()
  const resetMutation = useResetPlayerPassword()
  const actionPending = kickMutation.isPending
  const resetPending = resetMutation.isPending

  const confirmKick = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault()
    if (!pendingPlayer) return
    kickMutation.mutate(pendingPlayer.id, {
      onSuccess: () => setPendingPlayer(null),
    })
  }

  const openResetDialog = (player: PlayerItem) => {
    resetMutation.reset()
    setNewPassword('')
    setShowPassword(false)
    setPasswordError(null)
    setResetTarget(player)
  }

  const closeResetDialog = () => {
    if (resetPending) return
    setResetTarget(null)
    setNewPassword('')
    setShowPassword(false)
    setPasswordError(null)
    resetMutation.reset()
  }

  const handleResetSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!resetTarget) return
    const parsed = resetPlayerPasswordSchema.safeParse({
      userId: resetTarget.id,
      newPassword,
    })
    if (!parsed.success) {
      setPasswordError(
        parsed.error.issues[0]?.message ?? 'كلمة المرور غير صالحة',
      )
      return
    }
    setPasswordError(null)
    resetMutation.mutate(parsed.data, {
      onSuccess: () => {
        setResetTarget(null)
        setNewPassword('')
        setShowPassword(false)
      },
    })
  }

  const handleCopyUsername = async (player: PlayerItem) => {
    if (typeof navigator === 'undefined' || !navigator.clipboard) return
    try {
      await navigator.clipboard.writeText(player.username)
      setCopiedUsernameId(player.id)
      setTimeout(() => {
        setCopiedUsernameId((prev) => (prev === player.id ? null : prev))
      }, 2000)
    } catch {
      // Ignore clipboard permission errors
    }
  }

  if (data.items.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-700 p-8 text-center text-zinc-500">
        لم يسجل أي لاعب بعد.
      </div>
    )
  }

  return (
    <div className="space-y-2">
      <ErrorAlert error={pendingPlayer ? null : kickMutation.error} />
      {kickMutation.data?.realtimePending && (
        <p role="status" className="text-sm text-amber-700 dark:text-amber-300">
          تم إيقاف الحساب، وسيُعاد إرسال إشعار إنهاء الاتصال تلقائياً.
        </p>
      )}
      {data.items.map((p) => (
        <div
          key={p.id}
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm"
        >
          <div className="flex items-center gap-3">
            <span
              className={`flex h-9 w-9 items-center justify-center rounded-full ${
                p.isConnected
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800'
              }`}
            >
              {p.isConnected ? (
                <Wifi className="h-4 w-4" />
              ) : (
                <WifiOff className="h-4 w-4" />
              )}
            </span>
            <div>
              <div className="font-semibold">
                {p.name}{' '}
                {p.isKicked && (
                  <span className="rounded bg-red-100 px-2 py-0.5 text-xs text-red-700">
                    مطرود
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 text-xs text-zinc-500">
                <span dir="ltr">@{p.username}</span>
                <button
                  type="button"
                  onClick={() => void handleCopyUsername(p)}
                  aria-label={`نسخ اسم المستخدم ${p.username}`}
                  className="inline-flex items-center rounded p-0.5 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                >
                  {copiedUsernameId === p.id ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>
          </div>

          {!p.isKicked && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={actionPending || resetPending}
                onClick={() => openResetDialog(p)}
              >
                <KeyRound className="h-4 w-4 ms-1" />
                تعيين كلمة مرور
              </Button>
              <Button
                size="sm"
                variant="destructive"
                disabled={actionPending || resetPending}
                onClick={() => setPendingPlayer(p)}
              >
                <UserX className="h-4 w-4 ms-1" />
                طرد من المسابقة
              </Button>
            </div>
          )}
        </div>
      ))}

      <AlertDialog
        open={pendingPlayer !== null}
        onOpenChange={(open) => {
          if (!open && !actionPending) setPendingPlayer(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>طرد اللاعب نهائياً؟</AlertDialogTitle>
            <AlertDialogDescription>
              سيتم إنهاء جلسة {pendingPlayer?.name} ومنعه من الدخول إلى المسابقة.
              لا يمكن التراجع عن هذا الإجراء من لوحة الإدارة.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <ErrorAlert error={pendingPlayer ? kickMutation.error : null} />
          <AlertDialogFooter>
            <AlertDialogCancel disabled={actionPending}>
              العودة
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={actionPending}
              onClick={confirmKick}
            >
              {actionPending ? 'جارٍ التنفيذ' : 'طرد اللاعب'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={resetTarget !== null}
        onOpenChange={(open) => {
          if (!open) closeResetDialog()
        }}
      >
        <AlertDialogContent>
          <form onSubmit={handleResetSubmit} className="space-y-4">
            <AlertDialogHeader>
              <AlertDialogTitle>إعادة تعيين كلمة المرور</AlertDialogTitle>
              <AlertDialogDescription>
                أدخل كلمة مرور جديدة للاعب {resetTarget?.name} (
                <span dir="ltr">@{resetTarget?.username}</span>). سيتم تسجيل
                خروجه من الجلسات الحالية تلقائياً.
              </AlertDialogDescription>
            </AlertDialogHeader>

            <div className="space-y-2">
              <Label htmlFor="reset-player-password-input">
                كلمة المرور الجديدة
              </Label>
              <div className="relative">
                <Input
                  id="reset-player-password-input"
                  type={showPassword ? 'text' : 'password'}
                  dir="ltr"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value)
                    if (passwordError) setPasswordError(null)
                  }}
                  disabled={resetPending}
                  placeholder="••••••"
                  className="pe-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'
                  }
                  className="absolute inset-y-0 end-0 flex items-center px-3 text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              {passwordError && (
                <p role="alert" className="text-sm text-red-600">
                  {passwordError}
                </p>
              )}
            </div>

            <ErrorAlert error={resetTarget ? resetMutation.error : null} />

            <AlertDialogFooter>
              <AlertDialogCancel
                type="button"
                disabled={resetPending}
                onClick={closeResetDialog}
              >
                إلغاء
              </AlertDialogCancel>
              <Button type="submit" disabled={resetPending}>
                {resetPending ? 'جارٍ الحفظ...' : 'حفظ كلمة المرور'}
              </Button>
            </AlertDialogFooter>
          </form>
        </AlertDialogContent>
      </AlertDialog>

      <PaginationControls
        page={data.page}
        pageSize={data.pageSize}
        total={data.total}
        onPageChange={setPage}
      />
    </div>
  )
}
