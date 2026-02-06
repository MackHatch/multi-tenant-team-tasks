import { describe, it, expect, beforeEach, vi } from 'vitest'
import { POST as submitTask } from '@/app/api/orgs/[orgSlug]/tasks/[taskId]/submit/route'
import { POST as decideTask } from '@/app/api/orgs/[orgSlug]/tasks/[taskId]/decide/route'
import { POST as createTask } from '@/app/api/orgs/[orgSlug]/tasks/route'
import { db } from '@/lib/db'
import * as tenancy from '@/lib/tenancy'

// Mock dependencies
vi.mock('@/lib/db', () => ({
  db: {
    task: {
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      count: vi.fn(),
      findMany: vi.fn(),
    },
    membership: {
      findFirst: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}))

vi.mock('@/lib/tenancy', async () => {
  const actual = await vi.importActual('@/lib/tenancy')
  return {
    ...actual,
    requireOrgContext: vi.fn(),
    canSubmitTask: vi.fn(),
    canDecideTask: vi.fn(),
    buildTaskVisibilityWhereWith: vi.fn(() => ({})),
  }
})

vi.mock('@/lib/auth', () => ({
  requireUserId: vi.fn(),
}))

describe('POST /api/orgs/[orgSlug]/tasks', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should create task with valid authorization', async () => {
    const mockOrg = { id: 'org-123', name: 'Test Org', slug: 'test-org' }
    const mockMembership = { id: 'membership-123', role: 'ADMIN', orgId: mockOrg.id }
    const mockTask = {
      id: 'task-123',
      title: 'Test Task',
      description: 'Test Description',
      status: 'DRAFT',
      orgId: mockOrg.id,
      createdByMembershipId: mockMembership.id,
      createdAt: new Date(),
      updatedAt: new Date(),
    }

    vi.mocked(tenancy.requireOrgContext).mockResolvedValue({
      userId: 'user-123',
      org: mockOrg,
      membership: mockMembership,
    } as any)

    vi.mocked(db.membership.findFirst).mockResolvedValue(mockMembership as any)
    vi.mocked(db.$transaction).mockImplementation(async (callback: any) => {
      const tx = {
        task: {
          create: vi.fn().mockResolvedValue(mockTask),
        },
        auditEvent: {
          create: vi.fn().mockResolvedValue({}),
        },
      }
      return callback(tx)
    })

    const request = new Request('http://localhost/api/orgs/test-org/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Test Task', description: 'Test Description' }),
    })

    const response = await createTask(request, {
      params: Promise.resolve({ orgSlug: 'test-org' }),
    })
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(data.title).toBe('Test Task')
  })
})

describe('POST /api/orgs/[orgSlug]/tasks/[taskId]/submit', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should allow creator to submit their own draft task', async () => {
    const mockOrg = { id: 'org-123', name: 'Test Org', slug: 'test-org' }
    const mockMembership = { id: 'membership-123', role: 'MEMBER', orgId: mockOrg.id }
    const mockTask = {
      id: 'task-123',
      title: 'Test Task',
      status: 'DRAFT',
      orgId: mockOrg.id,
      createdByMembershipId: mockMembership.id,
    }

    vi.mocked(tenancy.requireOrgContext).mockResolvedValue({
      userId: 'user-123',
      org: mockOrg,
      membership: mockMembership,
    } as any)

    vi.mocked(db.task.findFirst).mockResolvedValue(mockTask as any)
    vi.mocked(tenancy.canSubmitTask).mockReturnValue(true)

    vi.mocked(db.$transaction).mockImplementation(async (callback: any) => {
      const tx = {
        task: {
          update: vi.fn().mockResolvedValue({
            ...mockTask,
            status: 'SUBMITTED',
            submittedAt: new Date(),
            createdByMembership: { user: {} },
            assignedToMembership: null,
          }),
        },
        auditEvent: {
          create: vi.fn().mockResolvedValue({}),
        },
      }
      return callback(tx)
    })

    const request = new Request('http://localhost/api/orgs/test-org/tasks/task-123/submit', {
      method: 'POST',
    })

    const response = await submitTask(request, {
      params: Promise.resolve({ orgSlug: 'test-org', taskId: 'task-123' }),
    })

    expect(response.status).toBe(200)
  })

  it('should reject submission by non-creator', async () => {
    const mockOrg = { id: 'org-123', name: 'Test Org', slug: 'test-org' }
    const mockMembership = { id: 'membership-456', role: 'MEMBER', orgId: mockOrg.id }
    const mockTask = {
      id: 'task-123',
      title: 'Test Task',
      status: 'DRAFT',
      orgId: mockOrg.id,
      createdByMembershipId: 'membership-123', // Different membership
    }

    vi.mocked(tenancy.requireOrgContext).mockResolvedValue({
      userId: 'user-123',
      org: mockOrg,
      membership: mockMembership,
    } as any)

    vi.mocked(db.task.findFirst).mockResolvedValue(mockTask as any)
    vi.mocked(tenancy.canSubmitTask).mockReturnValue(false)

    const request = new Request('http://localhost/api/orgs/test-org/tasks/task-123/submit', {
      method: 'POST',
    })

    const response = await submitTask(request, {
      params: Promise.resolve({ orgSlug: 'test-org', taskId: 'task-123' }),
    })
    const data = await response.json()

    expect(response.status).toBe(403)
    expect(data.error).toBeDefined()
  })
})

describe('POST /api/orgs/[orgSlug]/tasks/[taskId]/decide', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should allow ADMIN to approve submitted task', async () => {
    const mockOrg = { id: 'org-123', name: 'Test Org', slug: 'test-org' }
    const mockMembership = { id: 'membership-123', role: 'ADMIN', orgId: mockOrg.id }
    const mockTask = {
      id: 'task-123',
      title: 'Test Task',
      status: 'SUBMITTED',
      orgId: mockOrg.id,
    }

    vi.mocked(tenancy.requireOrgContext).mockResolvedValue({
      userId: 'user-123',
      org: mockOrg,
      membership: mockMembership,
    } as any)

    vi.mocked(db.task.findFirst).mockResolvedValue(mockTask as any)
    vi.mocked(tenancy.canDecideTask).mockReturnValue(true)

    vi.mocked(db.$transaction).mockImplementation(async (callback: any) => {
      const tx = {
        task: {
          update: vi.fn().mockResolvedValue({
            ...mockTask,
            status: 'APPROVED',
            decidedAt: new Date(),
            decisionByMembershipId: mockMembership.id,
            createdByMembership: { user: {} },
            assignedToMembership: null,
          }),
        },
        auditEvent: {
          create: vi.fn().mockResolvedValue({}),
        },
      }
      return callback(tx)
    })

    const request = new Request('http://localhost/api/orgs/test-org/tasks/task-123/decide', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision: 'APPROVE' }),
    })

    const response = await decideTask(request, {
      params: Promise.resolve({ orgSlug: 'test-org', taskId: 'task-123' }),
    })

    expect(response.status).toBe(200)
  })

  it('should reject decision by MEMBER role', async () => {
    const mockOrg = { id: 'org-123', name: 'Test Org', slug: 'test-org' }
    const mockMembership = { id: 'membership-123', role: 'MEMBER', orgId: mockOrg.id }
    const mockTask = {
      id: 'task-123',
      title: 'Test Task',
      status: 'SUBMITTED',
      orgId: mockOrg.id,
    }

    vi.mocked(tenancy.requireOrgContext).mockResolvedValue({
      userId: 'user-123',
      org: mockOrg,
      membership: mockMembership,
    } as any)

    vi.mocked(db.task.findFirst).mockResolvedValue(mockTask as any)
    vi.mocked(tenancy.canDecideTask).mockReturnValue(false)

    const request = new Request('http://localhost/api/orgs/test-org/tasks/task-123/decide', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision: 'APPROVE' }),
    })

    const response = await decideTask(request, {
      params: Promise.resolve({ orgSlug: 'test-org', taskId: 'task-123' }),
    })
    const data = await response.json()

    expect(response.status).toBe(403)
    expect(data.error).toBeDefined()
  })
})
