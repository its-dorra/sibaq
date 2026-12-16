import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { resetPlayerPasswordSchema } from '#/schemas/auth.schema'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { Label } from '#/components/ui/label'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '#/components/ui/alert-dialog'
import { ErrorAlert } from '#/components/ui/error-alert'
import { useResetPlayerPassword } from '../hooks/use-reset-player-password'
import type { PlayerItem } from './PlayerCard'

export function ResetPlayerPasswordDialog({
  player,
  onClose,
}: {
  player: PlayerItem | null
  onClose: () => void
}) {
  const [newPassword, setNewPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const resetMutation = useResetPlayerPassword()
  const isPending = resetMutation.isPending

  const handleClose = () => {
    if (isPending) return
    setNewPassword('')
    setShowPassword(false)
    setPasswordError(null)
    resetMutation.reset()
    onClose()
  }

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!player) return
    const parsed = resetPlayerPasswordSchema.safeParse({
      userId: player.id,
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
        setNewPassword('')
        setShowPassword(false)
        onClose()
      },
    })
  }

  return (
    <AlertDialog
      open={player !== null}
      onOpenChange={(open) => {
        if (!open) handleClose()
      }}
    >
      <AlertDialogContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <AlertDialogHeader>
            <AlertDialogTitle>إعادة تعيين كلمة المرور</AlertDialogTitle>
            <AlertDialogDescription>
              أدخل كلمة مرور جديدة للاعب {player?.name} (
              <span dir="ltr">@{player?.username}</span>). سيتم تسجيل خروجه من
              الجلسات الحالية تلقائياً.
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
                disabled={isPending}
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

          <ErrorAlert error={player ? resetMutation.error : null} />

          <AlertDialogFooter>
            <AlertDialogCancel
              type="button"
              disabled={isPending}
              onClick={handleClose}
            >
              إلغاء
            </AlertDialogCancel>
            <Button type="submit" disabled={isPending}>
              {isPending ? 'جارٍ الحفظ...' : 'حفظ كلمة المرور'}
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  )
}
