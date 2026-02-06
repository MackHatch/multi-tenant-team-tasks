import { z } from 'zod'
import { requireOrgContext, canDecideTask } from '@/lib/tenancy'
import { jsonOk, jsonError, HttpError } from '@/lib/http'
import { zodParse } from '@/lib/validate'
import { AuditAction } from '@/lib/audit'
import { db } from '@/lib/db'

const decideTaskSchema = z.object({
  decision: z.enum(['APPROVE', 'REJECT']),
  reason: z.string().max(1000).optional(),
})

/**
 * POST /api/orgs/[orgSlug]/tasks/[taskId]/decide
 * Approves or rejects a submitted task (ADMIN/MANAGER only)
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

    // Only ADMIN/MANAGER can decide, and only when SUBMITTED
    if (!canDecideTask(membership.role, task)) {
      throw new HttpError(
        403,
        'FORBIDDEN',
        'Only admins and managers can approve or reject submitted tasks'
      )
    }

    // Parse and validate request body
    const body = await req.json()
    const { decision, reason } = zodParse(decideTaskSchema, body)

    // Determine new status based on decision
    const newStatus = decision === 'APPROVE' ? 'APPROVED' : 'REJECTED'
    const auditAction = decision === 'APPROVE' ? AuditAction.TASK_APPROVED : AuditAction.TASK_REJECTED

    // Update task in transaction
    const decidedTask = await db.$transaction(async (tx) => {
      const updated = await tx.task.update({
        where: { id: taskId },
        data: {
          status: newStatus,
          decidedAt: new Date(),
          decisionByMembershipId: membership.id,
          decisionReason: reason || null,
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
          action: auditAction,
          metadata: {
            reason: reason || null,
            title: updated.title,
          },
        },
      })

      return updated
    })

    // Return decided task
    return jsonOk({
      id: decidedTask.id,
      title: decidedTask.title,
      description: decidedTask.description,
      status: decidedTask.status,
      createdAt: decidedTask.createdAt,
      updatedAt: decidedTask.updatedAt,
      submittedAt: decidedTask.submittedAt,
      decidedAt: decidedTask.decidedAt,
      decisionReason: decidedTask.decisionReason,
      createdBy: {
        membershipId: decidedTask.createdByMembership.id,
        user: {
          id: decidedTask.createdByMembership.user.id,
          email: decidedTask.createdByMembership.user.email,
          name: decidedTask.createdByMembership.user.name,
          image: decidedTask.createdByMembership.user.image,
        },
      },
      assignedTo: decidedTask.assignedToMembership
        ? {
            membershipId: decidedTask.assignedToMembership.id,
            user: {
              id: decidedTask.assignedToMembership.user.id,
              email: decidedTask.assignedToMembership.user.email,
              name: decidedTask.assignedToMembership.user.name,
              image: decidedTask.assignedToMembership.user.image,
            },
          }
        : null,
    })
  } catch (error) {
    return jsonError(error)
  }
}
