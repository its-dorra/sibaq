import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
import { resetPlayerPassword } from '#/server/functions/players/player.functions'

export function useResetPlayerPassword() {
  return useMutation({
    mutationFn: (input: { userId: string; newPassword: string }) =>
      resetPlayerPassword({ data: input }),
    onSuccess: () => {
      toast.success('تم تحديث كلمة مرور اللاعب بنجاح')
    },
  })
}
