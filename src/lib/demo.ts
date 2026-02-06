import { db } from './db'
import { AuditAction } from './audit'

/**
 * Ensure demo data exists for a user (idempotent)
 * Creates or updates demo organization, membership, tasks, and audit events
 */
export async function ensureDemoData(userId: string) {
  const demoOrgSlug = 'demo-workspace'
  const demoOrgName = 'Demo Workspace'

  // Find or create organization
  let org = await db.organization.findUnique({
    where: { slug: demoOrgSlug },
  })

  if (!org) {
    org = await db.organization.create({
      data: {
        name: demoOrgName,
        slug: demoOrgSlug,
        createdByUserId: userId,
      },
    })
  }

  // Upsert membership for user as ADMIN
  let membership = await db.membership.findUnique({
    where: {
      orgId_userId: {
        orgId: org.id,
        userId,
      },
    },
  })

  if (!membership) {
    membership = await db.membership.create({
      data: {
        orgId: org.id,
        userId,
        role: 'ADMIN',
      },
    })

    // Create audit event for org creation (only if membership was just created)
    await db.auditEvent.create({
      data: {
        orgId: org.id,
        actorMembershipId: membership.id,
        entityType: 'Organization',
        entityId: org.id,
        action: AuditAction.ORG_CREATED,
        metadata: {
          name: demoOrgName,
          slug: demoOrgSlug,
          demoTag: true,
        },
      },
    })
  }

  // Ensure demo tasks exist (check by titles to avoid duplicates)
  const taskTitles = [
    'Draft Task - Review Documentation',
    'Submitted Task - Website Redesign',
    'Approved Task - Implement Feature',
    'Rejected Task - Remove Feature',
  ]

  const existingTasks = await db.task.findMany({
    where: {
      orgId: org.id,
      title: {
        in: taskTitles,
      },
    },
  })

  const existingTitles = new Set(existingTasks.map((t) => t.title))

  // Create DRAFT task
  if (!existingTitles.has('Draft Task - Review Documentation')) {
    const draftTask = await db.task.create({
      data: {
        orgId: org.id,
        title: 'Draft Task - Review Documentation',
        description: 'This is a draft task that needs to be completed before submission.',
        status: 'DRAFT',
        createdByMembershipId: membership.id,
        assignedToMembershipId: membership.id,
      },
    })

    await db.auditEvent.create({
      data: {
        orgId: org.id,
        actorMembershipId: membership.id,
        entityType: 'Task',
        entityId: draftTask.id,
        action: AuditAction.TASK_CREATED,
        metadata: {
          title: draftTask.title,
          status: draftTask.status,
          demoTag: true,
        },
      },
    })
  }

  // Create SUBMITTED task
  if (!existingTitles.has('Submitted Task - Website Redesign')) {
    const submittedTask = await db.task.create({
      data: {
        orgId: org.id,
        title: 'Submitted Task - Website Redesign',
        description: 'Redesign the company website with modern UI/UX principles.',
        status: 'SUBMITTED',
        createdByMembershipId: membership.id,
        assignedToMembershipId: membership.id,
        submittedAt: new Date(),
      },
    })

    await db.auditEvent.create({
      data: {
        orgId: org.id,
        actorMembershipId: membership.id,
        entityType: 'Task',
        entityId: submittedTask.id,
        action: AuditAction.TASK_CREATED,
        metadata: {
          title: submittedTask.title,
          status: submittedTask.status,
          demoTag: true,
        },
      },
    })

    await db.auditEvent.create({
      data: {
        orgId: org.id,
        actorMembershipId: membership.id,
        entityType: 'Task',
        entityId: submittedTask.id,
        action: AuditAction.TASK_SUBMITTED,
        metadata: {
          title: submittedTask.title,
          demoTag: true,
        },
      },
    })
  }

  // Create APPROVED task
  if (!existingTitles.has('Approved Task - Implement Feature')) {
    const approvedTask = await db.task.create({
      data: {
        orgId: org.id,
        title: 'Approved Task - Implement Feature',
        description: 'Implement the new authentication feature with OAuth support.',
        status: 'APPROVED',
        createdByMembershipId: membership.id,
        assignedToMembershipId: membership.id,
        submittedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
        decidedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
        decisionByMembershipId: membership.id,
        decisionReason: 'Looks good! Approved for implementation.',
      },
    })

    await db.auditEvent.create({
      data: {
        orgId: org.id,
        actorMembershipId: membership.id,
        entityType: 'Task',
        entityId: approvedTask.id,
        action: AuditAction.TASK_CREATED,
        metadata: {
          title: approvedTask.title,
          status: approvedTask.status,
          demoTag: true,
        },
      },
    })

    await db.auditEvent.create({
      data: {
        orgId: org.id,
        actorMembershipId: membership.id,
        entityType: 'Task',
        entityId: approvedTask.id,
        action: AuditAction.TASK_SUBMITTED,
        metadata: {
          title: approvedTask.title,
          demoTag: true,
        },
      },
    })

    await db.auditEvent.create({
      data: {
        orgId: org.id,
        actorMembershipId: membership.id,
        entityType: 'Task',
        entityId: approvedTask.id,
        action: AuditAction.TASK_APPROVED,
        metadata: {
          title: approvedTask.title,
          reason: approvedTask.decisionReason,
          demoTag: true,
        },
      },
    })
  }

  // Create REJECTED task
  if (!existingTitles.has('Rejected Task - Remove Feature')) {
    const rejectedTask = await db.task.create({
      data: {
        orgId: org.id,
        title: 'Rejected Task - Remove Feature',
        description: 'Remove the deprecated feature from the codebase.',
        status: 'REJECTED',
        createdByMembershipId: membership.id,
        assignedToMembershipId: null,
        submittedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
        decidedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
        decisionByMembershipId: membership.id,
        decisionReason: 'This feature is still in use by some clients. Please reconsider.',
      },
    })

    await db.auditEvent.create({
      data: {
        orgId: org.id,
        actorMembershipId: membership.id,
        entityType: 'Task',
        entityId: rejectedTask.id,
        action: AuditAction.TASK_CREATED,
        metadata: {
          title: rejectedTask.title,
          status: rejectedTask.status,
          demoTag: true,
        },
      },
    })

    await db.auditEvent.create({
      data: {
        orgId: org.id,
        actorMembershipId: membership.id,
        entityType: 'Task',
        entityId: rejectedTask.id,
        action: AuditAction.TASK_SUBMITTED,
        metadata: {
          title: rejectedTask.title,
          demoTag: true,
        },
      },
    })

    await db.auditEvent.create({
      data: {
        orgId: org.id,
        actorMembershipId: membership.id,
        entityType: 'Task',
        entityId: rejectedTask.id,
        action: AuditAction.TASK_REJECTED,
        metadata: {
          title: rejectedTask.title,
          reason: rejectedTask.decisionReason,
          demoTag: true,
        },
      },
    })
  }

  // Ensure at least one comment exists on a task
  const tasksWithComments = await db.task.findMany({
    where: {
      orgId: org.id,
      comments: {
        some: {},
      },
    },
  })

  if (tasksWithComments.length === 0) {
    // Find any task to add a comment to
    const taskToComment = await db.task.findFirst({
      where: {
        orgId: org.id,
      },
    })

    if (taskToComment) {
      await db.taskComment.create({
        data: {
          orgId: org.id,
          taskId: taskToComment.id,
          authorMembershipId: membership.id,
          body: 'This is a demo comment to show how comments work in the system.',
        },
      })

      await db.auditEvent.create({
        data: {
          orgId: org.id,
          actorMembershipId: membership.id,
          entityType: 'Task',
          entityId: taskToComment.id,
          action: AuditAction.TASK_COMMENT_ADDED,
          metadata: {
            taskTitle: taskToComment.title,
            demoTag: true,
          },
        },
      })
    }
  }

  return { org, membership }
}
