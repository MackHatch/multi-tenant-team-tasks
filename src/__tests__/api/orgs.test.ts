import { describe, it, expect, beforeEach, vi } from 'vitest'
import { GET, POST } from '@/app/api/orgs/route'
import { db } from '@/lib/db'
import { requireUserId } from '@/lib/auth'

// Mock dependencies
vi.mock('@/lib/db', () => ({
  db: {
    membership: {
      findMany: vi.fn(),
    },
    organization: {
      findUnique: vi.fn(),
      create: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}))

vi.mock('@/lib/auth', () => ({
  requireUserId: vi.fn(),
}))

vi.mock('@/lib/tenancy', () => ({
  slugifyOrgName: vi.fn((name: string) => name.toLowerCase().replace(/\s+/g, '-')),
  slugifyWithSuffix: vi.fn((slug: string) => `${slug}-${Math.random().toString(36).substring(7)}`),
}))

describe('GET /api/orgs', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should return organizations for authenticated user', async () => {
    const mockUserId = 'user-123'
    const mockOrgs = [
      { id: 'org-1', name: 'Org 1', slug: 'org-1' },
      { id: 'org-2', name: 'Org 2', slug: 'org-2' },
    ]

    vi.mocked(requireUserId).mockResolvedValue(mockUserId)
    vi.mocked(db.membership.findMany).mockResolvedValue([
      { organization: mockOrgs[0] },
      { organization: mockOrgs[1] },
    ] as any)

    const response = await GET()
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(data).toEqual(mockOrgs)
    expect(db.membership.findMany).toHaveBeenCalledWith({
      where: { userId: mockUserId },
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
  })

  it('should return 401 if not authenticated', async () => {
    vi.mocked(requireUserId).mockRejectedValue(new Error('Unauthorized'))

    const response = await GET()
    const data = await response.json()

    expect(response.status).toBe(401)
    expect(data.error).toBeDefined()
  })
})

describe('POST /api/orgs', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should create organization with authenticated user as ADMIN', async () => {
    const mockUserId = 'user-123'
    const mockOrg = {
      id: 'org-123',
      name: 'Test Org',
      slug: 'test-org',
      createdAt: new Date(),
    }
    const mockMembership = {
      id: 'membership-123',
      orgId: mockOrg.id,
      userId: mockUserId,
      role: 'ADMIN',
    }

    vi.mocked(requireUserId).mockResolvedValue(mockUserId)
    vi.mocked(db.organization.findUnique).mockResolvedValue(null)
    vi.mocked(db.$transaction).mockImplementation(async (callback: any) => {
      const tx = {
        organization: {
          create: vi.fn().mockResolvedValue(mockOrg),
        },
        membership: {
          create: vi.fn().mockResolvedValue(mockMembership),
        },
        auditEvent: {
          create: vi.fn().mockResolvedValue({}),
        },
      }
      return callback(tx)
    })

    const request = new Request('http://localhost/api/orgs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Test Org' }),
    })

    const response = await POST(request)
    const data = await response.json()

    expect(response.status).toBe(201)
    expect(data.name).toBe('Test Org')
    expect(data.slug).toBe('test-org')
  })

  it('should return 400 for invalid input', async () => {
    const mockUserId = 'user-123'
    vi.mocked(requireUserId).mockResolvedValue(mockUserId)

    const request = new Request('http://localhost/api/orgs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: '' }), // Invalid: empty name
    })

    const response = await POST(request)
    const data = await response.json()

    expect(response.status).toBe(400)
    expect(data.error).toBeDefined()
  })
})
