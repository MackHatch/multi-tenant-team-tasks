import { requireOrgContext } from '@/lib/tenancy'
import { ActivityFeed } from '@/components/activity/ActivityFeed'

export default async function ActivityPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>
}) {
  const { orgSlug } = await params
  await requireOrgContext({ orgSlug })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Activity</h1>
        <p className="mt-1 text-sm text-gray-500">
          Recent activity and events in this organization
        </p>
      </div>

      <div className="bg-white shadow rounded-lg p-6 border border-gray-200">
        <ActivityFeed orgSlug={orgSlug} />
      </div>
    </div>
  )
}
