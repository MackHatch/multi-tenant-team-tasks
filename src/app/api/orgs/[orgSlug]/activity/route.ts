import { requireOrgContext } from '@/lib/tenancy'
import { jsonOk, jsonError } from '@/lib/http'
import { db } from '@/lib/db'

/**
 * GET /api/orgs/[orgSlug]/activity
 * Returns the latest audit events for the organization
 */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ orgSlug: string }> }
) {
  try {
    const { orgSlug } = await params
    const { org } = await requireOrgContext({ orgSlug })

    // Fetch latest 50 audit events for the organization
    const events = await db.auditEvent.findMany({
      where: {
        orgId: org.id,
      },
      include: {
        actorMembership: {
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
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
      take: 50,
    })

    // Format response
    const activities = events.map((event) => ({
      id: event.id,
      entityType: event.entityType,
      entityId: event.entityId,
      action: event.action,
      metadata: event.metadata,
      createdAt: event.createdAt,
      actor: event.actorMembership
        ? {
            membershipId: event.actorMembership.id,
            role: event.actorMembership.role,
            user: {
              id: event.actorMembership.user.id,
              email: event.actorMembership.user.email,
              name: event.actorMembership.user.name,
              image: event.actorMembership.user.image,
            },
          }
        : null,
    }))

    return jsonOk(activities)
  } catch (error) {
    return jsonError(error)
  }
}
