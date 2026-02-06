import { z } from 'zod'
import { requireOrgContext, isAdmin } from '@/lib/tenancy'
import { jsonOk, jsonError, HttpError } from '@/lib/http'
import { zodParse } from '@/lib/validate'
import { randomToken, hashToken } from '@/lib/crypto'
import { sendEmail } from '@/lib/email'
import { AuditAction } from '@/lib/audit'
import { db } from '@/lib/db'
import { env } from '@/lib/env'
import { consumeOrThrow, getClientIp } from '@/lib/ratelimit'
import { NextRequest } from 'next/server'

const createInviteSchema = z.object({
  email: z.string().email(),
  role: z.enum(['ADMIN', 'MANAGER', 'MEMBER']),
})

/**
 * POST /api/orgs/[orgSlug]/invites
 * Creates or updates an invite (ADMIN only)
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ orgSlug: string }> }
) {
  try {
    const { orgSlug } = await params
    const { org, membership } = await requireOrgContext({ orgSlug })

    // Only ADMIN can create invites
    if (!isAdmin(membership.role)) {
      throw new HttpError(403, 'FORBIDDEN', 'Only admins can create invites')
    }

    // Apply rate limiting
    const clientIp = getClientIp(req)
    const rl = await consumeOrThrow({
      request: req,
      keyParts: ['invites', org.id, membership.userId, clientIp],
      max: parseInt(env.INVITE_RATE_LIMIT_MAX_REQUESTS, 10),
      windowSeconds: parseInt(env.RATE_LIMIT_WINDOW_SECONDS, 10),
    })

    // Parse and validate request body
    const body = await req.json()
    const { email, role } = zodParse(createInviteSchema, body)

    // Generate secure token
    const token = randomToken(32)
    const tokenHash = hashToken(token)

    // Set expiration to 7 days from now
    const expiresAt = new Date()
    expiresAt.setDate(expiresAt.getDate() + 7)

    // Upsert invite (create or update if exists)
    const invite = await db.$transaction(async (tx) => {
      const upserted = await tx.invite.upsert({
        where: {
          orgId_email: {
            orgId: org.id,
            email,
          },
        },
        create: {
          orgId: org.id,
          email,
          role,
          tokenHash,
          expiresAt,
          invitedByMembershipId: membership.id,
        },
        update: {
          role,
          tokenHash,
          expiresAt,
          invitedByMembershipId: membership.id,
          // Reset acceptance if re-inviting
          acceptedByUserId: null,
          acceptedAt: null,
        },
      })

      // Write audit log
      await tx.auditEvent.create({
        data: {
          orgId: org.id,
          actorMembershipId: membership.id,
          entityType: 'Invite',
          entityId: upserted.id,
          action: AuditAction.INVITE_CREATED,
          metadata: {
            email,
            role,
            expiresAt: expiresAt.toISOString(),
          },
        },
      })

      return upserted
    })

    // Build acceptance URL
    const acceptUrl = `${env.NEXTAUTH_URL}/invite/accept?orgSlug=${orgSlug}&token=${token}`

    // Send email (stub - logs in dev)
    await sendEmail({
      to: email,
      subject: `Invitation to join ${org.name}`,
      html: `
        <h1>You've been invited!</h1>
        <p>You've been invited to join <strong>${org.name}</strong> as a <strong>${role}</strong>.</p>
        <p><a href="${acceptUrl}">Accept invitation</a></p>
        <p>Or copy this link: ${acceptUrl}</p>
        <p>This invitation expires in 7 days.</p>
      `,
      text: `
        You've been invited to join ${org.name} as a ${role}.
        
        Accept invitation: ${acceptUrl}
        
        This invitation expires in 7 days.
      `,
    })

    // Return invite response with rate limit headers
    const response: {
      id: string
      email: string
      role: string
      expiresAt: Date
      createdAt: Date
      inviteLink?: string
    } = {
      id: invite.id,
      email: invite.email,
      role: invite.role,
      expiresAt: invite.expiresAt,
      createdAt: invite.createdAt,
    }

    // In non-production, include inviteLink for testing
    if (env.NODE_ENV !== 'production') {
      response.inviteLink = acceptUrl
    }

    return jsonOk(response, {
      status: 201,
      headers: rl.headers,
    })
  } catch (error) {
    return jsonError(error)
  }
}
