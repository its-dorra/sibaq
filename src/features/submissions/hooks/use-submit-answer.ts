import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { SubmitAnswerInput } from '#/schemas/submission.schema'
import { submitAnswer } from '#/server/functions/submissions/submission.functions'
import { useCompetitionSocket } from '#/features/competition/hooks/use-competition-socket'

export function useSubmitAnswer() {
  const queryClient = useQueryClient()
  const { markLocalSubmitted } = useCompetitionSocket()

  return useMutation({
    mutationFn: (input: SubmitAnswerInput) => submitAnswer({ data: input }),
    onSuccess: (_result, input) => {
      markLocalSubmitted(input.questionId)
      void queryClient.invalidateQueries({ queryKey: ['history'] })
      void queryClient.invalidateQueries({ queryKey: ['rankings'] })
      void queryClient.invalidateQueries({ queryKey: ['submissions'] })
    },
  })
}
