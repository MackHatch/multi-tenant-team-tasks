import { requireOrgContext, isApprover } from '@/lib/tenancy'
import { db } from '@/lib/db'
import { KpiCards } from '@/components/dashboard/KpiCards'
import { PendingApprovals } from '@/components/dashboard/PendingApprovals'
import { RecentActivity } from '@/components/dashboard/RecentActivity'
import Link from 'next/link'

export default async function DashboardPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>
}) {
  const { orgSlug } = await params
  const { org, membership } = await requireOrgContext({ orgSlug })

  const isApproverRole = isApprover(membership.role)

  // Fetch KPIs in parallel
  const [
    totalTasks,
    draftCount,
    submittedCount,
    approvedCount,
    rejectedCount,
    pendingMyApprovalsCount,
  ] = await Promise.all([
    // Total tasks
    db.task.count({
      where: { orgId: org.id },
    }),
    // Draft tasks
    db.task.count({
      where: { orgId: org.id, status: 'DRAFT' },
    }),
    // Submitted tasks
    db.task.count({
      where: { orgId: org.id, status: 'SUBMITTED' },
    }),
    // Approved tasks
    db.task.count({
      where: { orgId: org.id, status: 'APPROVED' },
    }),
    // Rejected tasks
    db.task.count({
      where: { orgId: org.id, status: 'REJECTED' },
    }),
    // Pending approvals (only for approvers)
    isApproverRole
      ? db.task.count({
          where: { orgId: org.id, status: 'SUBMITTED' },
        })
      : Promise.resolve(0),
  ])

  // Fetch pending approvals (only for approvers)
  const pendingApprovals = isApproverRole
    ? await db.task.findMany({
        where: {
          orgId: org.id,
          status: 'SUBMITTED',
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
        orderBy: {
          createdAt: 'desc',
        },
        take: 10,
      })
    : []

  // Fetch recent activity (latest 20 audit events)
  const recentActivity = await db.auditEvent.findMany({
    where: {
      orgId: org.id,
    },
    include: {
      actorMembership: {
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
    take: 20,
  })

  // Format data
  const kpis = {
    totalTasks,
    draftCount,
    submittedCount,
    approvedCount,
    rejectedCount,
    pendingMyApprovalsCount,
  }

  const formattedPendingApprovals = pendingApprovals.map((task) => ({
    id: task.id,
    title: task.title,
    createdAt: task.createdAt.toISOString(),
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

  const formattedRecentActivity = recentActivity.map((event) => ({
    id: event.id,
    action: event.action,
    entityType: event.entityType,
    entityId: event.entityId,
    metadata: event.metadata,
    createdAt: event.createdAt.toISOString(),
    actor: event.actorMembership
      ? {
          membershipId: event.actorMembership.id,
          user: {
            id: event.actorMembership.user.id,
            email: event.actorMembership.user.email,
            name: event.actorMembership.user.name,
            image: event.actorMembership.user.image,
          },
        }
      : null,
  }))

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <div className="flex space-x-3">
          <Link
            href={`/${orgSlug}/tasks/new`}
            data-testid="new-task-button"
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
          >
            New Task
          </Link>
          {membership.role === 'ADMIN' && (
            <Link
              href={`/${orgSlug}/members`}
              className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
            >
              Invite Member
            </Link>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <KpiCards kpis={kpis} />

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Pending Approvals (only for approvers) */}
        {isApproverRole && (
          <PendingApprovals
            orgSlug={orgSlug}
            approvals={formattedPendingApprovals}
          />
        )}

        {/* Recent Activity */}
        <RecentActivity events={formattedRecentActivity} />
      </div>

      {/* Quick Actions */}
      <div className="bg-white rounded-lg shadow border border-gray-200 p-6">
        <h2 className="text-lg font-medium text-gray-900 mb-4">Quick Actions</h2>
        <div className="flex flex-wrap gap-3">
          <Link
            href={`/${orgSlug}/tasks/new`}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
          >
            Create New Task
          </Link>
          <Link
            href={`/${orgSlug}/tasks`}
            className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
          >
            View All Tasks
          </Link>
          {membership.role === 'ADMIN' && (
            <Link
              href={`/${orgSlug}/members`}
              className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
            >
              Invite Member
            </Link>
          )}
          <Link
            href={`/${orgSlug}/activity`}
            className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
          >
            View All Activity
          </Link>
        </div>
      </div>
    </div>
  )
}
