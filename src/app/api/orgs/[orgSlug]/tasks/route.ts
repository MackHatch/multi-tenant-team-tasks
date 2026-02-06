import { z } from 'zod'
import { requireOrgContext, buildTaskVisibilityWhereWith } from '@/lib/tenancy'
import { jsonOk, jsonError, HttpError } from '@/lib/http'
import { zodParse } from '@/lib/validate'
import { AuditAction } from '@/lib/audit'
import { db } from '@/lib/db'
import { env } from '@/lib/env'
import { consumeOrThrow, getClientIp } from '@/lib/ratelimit'
import { NextRequest } from 'next/server'
import type { Prisma } from '@prisma/client'

const createTaskSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(5000).optional(),
  assignedToMembershipId: z.union([z.string().uuid(), z.null()]).optional(),
})

/**
 * GET /api/orgs/[orgSlug]/tasks
 * Returns paginated tasks with visibility enforcement
 */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ orgSlug: string }> }
) {
  try {
    const { orgSlug } = await params
    const { org, membership } = await requireOrgContext({ orgSlug })

    // Parse query parameters
    const { searchParams } = new URL(req.url)
    const status = searchParams.get('status')
    const assignedToMe = searchParams.get('assignedToMe') === 'true'
    const createdByMe = searchParams.get('createdByMe') === 'true'
    const q = searchParams.get('q') || undefined
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10))
    const pageSize = Math.min(100, Math.max(1, parseInt(searchParams.get('pageSize') || '20', 10)))

    // Build visibility where clause
    const visibilityWhere = buildTaskVisibilityWhereWith(
      membership.role,
      membership.id,
      { orgId: org.id }
    )

    // Build additional filters
    const filters: Prisma.TaskWhereInput = {}

    if (status) {
      filters.status = status as any
    }

    if (assignedToMe) {
      filters.assignedToMembershipId = membership.id
    }

    if (createdByMe) {
      filters.createdByMembershipId = membership.id
    }

    if (q) {
      filters.OR = [
        { title: { contains: q, mode: 'insensitive' } },
        { description: { contains: q, mode: 'insensitive' } },
      ]
    }

    // Combine visibility and filters
    const where: Prisma.TaskWhereInput = {
      AND: [visibilityWhere, filters],
    }

    // Get total count
    const total = await db.task.count({ where })

    // Get paginated tasks
    const tasks = await db.task.findMany({
      where,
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
      skip: (page - 1) * pageSize,
      take: pageSize,
    })

    // Format response
    const items = tasks.map((task) => ({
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
    }))

    return jsonOk({
      items,
      page,
      pageSize,
      total,
    })
  } catch (error) {
    return jsonError(error)
  }
}

/**
 * POST /api/orgs/[orgSlug]/tasks
 * Creates a new task as DRAFT
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ orgSlug: string }> }
) {
  try {
    const { orgSlug } = await params
    const { org, membership } = await requireOrgContext({ orgSlug })

    // Apply rate limiting
    const clientIp = getClientIp(req)
    const rl = await consumeOrThrow({
      request: req,
      keyParts: ['tasks', 'create', org.id, membership.userId, clientIp],
      max: parseInt(env.TASK_CREATE_RATE_LIMIT_MAX_REQUESTS, 10),
      windowSeconds: parseInt(env.RATE_LIMIT_WINDOW_SECONDS, 10),
    })

    // Parse and validate request body
    const body = await req.json()
    const { title, description, assignedToMembershipId } = zodParse(createTaskSchema, body)

    // Validate assignee belongs to org if provided
    if (assignedToMembershipId) {
      const assignee = await db.membership.findUnique({
        where: { id: assignedToMembershipId },
      })

      if (!assignee) {
        throw new HttpError(404, 'NOT_FOUND', 'Assignee membership not found')
      }

      if (assignee.orgId !== org.id) {
        throw new HttpError(403, 'FORBIDDEN', 'Assignee does not belong to this organization')
      }
    }

    // Create task in transaction
    const task = await db.$transaction(async (tx) => {
      const created = await tx.task.create({
        data: {
          orgId: org.id,
          title,
          description: description || null,
          status: 'DRAFT',
          createdByMembershipId: membership.id,
          assignedToMembershipId: assignedToMembershipId || null,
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
          assignedToMembership: assignedToMembershipId
            ? {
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
              }
            : undefined,
        },
      })

      // Write audit log
      await tx.auditEvent.create({
        data: {
          orgId: org.id,
          actorMembershipId: membership.id,
          entityType: 'Task',
          entityId: created.id,
          action: AuditAction.TASK_CREATED,
          metadata: {
            title: created.title,
            status: created.status,
            assignedToMembershipId: created.assignedToMembershipId,
          },
        },
      })

      return created
    })

    // Return created task with rate limit headers
    return jsonOk(
      {
        id: task.id,
        title: task.title,
        description: task.description,
        status: task.status,
        createdAt: task.createdAt,
        updatedAt: task.updatedAt,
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
      {
        status: 201,
        headers: rl.headers,
      }
    )
  } catch (error) {
    return jsonError(error)
  }
}
