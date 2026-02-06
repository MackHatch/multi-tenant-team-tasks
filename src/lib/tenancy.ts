import { requireUserId } from './auth'
import { db } from './db'
import { HttpError } from './http'
import type { Role, TaskStatus, Organization, Membership, Task } from '@prisma/client'
import type { Prisma } from '@prisma/client'

/**
 * Stable slugify function for organization names
 * Converts to lowercase, replaces spaces/special chars with hyphens, removes duplicates
 * @param name - Organization name to slugify
 * @returns Slugified string
 */
export function slugifyOrgName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '') // Remove special characters
    .replace(/[\s_-]+/g, '-') // Replace spaces, underscores, hyphens with single hyphen
    .replace(/^-+|-+$/g, '') // Remove leading/trailing hyphens
}

/**
 * Generate a slug with random suffix for collision handling
 * @param baseSlug - Base slug to append suffix to
 * @returns Slug with random suffix
 */
export function slugifyWithSuffix(baseSlug: string): string {
  const suffix = Math.random().toString(36).substring(2, 8) // 6 char random suffix
  return `${baseSlug}-${suffix}`
}

/**
 * Organization context with user, organization, and membership
 */
export type OrgContext = {
  userId: string
  org: Organization
  membership: Membership
}

/**
 * Require organization context - validates user access to organization
 * @param params - Parameters containing orgSlug
 * @returns Organization context with userId, org, and membership
 * @throws {HttpError} 401 if not authenticated
 * @throws {HttpError} 403 if user is not a member
 * @throws {HttpError} 404 if organization not found
 */
export async function requireOrgContext(params: {
  orgSlug: string
}): Promise<OrgContext> {
  const userId = await requireUserId()

  // Fetch organization by slug
  const org = await db.organization.findUnique({
    where: { slug: params.orgSlug },
  })

  if (!org) {
    throw new HttpError(404, 'ORG_NOT_FOUND', 'Organization not found')
  }

  // Fetch membership
  const membership = await db.membership.findUnique({
    where: {
      orgId_userId: {
        orgId: org.id,
        userId,
      },
    },
  })

  if (!membership) {
    throw new HttpError(403, 'FORBIDDEN', 'You are not a member of this organization')
  }

  return {
    userId,
    org,
    membership,
  }
}

// Role check functions

/**
 * Check if role is ADMIN
 */
export function isAdmin(role: Role): boolean {
  return role === 'ADMIN'
}

/**
 * Check if role is MANAGER or ADMIN
 */
export function isManager(role: Role): boolean {
  return role === 'MANAGER' || role === 'ADMIN'
}

/**
 * Check if role can approve/reject tasks (MANAGER or ADMIN)
 */
export function isApprover(role: Role): boolean {
  return role === 'MANAGER' || role === 'ADMIN'
}

/**
 * Check if role can create tasks
 * All roles can create tasks
 */
export function canCreateTask(role: Role): boolean {
  return true // All roles can create tasks
}

/**
 * Check if a membership can submit a task
 * Only the creator can submit their own draft task
 */
export function canSubmitTask(membershipId: string, task: Task): boolean {
  return (
    task.status === 'DRAFT' &&
    task.createdByMembershipId === membershipId
  )
}

/**
 * Check if a role can decide (approve/reject) a task
 * Only MANAGER and ADMIN can decide on submitted tasks
 */
export function canDecideTask(role: Role, task: Task): boolean {
  return (
    isApprover(role) &&
    task.status === 'SUBMITTED'
  )
}

/**
 * Check if a role/membership can edit a draft task
 * Creator can always edit their drafts
 * MANAGER and ADMIN can edit any draft
 */
export function canEditDraftTask(
  role: Role,
  membershipId: string,
  task: Task
): boolean {
  if (task.status !== 'DRAFT') {
    return false
  }

  // Creator can always edit their drafts
  if (task.createdByMembershipId === membershipId) {
    return true
  }

  // MANAGER and ADMIN can edit any draft
  return isManager(role)
}

/**
 * Build Prisma where clause for task visibility based on role and membership
 * 
 * Visibility rules:
 * - ADMIN and MANAGER: See all tasks in the organization
 * - MEMBER: See tasks they created, tasks assigned to them, or submitted tasks (all members can see submitted tasks)
 * 
 * @param role - User's role in the organization
 * @param membershipId - User's membership ID
 * @returns Prisma where clause for task filtering
 */
export function buildTaskVisibilityWhere(
  role: Role,
  membershipId: string
): Prisma.TaskWhereInput {
  // ADMIN and MANAGER can see all tasks
  if (isManager(role)) {
    return {} // No restrictions
  }

  // MEMBER visibility: own tasks, assigned tasks, or submitted tasks
  return {
    OR: [
      // Tasks created by this member
      { createdByMembershipId: membershipId },
      // Tasks assigned to this member
      { assignedToMembershipId: membershipId },
      // Submitted tasks (all members can see submitted tasks)
      { status: 'SUBMITTED' },
      // Approved/rejected tasks (all members can see decided tasks)
      { status: { in: ['APPROVED', 'REJECTED'] } },
    ],
  }
}

/**
 * Build Prisma where clause for task visibility with additional filters
 * Allows combining visibility rules with other filters
 * 
 * @param role - User's role in the organization
 * @param membershipId - User's membership ID
 * @param additionalFilters - Additional Prisma where filters to combine
 * @returns Combined Prisma where clause
 */
export function buildTaskVisibilityWhereWith(
  role: Role,
  membershipId: string,
  additionalFilters: Prisma.TaskWhereInput
): Prisma.TaskWhereInput {
  const visibilityWhere = buildTaskVisibilityWhere(role, membershipId)
  
  return {
    AND: [visibilityWhere, additionalFilters],
  }
}
