import { requireOrgContext, isAdmin } from '@/lib/tenancy'
import { jsonOk, jsonError, HttpError } from '@/lib/http'
import { db } from '@/lib/db'

/**
 * GET /api/orgs/[orgSlug]/slug-history
 * Returns redirect history for an organization (ADMIN only)
 */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ orgSlug: string }> }
) {
  try {
    const { orgSlug } = await params
    const { org, membership } = await requireOrgContext({ orgSlug })

    // Only ADMIN can view slug history
    if (!isAdmin(membership.role)) {
      throw new HttpError(403, 'FORBIDDEN', 'Only admins can view slug history')
    }

    // Query redirect history ordered by creation date descending
    const redirects = await db.orgSlugRedirect.findMany({
      where: { orgId: org.id },
      orderBy: { createdAt: 'desc' },
      select: {
        fromSlug: true,
        toSlug: true,
        createdAt: true,
      },
    })

    return jsonOk({ items: redirects })
  } catch (error) {
    return jsonError(error)
  }
}
