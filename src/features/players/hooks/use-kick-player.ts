import { useMutation, useQueryClient } from '@tanstack/react-query'
import { kickPlayer } from '#/server/functions/players/player.functions'

export function useKickPlayer() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (userId: string) => kickPlayer({ data: { userId } }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['players'] })
      void queryClient.invalidateQueries({ queryKey: ['rankings'] })
    },
  })
}
