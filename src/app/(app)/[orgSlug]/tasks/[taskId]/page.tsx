import { requireOrgContext } from '@/lib/tenancy'
import { TaskDetailClient } from '@/components/tasks/TaskDetailClient'

export default async function TaskDetailPage({
  params,
}: {
  params: Promise<{ orgSlug: string; taskId: string }>
}) {
  const { orgSlug, taskId } = await params
  const { membership } = await requireOrgContext({ orgSlug })

  return (
    <TaskDetailClient
      orgSlug={orgSlug}
      taskId={taskId}
      currentMembershipId={membership.id}
      currentRole={membership.role}
    />
  )
}
