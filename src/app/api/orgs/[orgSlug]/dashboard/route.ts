import { requireOrgContext, isApprover } from '@/lib/tenancy'
import { jsonOk, jsonError } from '@/lib/http'
import { db } from '@/lib/db'

/**
 * GET /api/orgs/[orgSlug]/dashboard
 * Returns dashboard data including KPIs, pending approvals, and recent activity
 */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ orgSlug: string }> }
) {
  try {
    const { orgSlug } = await params
    const { org, membership } = await requireOrgContext({ orgSlug })

    const isApproverRole = isApprover(membership.role)

    // Fetch KPIs in parallel
    const [
      totalTasks,
      draftCount,
      submittedCount,
      approvedCount,
      rejectedCount,
      pendingMyApprovalsCount,
    ] = await Promise.all([
      // Total tasks
      db.task.count({
        where: { orgId: org.id },
      }),
      // Draft tasks
      db.task.count({
        where: { orgId: org.id, status: 'DRAFT' },
      }),
      // Submitted tasks
      db.task.count({
        where: { orgId: org.id, status: 'SUBMITTED' },
      }),
      // Approved tasks
      db.task.count({
        where: { orgId: org.id, status: 'APPROVED' },
      }),
      // Rejected tasks
      db.task.count({
        where: { orgId: org.id, status: 'REJECTED' },
      }),
      // Pending approvals (only for approvers)
      isApproverRole
        ? db.task.count({
            where: { orgId: org.id, status: 'SUBMITTED' },
          })
        : Promise.resolve(0),
    ])

    // Fetch pending approvals (only for approvers)
    const pendingApprovals = isApproverRole
      ? await db.task.findMany({
          where: {
            orgId: org.id,
            status: 'SUBMITTED',
          },
          include: {
            createdByMembership: {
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
            assignedToMembership: {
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
          take: 10,
        })
      : []

    // Fetch recent activity (latest 20 audit events)
    const recentActivity = await db.auditEvent.findMany({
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
      take: 20,
    })

    // Format response
    return jsonOk({
      kpis: {
        totalTasks,
        draftCount,
        submittedCount,
        approvedCount,
        rejectedCount,
        pendingMyApprovalsCount,
      },
      pendingApprovals: pendingApprovals.map((task) => ({
        id: task.id,
        title: task.title,
        createdAt: task.createdAt,
        createdBy: {
          membershipId: task.createdByMembership.id,
          user: {
            id: task.createdByMembership.user.id,
            email: task.createdByMembership.user.email,
            name: task.createdByMembership.user.name,
            image: task.createdByMembership.user.image,
          },
        },
        assignedTo: task.assignedToMembership
          ? {
              membershipId: task.assignedToMembership.id,
              user: {
                id: task.assignedToMembership.user.id,
                email: task.assignedToMembership.user.email,
                name: task.assignedToMembership.user.name,
                image: task.assignedToMembership.user.image,
              },
            }
          : null,
      })),
      recentActivity: recentActivity.map((event) => ({
        id: event.id,
        action: event.action,
        entityType: event.entityType,
        entityId: event.entityId,
        metadata: event.metadata,
        createdAt: event.createdAt,
        actor: event.actorMembership
          ? {
              membershipId: event.actorMembership.id,
              user: {
                id: event.actorMembership.user.id,
                email: event.actorMembership.user.email,
                name: event.actorMembership.user.name,
                image: event.actorMembership.user.image,
              },
            }
          : null,
      })),
    })
  } catch (error) {
    return jsonError(error)
  }
}
