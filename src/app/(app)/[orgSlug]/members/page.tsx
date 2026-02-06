import { requireOrgContext } from '@/lib/tenancy'
import { MembersClient } from '@/components/members/MembersClient'

export default async function MembersPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>
}) {
  const { orgSlug } = await params
  const { membership } = await requireOrgContext({ orgSlug })

  return <MembersClient orgSlug={orgSlug} currentRole={membership.role} />
}
