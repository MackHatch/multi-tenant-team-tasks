import { TaskForm } from '@/components/tasks/TaskForm'

export default async function NewTaskPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>
}) {
  const { orgSlug } = await params

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Create New Task</h1>
      <div className="bg-white shadow rounded-lg p-6">
        <TaskForm orgSlug={orgSlug} />
      </div>
    </div>
  )
}
