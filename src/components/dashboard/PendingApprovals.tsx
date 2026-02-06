import Link from 'next/link'
import { timeAgo } from '@/lib/time'

type PendingApproval = {
  id: string
  title: string
  createdAt: string
  createdBy: {
    membershipId: string
    user: {
      id: string
      email: string
      name: string | null
      image: string | null
    }
  }
  assignedTo: {
    membershipId: string
    user: {
      id: string
      email: string
      name: string | null
      image: string | null
    }
  } | null
}

type PendingApprovalsProps = {
  orgSlug: string
  approvals: PendingApproval[]
}

export function PendingApprovals({ orgSlug, approvals }: PendingApprovalsProps) {
  if (approvals.length === 0) {
    return (
      <div className="bg-white rounded-lg shadow border border-gray-200 p-6">
        <h2 className="text-lg font-medium text-gray-900 mb-4">Pending Approvals</h2>
        <p className="text-sm text-gray-500">No pending approvals.</p>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-lg shadow border border-gray-200 p-6">
      <h2 className="text-lg font-medium text-gray-900 mb-4">Pending Approvals</h2>
      <div className="space-y-3">
        {approvals.map((approval) => (
          <Link
            key={approval.id}
            href={`/${orgSlug}/tasks/${approval.id}`}
            className="block p-4 border border-gray-200 rounded-lg hover:bg-gray-50 hover:border-blue-300 transition-colors"
          >
            <div className="flex items-start justify-between">
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-medium text-gray-900 truncate">
                  {approval.title}
                </h3>
                <div className="mt-2 flex items-center space-x-4 text-xs text-gray-500">
                  <span>
                    Created by {approval.createdBy.user.name || approval.createdBy.user.email}
                  </span>
                  {approval.assignedTo && (
                    <span>
                      Assigned to {approval.assignedTo.user.name || approval.assignedTo.user.email}
                    </span>
                  )}
                  <span>{timeAgo(approval.createdAt)}</span>
                </div>
              </div>
              <div className="ml-4 flex-shrink-0">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
                  SUBMITTED
                </span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
