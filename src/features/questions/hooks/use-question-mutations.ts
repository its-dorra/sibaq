import { useMutation, useQueryClient } from '@tanstack/react-query'
import type {
  CreateQuestionInput,
  UpdateQuestionInput,
} from '#/schemas/question.schema'
import {
  closeQuestion,
  createQuestion,
  deleteQuestion,
  publishQuestion,
  updateQuestion,
} from '#/server/functions/questions/question.functions'

export function useCreateQuestion() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateQuestionInput) => createQuestion({ data: input }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['questions'] })
    },
  })
}

export function useUpdateQuestion() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: UpdateQuestionInput) => updateQuestion({ data: input }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['questions'] })
    },
  })
}

export function useDeleteQuestion() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (questionId: string) =>
      deleteQuestion({ data: { questionId } }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['questions'] })
      void queryClient.invalidateQueries({ queryKey: ['evaluations'] })
      void queryClient.invalidateQueries({ queryKey: ['rankings'] })
      void queryClient.invalidateQueries({ queryKey: ['history'] })
    },
  })
}

export function usePublishQuestion() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (questionId: string) =>
      publishQuestion({ data: { questionId } }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['questions'] })
    },
  })
}

export function useCloseQuestion() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (params: {
      questionId: string
      reason: 'manual' | 'cancelled'
    }) => closeQuestion({ data: params }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['questions'] })
      void queryClient.invalidateQueries({ queryKey: ['evaluations'] })
      void queryClient.invalidateQueries({ queryKey: ['rankings'] })
      void queryClient.invalidateQueries({ queryKey: ['history'] })
    },
  })
}
