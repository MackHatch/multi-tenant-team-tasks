import { requireOrgContext } from '@/lib/tenancy'
import { jsonOk, jsonError } from '@/lib/http'
import { db } from '@/lib/db'

/**
 * GET /api/orgs/[orgSlug]/members
 * Returns all memberships for the organization with user details
 */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ orgSlug: string }> }
) {
  try {
    const { orgSlug } = await params
    const { org } = await requireOrgContext({ orgSlug })

    // Get all memberships for the organization with user data
    const memberships = await db.membership.findMany({
      where: { orgId: org.id },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
            image: true,
          },
        },
      },
      orderBy: {
        joinedAt: 'asc',
      },
    })

    // Format response
    const members = memberships.map((m) => ({
      id: m.id,
      role: m.role,
      joinedAt: m.joinedAt,
      user: {
        id: m.user.id,
        email: m.user.email,
        name: m.user.name,
        image: m.user.image,
      },
    }))

    return jsonOk(members)
  } catch (error) {
    return jsonError(error)
  }
}
