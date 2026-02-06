import { z } from 'zod'
import { requireUserId } from '@/lib/auth'
import { jsonOk, jsonError, HttpError } from '@/lib/http'
import { zodParse } from '@/lib/validate'
import { hashToken } from '@/lib/crypto'
import { AuditAction } from '@/lib/audit'
import { db } from '@/lib/db'

const acceptInviteSchema = z.object({
  orgSlug: z.string().min(1),
  token: z.string().min(1),
})

/**
 * POST /api/invites/accept
 * Accepts an invitation by token
 */
export async function POST(req: Request) {
  try {
    const userId = await requireUserId()

    // Parse and validate request body
    const body = await req.json()
    const { orgSlug, token } = zodParse(acceptInviteSchema, body)

    // Hash the token to look up the invite
    const tokenHash = hashToken(token)

    // Find invite by token hash and org slug
    const org = await db.organization.findUnique({
      where: { slug: orgSlug },
    })

    if (!org) {
      throw new HttpError(404, 'ORG_NOT_FOUND', 'Organization not found')
    }

    const invite = await db.invite.findFirst({
      where: {
        orgId: org.id,
        tokenHash,
      },
    })

    if (!invite) {
      throw new HttpError(404, 'INVITE_NOT_FOUND', 'Invalid invitation token')
    }

    // Check if invite is expired
    if (invite.expiresAt < new Date()) {
      throw new HttpError(400, 'INVITE_EXPIRED', 'Invitation has expired')
    }

    // Check if invite is already accepted
    if (invite.acceptedByUserId) {
      throw new HttpError(400, 'INVITE_ALREADY_ACCEPTED', 'Invitation has already been accepted')
    }

    // Verify the email matches the user's email
    const user = await db.user.findUnique({
      where: { id: userId },
    })

    if (!user || user.email !== invite.email) {
      throw new HttpError(403, 'EMAIL_MISMATCH', 'Invitation email does not match your account')
    }

    // Accept invite in transaction
    const result = await db.$transaction(async (tx) => {
      // Upsert membership (create or update if exists)
      const membership = await tx.membership.upsert({
        where: {
          orgId_userId: {
            orgId: org.id,
            userId,
          },
        },
        create: {
          orgId: org.id,
          userId,
          role: invite.role,
        },
        update: {
          // If membership exists, update role to match invite
          role: invite.role,
        },
      })

      // Mark invite as accepted
      await tx.invite.update({
        where: { id: invite.id },
        data: {
          acceptedByUserId: userId,
          acceptedAt: new Date(),
        },
      })

      // Write audit log
      await tx.auditEvent.create({
        data: {
          orgId: org.id,
          actorMembershipId: membership.id,
          entityType: 'Invite',
          entityId: invite.id,
          action: AuditAction.INVITE_ACCEPTED,
          metadata: {
            inviteId: invite.id,
            email: invite.email,
            role: invite.role,
            membershipId: membership.id,
          },
        },
      })

      return { membership, invite }
    })

    // Return success
    return jsonOk({
      success: true,
      organization: {
        id: org.id,
        name: org.name,
        slug: org.slug,
      },
      membership: {
        id: result.membership.id,
        role: result.membership.role,
      },
    })
  } catch (error) {
    return jsonError(error)
  }
}
