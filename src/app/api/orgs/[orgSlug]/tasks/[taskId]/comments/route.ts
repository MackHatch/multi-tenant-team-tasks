import { z } from 'zod'
import { requireOrgContext, buildTaskVisibilityWhere } from '@/lib/tenancy'
import { jsonOk, jsonError, HttpError } from '@/lib/http'
import { zodParse } from '@/lib/validate'
import { AuditAction } from '@/lib/audit'
import { db } from '@/lib/db'
import { env } from '@/lib/env'
import { consumeOrThrow, getClientIp } from '@/lib/ratelimit'
import { NextRequest } from 'next/server'

const createCommentSchema = z.object({
  body: z.string().min(1).max(5000),
})

/**
 * POST /api/orgs/[orgSlug]/tasks/[taskId]/comments
 * Creates a comment on a task
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ orgSlug: string; taskId: string }> }
) {
  try {
    const { orgSlug, taskId } = await params
    const { org, membership } = await requireOrgContext({ orgSlug })

    // Apply rate limiting
    const clientIp = getClientIp(req)
    const rl = await consumeOrThrow({
      request: req,
      keyParts: ['tasks', 'comment', org.id, membership.userId, clientIp],
      max: parseInt(env.COMMENT_RATE_LIMIT_MAX_REQUESTS, 10),
      windowSeconds: parseInt(env.RATE_LIMIT_WINDOW_SECONDS, 10),
    })

    // Fetch task and ensure it exists
    const task = await db.task.findFirst({
      where: {
        id: taskId,
        orgId: org.id,
      },
    })

    if (!task) {
      throw new HttpError(404, 'NOT_FOUND', 'Task not found')
    }

    // Ensure task is visible to user
    // Check visibility rules similar to GET handler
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
      throw new HttpError(403, 'FORBIDDEN', 'You do not have permission to comment on this task')
    }

    // Parse and validate request body
    const body = await req.json()
    const { body: commentBody } = zodParse(createCommentSchema, body)

    // Create comment in transaction
    const comment = await db.$transaction(async (tx) => {
      const created = await tx.taskComment.create({
        data: {
          orgId: org.id,
          taskId: task.id,
          authorMembershipId: membership.id,
          body: commentBody,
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
      })

      // Write audit log
      await tx.auditEvent.create({
        data: {
          orgId: org.id,
          actorMembershipId: membership.id,
          entityType: 'Task',
          entityId: task.id,
          action: AuditAction.TASK_COMMENT_ADDED,
          metadata: {
            commentId: created.id,
            taskTitle: task.title,
          },
        },
      })

      return created
    })

    // Return created comment with rate limit headers
    return jsonOk(
      {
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
      },
      {
        status: 201,
        headers: rl.headers,
      }
    )
  } catch (error) {
    return jsonError(error)
  }
}
