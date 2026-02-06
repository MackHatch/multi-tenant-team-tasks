import { z } from 'zod'
import { requireUserId } from '@/lib/auth'
import { jsonOk, jsonError, HttpError } from '@/lib/http'
import { zodParse } from '@/lib/validate'
import { normalizeSlug, isValidSlug } from '@/lib/slug'
import { AuditAction } from '@/lib/audit'
import { db } from '@/lib/db'

const createOrgSchema = z.object({
  name: z.string().min(1).max(100),
  slug: z.string().min(3).max(40),
})

/**
 * GET /api/orgs
 * Returns organizations the authenticated user is a member of
 */
export async function GET() {
  try {
    const userId = await requireUserId()

    // Get all memberships for the user with organization data
    const memberships = await db.membership.findMany({
      where: { userId },
      include: {
        organization: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
      },
    })

    // Extract organizations
    const orgs = memberships.map((m) => m.organization)

    return jsonOk(orgs)
  } catch (error) {
    return jsonError(error)
  }
}

/**
 * POST /api/orgs
 * Creates a new organization with the authenticated user as ADMIN and starter tasks
 */
export async function POST(req: Request) {
  try {
    const userId = await requireUserId()

    // Parse and validate request body
    const body = await req.json()
    const { name, slug: rawSlug } = zodParse(createOrgSchema, body)

    // Normalize and validate slug
    const slug = normalizeSlug(rawSlug)
    
    if (!isValidSlug(slug)) {
      throw new HttpError(400, 'INVALID_SLUG', 'Slug must be 3-40 characters and contain only lowercase letters, numbers, and hyphens')
    }

    // Check if slug is already taken
    const existingOrg = await db.organization.findUnique({
      where: { slug },
    })

    if (existingOrg) {
      throw new HttpError(409, 'SLUG_TAKEN', 'This slug is already taken. Please choose another.', { slug })
    }

    // Create organization, membership, and starter tasks in a transaction
    const result = await db.$transaction(async (tx) => {
      // Create organization
      const org = await tx.organization.create({
        data: {
          name,
          slug,
          createdByUserId: userId,
        },
      })

      // Create membership with ADMIN role
      const membership = await tx.membership.create({
        data: {
          orgId: org.id,
          userId,
          role: 'ADMIN',
        },
      })

      // Write audit log for org creation
      await tx.auditEvent.create({
        data: {
          orgId: org.id,
          actorMembershipId: membership.id,
          entityType: 'Organization',
          entityId: org.id,
          action: AuditAction.ORG_CREATED,
          metadata: { name, slug },
        },
      })

      // Create starter tasks
      const now = new Date()

      // 1) DRAFT task
      const draftTask = await tx.task.create({
        data: {
          orgId: org.id,
          title: 'Welcome: Create your first task',
          description: 'This is a draft task. You can edit it, assign it, and submit it for approval.',
          status: 'DRAFT',
          createdByMembershipId: membership.id,
          assignedToMembershipId: membership.id,
        },
      })

      await tx.auditEvent.create({
        data: {
          orgId: org.id,
          actorMembershipId: membership.id,
          entityType: 'Task',
          entityId: draftTask.id,
          action: AuditAction.TASK_CREATED,
          metadata: { title: draftTask.title, status: draftTask.status },
        },
      })

      // 2) SUBMITTED task
      const submittedTask = await tx.task.create({
        data: {
          orgId: org.id,
          title: 'Welcome: Submit a task for approval',
          description: 'This task has been submitted and is waiting for approval.',
          status: 'SUBMITTED',
          createdByMembershipId: membership.id,
          assignedToMembershipId: membership.id,
          submittedAt: now,
        },
      })

      await tx.auditEvent.create({
        data: {
          orgId: org.id,
          actorMembershipId: membership.id,
          entityType: 'Task',
          entityId: submittedTask.id,
          action: AuditAction.TASK_CREATED,
          metadata: { title: submittedTask.title, status: submittedTask.status },
        },
      })

      await tx.auditEvent.create({
        data: {
          orgId: org.id,
          actorMembershipId: membership.id,
          entityType: 'Task',
          entityId: submittedTask.id,
          action: AuditAction.TASK_SUBMITTED,
          metadata: { title: submittedTask.title },
        },
      })

      // Add comment to SUBMITTED task
      const comment = await tx.taskComment.create({
        data: {
          orgId: org.id,
          taskId: submittedTask.id,
          authorMembershipId: membership.id,
          body: 'This is an example comment. Comments help teams collaborate on tasks.',
        },
      })

      await tx.auditEvent.create({
        data: {
          orgId: org.id,
          actorMembershipId: membership.id,
          entityType: 'Task',
          entityId: submittedTask.id,
          action: AuditAction.TASK_COMMENT_ADDED,
          metadata: { taskTitle: submittedTask.title, commentId: comment.id },
        },
      })

      // 3) APPROVED task
      const approvedTask = await tx.task.create({
        data: {
          orgId: org.id,
          title: 'Welcome: An approved task',
          description: 'This task has been approved and is ready to be worked on.',
          status: 'APPROVED',
          createdByMembershipId: membership.id,
          assignedToMembershipId: membership.id,
          submittedAt: new Date(now.getTime() - 2 * 60 * 60 * 1000), // 2 hours ago
          decidedAt: new Date(now.getTime() - 1 * 60 * 60 * 1000), // 1 hour ago
          decisionByMembershipId: membership.id,
          decisionReason: 'Looks good! Approved for implementation.',
        },
      })

      await tx.auditEvent.create({
        data: {
          orgId: org.id,
          actorMembershipId: membership.id,
          entityType: 'Task',
          entityId: approvedTask.id,
          action: AuditAction.TASK_CREATED,
          metadata: { title: approvedTask.title, status: approvedTask.status },
        },
      })

      await tx.auditEvent.create({
        data: {
          orgId: org.id,
          actorMembershipId: membership.id,
          entityType: 'Task',
          entityId: approvedTask.id,
          action: AuditAction.TASK_SUBMITTED,
          metadata: { title: approvedTask.title },
        },
      })

      await tx.auditEvent.create({
        data: {
          orgId: org.id,
          actorMembershipId: membership.id,
          entityType: 'Task',
          entityId: approvedTask.id,
          action: AuditAction.TASK_APPROVED,
          metadata: { title: approvedTask.title, reason: approvedTask.decisionReason },
        },
      })

      // 4) REJECTED task
      const rejectedTask = await tx.task.create({
        data: {
          orgId: org.id,
          title: 'Welcome: A rejected task',
          description: 'This task was rejected. You can see the reason below.',
          status: 'REJECTED',
          createdByMembershipId: membership.id,
          assignedToMembershipId: null,
          submittedAt: new Date(now.getTime() - 3 * 60 * 60 * 1000), // 3 hours ago
          decidedAt: new Date(now.getTime() - 2 * 60 * 60 * 1000), // 2 hours ago
          decisionByMembershipId: membership.id,
          decisionReason: 'This is an example rejection reason. In real scenarios, tasks might be rejected if they need more information or don\'t meet requirements.',
        },
      })

      await tx.auditEvent.create({
        data: {
          orgId: org.id,
          actorMembershipId: membership.id,
          entityType: 'Task',
          entityId: rejectedTask.id,
          action: AuditAction.TASK_CREATED,
          metadata: { title: rejectedTask.title, status: rejectedTask.status },
        },
      })

      await tx.auditEvent.create({
        data: {
          orgId: org.id,
          actorMembershipId: membership.id,
          entityType: 'Task',
          entityId: rejectedTask.id,
          action: AuditAction.TASK_SUBMITTED,
          metadata: { title: rejectedTask.title },
        },
      })

      await tx.auditEvent.create({
        data: {
          orgId: org.id,
          actorMembershipId: membership.id,
          entityType: 'Task',
          entityId: rejectedTask.id,
          action: AuditAction.TASK_REJECTED,
          metadata: { title: rejectedTask.title, reason: rejectedTask.decisionReason },
        },
      })

      return { org, membership }
    })

    // Return created organization
    return jsonOk(
      {
        id: result.org.id,
        name: result.org.name,
        slug: result.org.slug,
        createdAt: result.org.createdAt,
      },
      { status: 201 }
    )
  } catch (error) {
    return jsonError(error)
  }
}
