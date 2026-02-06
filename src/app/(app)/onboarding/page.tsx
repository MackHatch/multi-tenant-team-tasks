import { redirect } from 'next/navigation'
import { getSessionUser } from '@/lib/auth'
import { db } from '@/lib/db'
import { CreateOrgForm } from '@/components/onboarding/CreateOrgForm'

async function getFirstOrg(userId: string) {
  const membership = await db.membership.findFirst({
    where: { userId },
    include: {
      organization: {
        select: {
          slug: true,
        },
      },
    },
    orderBy: {
      joinedAt: 'asc',
    },
  })

  return membership?.organization.slug || null
}

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ org?: string; token?: string }>
}) {
  const user = await getSessionUser()
  const params = await searchParams

  if (!user) {
    redirect('/login')
  }

  // If user already has an org, redirect to it
  const firstOrgSlug = await getFirstOrg(user.id)
  if (firstOrgSlug) {
    redirect(`/${firstOrgSlug}/tasks`)
  }

  const hasInviteParams = !!(params.org && params.token)

  return (
    <div className="max-w-2xl mx-auto">
      <div className="bg-white shadow rounded-lg p-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">
          Welcome! Let's get started
        </h1>
        <p className="text-gray-600 mb-6">
          Create your first organization to begin managing tasks and approvals.
        </p>

        {hasInviteParams && (
          <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-md">
            <p className="text-sm text-blue-800 mb-3">
              Have an invite link? You can accept it to join an existing organization.
            </p>
            <a
              href={`/invite/accept?orgSlug=${encodeURIComponent(orgParam!)}&token=${encodeURIComponent(params.token!)}`}
              className="inline-block px-4 py-2 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700"
            >
              Accept Invite
            </a>
          </div>
        )}

        <CreateOrgForm />
      </div>
    </div>
  )
}
