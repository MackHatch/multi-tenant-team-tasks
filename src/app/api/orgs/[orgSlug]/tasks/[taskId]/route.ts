import { z } from 'zod'
import { requireOrgContext, canEditDraftTask, buildTaskVisibilityWhere } from '@/lib/tenancy'
import { jsonOk, jsonError, HttpError } from '@/lib/http'
import { zodParse } from '@/lib/validate'
import { AuditAction } from '@/lib/audit'
import { db } from '@/lib/db'
import type { Prisma } from '@prisma/client'

const updateTaskSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  description: z.string().max(5000).optional(),
  assignedToMembershipId: z.union([z.string().uuid(), z.null()]).optional(),
})

/**
 * GET /api/orgs/[orgSlug]/tasks/[taskId]
 * Returns a task with comments and audit events
 */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ orgSlug: string; taskId: string }> }
) {
  try {
    const { orgSlug, taskId } = await params
    const { org, membership } = await requireOrgContext({ orgSlug })

    // Fetch task by id and orgId
    const task = await db.task.findFirst({
      where: {
        id: taskId,
        orgId: org.id,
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

    if (!task) {
      throw new HttpError(404, 'NOT_FOUND', 'Task not found')
    }

    // Enforce visibility - check if user can view this task
    const visibilityWhere = buildTaskVisibilityWhere(membership.role, membership.id)
    
    // Check if task matches visibility rules
    // For managers/admins, visibilityWhere is empty {}, so they can see all
    // For members, we need to check if task matches the OR conditions
    let canView = false
    
    if (membership.role === 'ADMIN' || membership.role === 'MANAGER') {
      canView = true // Managers and admins can see all tasks
    } else {
      // MEMBER visibility check
      canView =
        task.createdByMembershipId === membership.id ||
        task.assignedToMembershipId === membership.id ||
        task.status === 'SUBMITTED' ||
        task.status === 'APPROVED' ||
        task.status === 'REJECTED'
    }

    if (!canView) {
      throw new HttpError(403, 'FORBIDDEN', 'You do not have permission to view this task')
    }

    // Fetch comments
    const comments = await db.taskComment.findMany({
      where: {
        taskId: task.id,
        orgId: org.id,
      },
      include: {
        authorMembership: {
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
        createdAt: 'asc',
      },
    })

    // Fetch audit events for this task
    const events = await db.auditEvent.findMany({
      where: {
        orgId: org.id,
        entityType: 'Task',
        entityId: task.id,
      },
      include: {
        actorMembership: {
          include: {
            user: {
              select: {
                id: true,
                email: true,
                name: true,
              },
            },
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    })

    // Format response
    return jsonOk({
      task: {
        id: task.id,
        title: task.title,
        description: task.description,
        status: task.status,
        createdAt: task.createdAt,
        updatedAt: task.updatedAt,
        submittedAt: task.submittedAt,
        decidedAt: task.decidedAt,
        decisionReason: task.decisionReason,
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
      },
      comments: comments.map((comment) => ({
        id: comment.id,
        body: comment.body,
        createdAt: comment.createdAt,
        author: {
          membershipId: comment.authorMembership.id,
          user: {
            id: comment.authorMembership.user.id,
            email: comment.authorMembership.user.email,
            name: comment.authorMembership.user.name,
            image: comment.authorMembership.user.image,
          },
        },
      })),
      events: events.map((event) => ({
        id: event.id,
        action: event.action,
        metadata: event.metadata,
        createdAt: event.createdAt,
        actor: event.actorMembership
          ? {
              membershipId: event.actorMembership.id,
              user: {
                id: event.actorMembership.user.id,
                email: event.actorMembership.user.email,
                name: event.actorMembership.user.name,
              },
            }
          : null,
      })),
    })
  } catch (error) {
    return jsonError(error)
  }
}

/**
 * PATCH /api/orgs/[orgSlug]/tasks/[taskId]
 * Updates a task (only DRAFT tasks can be edited)
 */
export async function PATCH(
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

    // Only allow edits while task.status == DRAFT
    if (task.status !== 'DRAFT') {
      throw new HttpError(400, 'INVALID_STATUS', 'Only draft tasks can be edited')
    }

    // Check permissions: MEMBER can only edit own drafts; ADMIN/MANAGER can edit any draft
    if (!canEditDraftTask(membership.role, membership.id, task)) {
      throw new HttpError(403, 'FORBIDDEN', 'You do not have permission to edit this task')
    }

    // Parse and validate request body
    const body = await req.json()
    const updateData = zodParse(updateTaskSchema, body)

    // Validate assignee belongs to org if provided
    if (updateData.assignedToMembershipId !== undefined) {
      if (updateData.assignedToMembershipId !== null) {
        const assignee = await db.membership.findUnique({
          where: { id: updateData.assignedToMembershipId },
        })

        if (!assignee) {
          throw new HttpError(404, 'NOT_FOUND', 'Assignee membership not found')
        }

        if (assignee.orgId !== org.id) {
          throw new HttpError(403, 'FORBIDDEN', 'Assignee does not belong to this organization')
        }
      }
    }

    // Update task in transaction
    const updatedTask = await db.$transaction(async (tx) => {
      const updated = await tx.task.update({
        where: { id: taskId },
        data: {
          ...(updateData.title !== undefined && { title: updateData.title }),
          ...(updateData.description !== undefined && {
            description: updateData.description || null,
          }),
          ...(updateData.assignedToMembershipId !== undefined && {
            assignedToMembershipId: updateData.assignedToMembershipId,
          }),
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
          action: AuditAction.TASK_UPDATED,
          metadata: {
            changes: updateData,
            previousTitle: task.title,
            previousDescription: task.description,
            previousAssignedToMembershipId: task.assignedToMembershipId,
          },
        },
      })

      return updated
    })

    // Return updated task
    return jsonOk({
      id: updatedTask.id,
      title: updatedTask.title,
      description: updatedTask.description,
      status: updatedTask.status,
      createdAt: updatedTask.createdAt,
      updatedAt: updatedTask.updatedAt,
      submittedAt: updatedTask.submittedAt,
      decidedAt: updatedTask.decidedAt,
      decisionReason: updatedTask.decisionReason,
      createdBy: {
        membershipId: updatedTask.createdByMembership.id,
        user: {
          id: updatedTask.createdByMembership.user.id,
          email: updatedTask.createdByMembership.user.email,
          name: updatedTask.createdByMembership.user.name,
          image: updatedTask.createdByMembership.user.image,
        },
      },
      assignedTo: updatedTask.assignedToMembership
        ? {
            membershipId: updatedTask.assignedToMembership.id,
            user: {
              id: updatedTask.assignedToMembership.user.id,
              email: updatedTask.assignedToMembership.user.email,
              name: updatedTask.assignedToMembership.user.name,
              image: updatedTask.assignedToMembership.user.image,
            },
          }
        : null,
    })
  } catch (error) {
    return jsonError(error)
  }
}
