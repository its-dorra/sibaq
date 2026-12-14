import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { EvaluateSubmissionInput } from '#/schemas/evaluation.schema'
import { evaluateSubmission } from '#/server/functions/evaluations/evaluation.functions'

export function useEvaluateSubmission() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: EvaluateSubmissionInput) =>
      evaluateSubmission({ data: input }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['evaluations'] })
      void queryClient.invalidateQueries({ queryKey: ['rankings'] })
      void queryClient.invalidateQueries({ queryKey: ['questions'] })
      void queryClient.invalidateQueries({ queryKey: ['history'] })
    },
  })
}
