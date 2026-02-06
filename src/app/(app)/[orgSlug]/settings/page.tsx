import { requireOrgContext } from '@/lib/tenancy'
import { OrgSettingsForm } from '@/components/org/OrgSettingsForm'

export default async function OrgSettingsPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>
}) {
  const { orgSlug } = await params
  const { org, membership } = await requireOrgContext({ orgSlug })

  return (
    <div className="max-w-2xl mx-auto">
      <div className="bg-white shadow rounded-lg p-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-6">Organization Settings</h1>
        <OrgSettingsForm orgSlug={orgSlug} org={org} isAdmin={membership.role === 'ADMIN'} />
      </div>
    </div>
  )
}
