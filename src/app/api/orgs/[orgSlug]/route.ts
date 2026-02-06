import { z } from 'zod'
import { requireOrgContext, isAdmin } from '@/lib/tenancy'
import { jsonOk, jsonError, HttpError } from '@/lib/http'
import { zodParse } from '@/lib/validate'
import { normalizeSlug, isValidSlug } from '@/lib/slug'
import { AuditAction } from '@/lib/audit'
import { db } from '@/lib/db'

const updateOrgSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  slug: z.string().min(3).max(40).optional(),
})

/**
 * PATCH /api/orgs/[orgSlug]
 * Updates organization name and/or slug (ADMIN only)
 */
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ orgSlug: string }> }
) {
  try {
    const { orgSlug } = await params
    const { org, membership } = await requireOrgContext({ orgSlug })

    // Only ADMIN can update organization
    if (!isAdmin(membership.role)) {
      throw new HttpError(403, 'FORBIDDEN', 'Only admins can update organization settings')
    }

    // Parse and validate request body
    const body = await req.json()
    const { name, slug: rawSlug } = zodParse(updateOrgSchema, body)

    const updateData: { name?: string; slug?: string } = {}

    if (name !== undefined) {
      updateData.name = name
    }

    if (rawSlug !== undefined) {
      // Normalize and validate slug
      const slug = normalizeSlug(rawSlug)
      
      if (!isValidSlug(slug)) {
        throw new HttpError(400, 'INVALID_SLUG', 'Slug must be 3-40 characters and contain only lowercase letters, numbers, and hyphens')
      }

      // Check if slug is already taken by another org
      const existingOrg = await db.organization.findUnique({
        where: { slug },
      })

      if (existingOrg && existingOrg.id !== org.id) {
        throw new HttpError(409, 'SLUG_TAKEN', 'This slug is already taken. Please choose another.', { slug })
      }

      updateData.slug = slug
    }

    // If no updates, return current org
    if (Object.keys(updateData).length === 0) {
      return jsonOk({
        id: org.id,
        name: org.name,
        slug: org.slug,
        createdAt: org.createdAt,
      })
    }

    // Update organization in transaction
    const result = await db.$transaction(async (tx) => {
      const updated = await tx.organization.update({
        where: { id: org.id },
        data: updateData,
      })

      // If slug changed, handle redirect records
      if (updateData.slug && updateData.slug !== org.slug) {
        const oldSlug = org.slug
        const newSlug = updateData.slug

        // Check if oldSlug already has a redirect (chain-collapse)
        const existingRedirect = await tx.orgSlugRedirect.findUnique({
          where: { fromSlug: oldSlug },
        })

        if (existingRedirect) {
          // Update existing redirect to point to final destination
          await tx.orgSlugRedirect.update({
            where: { fromSlug: oldSlug },
            data: { toSlug: newSlug },
          })
        } else {
          // Create new redirect record
          await tx.orgSlugRedirect.create({
            data: {
              orgId: org.id,
              fromSlug: oldSlug,
              toSlug: newSlug,
            },
          })
        }

        // Also update any redirects that point to oldSlug to point to newSlug (chain-collapse)
        await tx.orgSlugRedirect.updateMany({
          where: { toSlug: oldSlug },
          data: { toSlug: newSlug },
        })
      }

      // Write audit log
      await tx.auditEvent.create({
        data: {
          orgId: org.id,
          actorMembershipId: membership.id,
          entityType: 'Organization',
          entityId: org.id,
          action: AuditAction.ORG_UPDATED,
          metadata: {
            ...(name !== undefined && { name }),
            ...(rawSlug !== undefined && { slug: updateData.slug }),
          },
        },
      })

      return updated
    })

    // Return updated organization
    return jsonOk({
      id: result.id,
      name: result.name,
      slug: result.slug,
      createdAt: result.createdAt,
    })
  } catch (error) {
    return jsonError(error)
  }
}
