import { requireOrgContext } from '@/lib/tenancy'
import { TaskForm } from '@/components/tasks/TaskForm'
import { db } from '@/lib/db'
import { HttpError } from '@/lib/http'
import { redirect } from 'next/navigation'

export default async function EditTaskPage({
  params,
}: {
  params: Promise<{ orgSlug: string; taskId: string }>
}) {
  const { orgSlug, taskId } = await params
  const { org, membership } = await requireOrgContext({ orgSlug })

  // Fetch task
  const task = await db.task.findFirst({
    where: {
      id: taskId,
      orgId: org.id,
    },
  })

  if (!task) {
    throw new HttpError(404, 'NOT_FOUND', 'Task not found')
  }

  // Only allow editing DRAFT tasks
  if (task.status !== 'DRAFT') {
    redirect(`/${orgSlug}/tasks/${taskId}`)
  }

  // Check permissions: MEMBER can only edit own drafts; ADMIN/MANAGER can edit any draft
  const canEdit =
    task.createdByMembershipId === membership.id ||
    membership.role === 'ADMIN' ||
    membership.role === 'MANAGER'

  if (!canEdit) {
    redirect(`/${orgSlug}/tasks/${taskId}`)
  }

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Edit Task</h1>
      <div className="bg-white shadow rounded-lg p-6">
        <TaskForm
          orgSlug={orgSlug}
          taskId={taskId}
          initialData={{
            title: task.title,
            description: task.description || undefined,
            assignedToMembershipId: task.assignedToMembershipId || undefined,
          }}
        />
      </div>
    </div>
  )
}
