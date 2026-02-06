import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/auth'
import { db } from '@/lib/db'

export default async function OnboardingRedirectPage({
  searchParams,
}: {
  searchParams: Promise<{ org?: string; orgSlug?: string; token?: string; callbackUrl?: string }>
}) {
  const session = await getServerSession(authOptions)
  const params = await searchParams

  if (!session?.user?.id) {
    redirect('/login')
  }

  // If search params contain org/orgSlug+token, redirect to invite accept
  const orgParam = params.orgSlug || params.org
  if (orgParam && params.token) {
    redirect(`/invite/accept?orgSlug=${encodeURIComponent(orgParam)}&token=${encodeURIComponent(params.token)}`)
  }

  // Honor callbackUrl from NextAuth if present
  if (params.callbackUrl) {
    redirect(params.callbackUrl)
  }

  // Look up org memberships for user
  const membership = await db.membership.findFirst({
    where: { userId: session.user.id },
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

  if (membership) {
    // User has at least one org membership: redirect to first org's tasks
    redirect(`/${membership.organization.slug}/tasks`)
  } else {
    // No org memberships: redirect to onboarding
    redirect('/onboarding')
  }
}
