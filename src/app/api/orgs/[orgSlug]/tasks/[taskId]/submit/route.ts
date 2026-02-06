import { requireOrgContext, canSubmitTask } from '@/lib/tenancy'
import { jsonOk, jsonError, HttpError } from '@/lib/http'
import { AuditAction } from '@/lib/audit'
import { db } from '@/lib/db'

/**
 * POST /api/orgs/[orgSlug]/tasks/[taskId]/submit
 * Submits a draft task for approval (creator only)
 */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ orgSlug: string; taskId: string }> }
) {
  try {
    const { orgSlug, taskId } = await params
    const { org, membership } = await requireOrgContext({ orgSlug })

    // Fetch task
    const task = await db.task.findFirst({
      where: {
        id: taskId,
        orgId: org.id,
      },
    })

    if (!task) {
      throw new HttpError(404, 'NOT_FOUND', 'Task not found')
    }

    // Only creator can submit DRAFT
    if (!canSubmitTask(membership.id, task)) {
      throw new HttpError(403, 'FORBIDDEN', 'Only the creator can submit their own draft tasks')
    }

    // Submit task in transaction
    const submittedTask = await db.$transaction(async (tx) => {
      const updated = await tx.task.update({
        where: { id: taskId },
        data: {
          status: 'SUBMITTED',
          submittedAt: new Date(),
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
      })

      // Write audit log
      await tx.auditEvent.create({
        data: {
          orgId: org.id,
          actorMembershipId: membership.id,
          entityType: 'Task',
          entityId: updated.id,
          action: AuditAction.TASK_SUBMITTED,
          metadata: {
            title: updated.title,
          },
        },
      })

      return updated
    })

    // Return submitted task
    return jsonOk({
      id: submittedTask.id,
      title: submittedTask.title,
      description: submittedTask.description,
      status: submittedTask.status,
      createdAt: submittedTask.createdAt,
      updatedAt: submittedTask.updatedAt,
      submittedAt: submittedTask.submittedAt,
      decidedAt: submittedTask.decidedAt,
      decisionReason: submittedTask.decisionReason,
      createdBy: {
        membershipId: submittedTask.createdByMembership.id,
        user: {
          id: submittedTask.createdByMembership.user.id,
          email: submittedTask.createdByMembership.user.email,
          name: submittedTask.createdByMembership.user.name,
          image: submittedTask.createdByMembership.user.image,
        },
      },
      assignedTo: submittedTask.assignedToMembership
        ? {
            membershipId: submittedTask.assignedToMembership.id,
            user: {
              id: submittedTask.assignedToMembership.user.id,
              email: submittedTask.assignedToMembership.user.email,
              name: submittedTask.assignedToMembership.user.name,
              image: submittedTask.assignedToMembership.user.image,
            },
          }
        : null,
    })
  } catch (error) {
    return jsonError(error)
  }
}
