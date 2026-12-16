import { Suspense } from 'react'
import { createFileRoute, redirect } from '@tanstack/react-router'
import { EvaluationPanel } from '#/features/evaluations/components/EvaluationPanel'
import { EvaluationPanelSkeleton } from '#/features/evaluations/components/EvaluationPanelSkeleton'
import { pendingEvaluationsQueryOptions } from '#/features/evaluations/query-options'

export const Route = createFileRoute('/_app/manage/evaluations')({
  beforeLoad: ({ context }) => {
    if (context.user.role !== 'manager') {
      throw redirect({ to: '/' })
    }
  },
  loader: ({ context }) =>
    context.queryClient.ensureQueryData(pendingEvaluationsQueryOptions()),
  component: () => (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">تقييم الإجابات المفتوحة</h1>
      <Suspense fallback={<EvaluationPanelSkeleton />}>
        <EvaluationPanel />
      </Suspense>
    </div>
  ),
})
