import { TasksListClient } from '@/components/tasks/TasksListClient'

export default async function TasksPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>
}) {
  const { orgSlug } = await params
  return <TasksListClient orgSlug={orgSlug} />
}
