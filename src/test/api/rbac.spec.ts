import { describe, it, expect, beforeEach, vi, afterAll } from 'vitest'
import { POST as decideTask } from '@/app/api/orgs/[orgSlug]/tasks/[taskId]/decide/route'
import { POST as submitTask } from '@/app/api/orgs/[orgSlug]/tasks/[taskId]/submit/route'
import { PATCH as updateMemberRole } from '@/app/api/orgs/[orgSlug]/members/[membershipId]/route'
import { GET as getOrgTasks } from '@/app/api/orgs/[orgSlug]/tasks/route'
import { resetDatabase, createTestScenario, mockSession, cleanup } from '../harness'

// Mock auth module
vi.mock('@/lib/auth', () => ({
  requireUserId: vi.fn(),
  getSessionUser: vi.fn(),
}))

describe('RBAC and Edge Cases', () => {
  beforeEach(async () => {
    await resetDatabase()
    vi.clearAllMocks()
  })

  afterAll(async () => {
    await cleanup()
  })

  describe('Case A: MEMBER cannot approve/reject', () => {
    it('should return 403 when MEMBER tries to approve a SUBMITTED task', async () => {
      // Setup: org with MEMBER + MANAGER, create SUBMITTED task
      const scenario = await createTestScenario({
        tasks: [
          {
            title: 'Test Task',
            status: 'SUBMITTED',
            createdBy: 'member',
          },
        ],
      })

      // Mock session as MEMBER
      mockSession(scenario.users.member.id, scenario.users.member.email!)

      // Act: call POST /api/orgs/[orgSlug]/tasks/[taskId]/decide as MEMBER session
      const request = new Request('http://localhost/api/orgs/test-org/tasks/task-123/decide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision: 'APPROVE' }),
      })

      const response = await decideTask(request, {
        params: Promise.resolve({ orgSlug: 'test-org', taskId: scenario.tasks[0].id }),
      })
      const data = await response.json()

      // Assert: 403 with code FORBIDDEN
      expect(response.status).toBe(403)
      expect(data.error).toBeDefined()
      expect(data.error.code).toBe('FORBIDDEN')
    })
  })

  describe('Case B: Only creator can submit draft', () => {
    it('should return 403 when non-creator tries to submit a draft task', async () => {
      // Setup: two members, draft created by member1
      const scenario = await createTestScenario({
        tasks: [
          {
            title: 'Draft Task',
            status: 'DRAFT',
            createdBy: 'member',
          },
        ],
      })

      // Mock session as manager (different from creator)
      mockSession(scenario.users.manager.id, scenario.users.manager.email!)

      // Act: submit as manager -> 403
      const request = new Request('http://localhost/api/orgs/test-org/tasks/task-123/submit', {
        method: 'POST',
      })

      const response = await submitTask(request, {
        params: Promise.resolve({ orgSlug: 'test-org', taskId: scenario.tasks[0].id }),
      })
      const data = await response.json()

      expect(response.status).toBe(403)
      expect(data.error).toBeDefined()
      expect(data.error.code).toBe('FORBIDDEN')
    })

    it('should return 200 when creator submits their own draft task', async () => {
      // Setup: draft created by member
      const scenario = await createTestScenario({
        tasks: [
          {
            title: 'Draft Task',
            status: 'DRAFT',
            createdBy: 'member',
          },
        ],
      })

      // Mock session as member (creator)
      mockSession(scenario.users.member.id, scenario.users.member.email!)

      // Act: submit as member (creator) -> 200
      const request = new Request('http://localhost/api/orgs/test-org/tasks/task-123/submit', {
        method: 'POST',
      })

      const response = await submitTask(request, {
        params: Promise.resolve({ orgSlug: 'test-org', taskId: scenario.tasks[0].id }),
      })
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.status).toBe('SUBMITTED')
    })
  })

  describe('Case C: Prevent removing last admin', () => {
    it('should return 400 with LAST_ADMIN code when trying to remove the last admin', async () => {
      // Setup: org with single ADMIN membership
      const scenario = await createTestScenario()

      // Remove manager and member memberships to leave only admin
      const { db } = await import('@/lib/db')
      await db.membership.deleteMany({
        where: {
          orgId: scenario.org.id,
          id: { not: scenario.memberships.admin.id },
        },
      })

      // Mock session as admin
      mockSession(scenario.users.admin.id, scenario.users.admin.email!)

      // Act: PATCH member role ADMIN -> MEMBER
      const request = new Request('http://localhost/api/orgs/test-org/members/membership-123', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'MEMBER' }),
      })

      const response = await updateMemberRole(request, {
        params: Promise.resolve({
          orgSlug: 'test-org',
          membershipId: scenario.memberships.admin.id,
        }),
      })
      const data = await response.json()

      // Assert: 400 with code LAST_ADMIN
      expect(response.status).toBe(400)
      expect(data.error).toBeDefined()
      expect(data.error.code).toBe('LAST_ADMIN')
    })
  })

  describe('Case D: Tenancy enforcement', () => {
    it('should return 403 when user tries to access org they do not belong to', async () => {
      // Setup: user belongs to orgA only
      const scenario = await createTestScenario()

      // Create a second org that the user does NOT belong to
      const { db } = await import('@/lib/db')
      const otherOrg = await db.organization.create({
        data: {
          name: 'Other Org',
          slug: 'other-org',
          createdByUserId: scenario.users.admin.id, // Different creator, but user is not a member
        },
      })

      // Mock session as member (who only belongs to test-org)
      mockSession(scenario.users.member.id, scenario.users.member.email!)

      // Act: access other-org route -> 403
      const request = new Request('http://localhost/api/orgs/other-org/tasks', {
        method: 'GET',
      })

      const response = await getOrgTasks(request, {
        params: Promise.resolve({ orgSlug: 'other-org' }),
      })
      const data = await response.json()

      // Assert: 403
      expect(response.status).toBe(403)
      expect(data.error).toBeDefined()
      expect(data.error.code).toBe('FORBIDDEN')
    })
  })
})
