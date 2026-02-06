import { PrismaClient, Role, TaskStatus } from '@prisma/client'
import { vi } from 'vitest'
import * as authModule from '@/lib/auth'

const prisma = new PrismaClient()

/**
 * Reset the test database by truncating all tables in correct order
 */
export async function resetDatabase() {
  // Truncate tables in order respecting foreign key constraints
  await prisma.$executeRawUnsafe('TRUNCATE TABLE "task_comments" CASCADE')
  await prisma.$executeRawUnsafe('TRUNCATE TABLE "audit_events" CASCADE')
  await prisma.$executeRawUnsafe('TRUNCATE TABLE "tasks" CASCADE')
  await prisma.$executeRawUnsafe('TRUNCATE TABLE "invites" CASCADE')
  await prisma.$executeRawUnsafe('TRUNCATE TABLE "memberships" CASCADE')
  await prisma.$executeRawUnsafe('TRUNCATE TABLE "org_slug_redirects" CASCADE')
  await prisma.$executeRawUnsafe('TRUNCATE TABLE "organizations" CASCADE')
  await prisma.$executeRawUnsafe('TRUNCATE TABLE "sessions" CASCADE')
  await prisma.$executeRawUnsafe('TRUNCATE TABLE "accounts" CASCADE')
  await prisma.$executeRawUnsafe('TRUNCATE TABLE "users" CASCADE')
  await prisma.$executeRawUnsafe('TRUNCATE TABLE "verification_tokens" CASCADE')
}

/**
 * Create a test user
 */
export async function createUser(data: {
  email: string
  name?: string
  image?: string
}) {
  return await prisma.user.create({
    data: {
      email: data.email,
      name: data.name || data.email.split('@')[0],
      image: data.image,
    },
  })
}

/**
 * Create a test organization with memberships
 */
export async function createOrgWithMembers(data: {
  name: string
  slug: string
  createdByUserId: string
  members: Array<{
    userId: string
    role: Role
  }>
}) {
  const org = await prisma.organization.create({
    data: {
      name: data.name,
      slug: data.slug,
      createdByUserId: data.createdByUserId,
    },
  })

  const memberships = await Promise.all(
    data.members.map((member) =>
      prisma.membership.create({
        data: {
          orgId: org.id,
          userId: member.userId,
          role: member.role,
        },
      })
    )
  )

  return { org, memberships }
}

/**
 * Create a test task
 */
export async function createTask(data: {
  orgId: string
  title: string
  description?: string
  status: TaskStatus
  createdByMembershipId: string
  assignedToMembershipId?: string | null
  submittedAt?: Date | null
  decidedAt?: Date | null
  decisionByMembershipId?: string | null
  decisionReason?: string | null
}) {
  return await prisma.task.create({
    data: {
      orgId: data.orgId,
      title: data.title,
      description: data.description || null,
      status: data.status,
      createdByMembershipId: data.createdByMembershipId,
      assignedToMembershipId: data.assignedToMembershipId || null,
      submittedAt: data.submittedAt || null,
      decidedAt: data.decidedAt || null,
      decisionByMembershipId: data.decisionByMembershipId || null,
      decisionReason: data.decisionReason || null,
    },
  })
}

/**
 * Mock NextAuth session for testing
 * Call this before each test to set the authenticated user
 */
export function mockSession(userId: string, email: string, name?: string) {
  vi.mocked(authModule.requireUserId).mockResolvedValue(userId)
  vi.mocked(authModule.getSessionUser).mockResolvedValue({
    id: userId,
    email,
    name: name || email.split('@')[0],
    image: null,
  })
}

/**
 * Helper to create a complete test scenario:
 * - 3 users (admin, manager, member)
 * - 1 org with all 3 as members
 * - Optional tasks
 */
export async function createTestScenario(options?: {
  tasks?: Array<{
    title: string
    status: TaskStatus
    createdBy: 'admin' | 'manager' | 'member'
    assignedTo?: 'admin' | 'manager' | 'member' | null
  }>
}) {
  // Create users
  const adminUser = await createUser({ email: 'admin@test.local', name: 'Admin User' })
  const managerUser = await createUser({ email: 'manager@test.local', name: 'Manager User' })
  const memberUser = await createUser({ email: 'member@test.local', name: 'Member User' })

  // Create org with memberships
  const { org, memberships } = await createOrgWithMembers({
    name: 'Test Org',
    slug: 'test-org',
    createdByUserId: adminUser.id,
    members: [
      { userId: adminUser.id, role: 'ADMIN' },
      { userId: managerUser.id, role: 'MANAGER' },
      { userId: memberUser.id, role: 'MEMBER' },
    ],
  })

  const adminMembership = memberships.find((m) => m.userId === adminUser.id)!
  const managerMembership = memberships.find((m) => m.userId === managerUser.id)!
  const memberMembership = memberships.find((m) => m.userId === memberUser.id)!

  // Create tasks if specified
  const tasks = []
  if (options?.tasks) {
    for (const taskData of options.tasks) {
      const createdByMembership =
        taskData.createdBy === 'admin'
          ? adminMembership
          : taskData.createdBy === 'manager'
          ? managerMembership
          : memberMembership

      const assignedToMembership =
        taskData.assignedTo === undefined
          ? null
          : taskData.assignedTo === null
          ? null
          : taskData.assignedTo === 'admin'
          ? adminMembership
          : taskData.assignedTo === 'manager'
          ? managerMembership
          : memberMembership

      const task = await createTask({
        orgId: org.id,
        title: taskData.title,
        status: taskData.status,
        createdByMembershipId: createdByMembership.id,
        assignedToMembershipId: assignedToMembership?.id || null,
        submittedAt: taskData.status !== 'DRAFT' ? new Date() : null,
      })
      tasks.push(task)
    }
  }

  return {
    users: {
      admin: adminUser,
      manager: managerUser,
      member: memberUser,
    },
    org,
    memberships: {
      admin: adminMembership,
      manager: managerMembership,
      member: memberMembership,
    },
    tasks,
  }
}

/**
 * Clean up test database connection
 */
export async function cleanup() {
  await prisma.$disconnect()
}
