import { z } from 'zod'
import { requireOrgContext, isAdmin } from '@/lib/tenancy'
import { jsonOk, jsonError, HttpError } from '@/lib/http'
import { zodParse } from '@/lib/validate'
import { AuditAction } from '@/lib/audit'
import { db } from '@/lib/db'

const updateRoleSchema = z.object({
  role: z.enum(['ADMIN', 'MANAGER', 'MEMBER']),
})

/**
 * PATCH /api/orgs/[orgSlug]/members/[membershipId]
 * Updates a member's role (ADMIN only)
 */
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ orgSlug: string; membershipId: string }> }
) {
  try {
    const { orgSlug, membershipId } = await params
    const { org, membership: actorMembership } = await requireOrgContext({ orgSlug })

    // Only ADMIN can change roles
    if (!isAdmin(actorMembership.role)) {
      throw new HttpError(403, 'FORBIDDEN', 'Only admins can change member roles')
    }

    // Parse and validate request body
    const body = await req.json()
    const { role: newRole } = zodParse(updateRoleSchema, body)

    // Get target membership
    const targetMembership = await db.membership.findUnique({
      where: { id: membershipId },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
          },
        },
      },
    })

    if (!targetMembership) {
      throw new HttpError(404, 'NOT_FOUND', 'Membership not found')
    }

    // Verify target membership belongs to this organization
    if (targetMembership.orgId !== org.id) {
      throw new HttpError(403, 'FORBIDDEN', 'Membership does not belong to this organization')
    }

    const oldRole = targetMembership.role

    // If changing from ADMIN, check if it's the last admin
    if (oldRole === 'ADMIN' && newRole !== 'ADMIN') {
      const adminCount = await db.membership.count({
        where: {
          orgId: org.id,
          role: 'ADMIN',
        },
      })

      if (adminCount <= 1) {
        throw new HttpError(
          400,
          'LAST_ADMIN',
          'Cannot remove the last admin from the organization'
        )
      }
    }

    // Update membership role
    const updatedMembership = await db.$transaction(async (tx) => {
      const updated = await tx.membership.update({
        where: { id: membershipId },
        data: { role: newRole },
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
      })

      // Write audit log
      await tx.auditEvent.create({
        data: {
          orgId: org.id,
          actorMembershipId: actorMembership.id,
          entityType: 'Membership',
          entityId: membershipId,
          action: AuditAction.MEMBERSHIP_ROLE_CHANGED,
          metadata: {
            targetMembershipId: membershipId,
            targetUserId: targetMembership.user.id,
            targetUserEmail: targetMembership.user.email,
            fromRole: oldRole,
            toRole: newRole,
          },
        },
      })

      return updated
    })

    // Return updated membership
    return jsonOk({
      id: updatedMembership.id,
      role: updatedMembership.role,
      joinedAt: updatedMembership.joinedAt,
      user: {
        id: updatedMembership.user.id,
        email: updatedMembership.user.email,
        name: updatedMembership.user.name,
        image: updatedMembership.user.image,
      },
    })
  } catch (error) {
    return jsonError(error)
  }
}
