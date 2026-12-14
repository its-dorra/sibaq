import { createFileRoute } from '@tanstack/react-router'
import { LiveQuestionStage } from '#/features/competition/components/LiveQuestionStage'

export const Route = createFileRoute('/_app/')({
  component: () => <LiveQuestionStage />,
})
