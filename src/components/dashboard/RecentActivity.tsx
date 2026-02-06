import { timeAgo } from '@/lib/time'

type ActivityEvent = {
  id: string
  action: string
  entityType: string
  entityId: string
  metadata: unknown
  createdAt: string
  actor: {
    membershipId: string
    user: {
      id: string
      email: string
      name: string | null
      image: string | null
    }
  } | null
}

type RecentActivityProps = {
  events: ActivityEvent[]
}

function formatActivityMessage(event: ActivityEvent): string {
  const { action, metadata } = event
  const meta = metadata as Record<string, unknown> | null

  switch (action) {
    case 'org.created':
      return 'created the organization'

    case 'invite.created':
      if (meta?.email && meta?.role) {
        return `invited ${meta.email} as ${String(meta.role).toLowerCase()}`
      }
      return 'sent an invitation'

    case 'invite.accepted':
      if (meta?.email) {
        return `accepted invitation for ${meta.email}`
      }
      return 'accepted an invitation'

    case 'membership.role_changed':
      if (meta?.targetUserEmail && meta?.fromRole && meta?.toRole) {
        return `changed ${meta.targetUserEmail}'s role from ${String(meta.fromRole).toLowerCase()} to ${String(meta.toRole).toLowerCase()}`
      }
      return 'changed a member role'

    case 'task.created':
      if (meta?.title) {
        return `created task "${meta.title}"`
      }
      return 'created a task'

    case 'task.updated':
      if (meta?.title) {
        return `updated task "${meta.title}"`
      }
      return 'updated a task'

    case 'task.submitted':
      if (meta?.title) {
        return `submitted task "${meta.title}" for approval`
      }
      return 'submitted a task for approval'

    case 'task.approved':
      if (meta?.title) {
        const reason = meta.reason ? `: ${meta.reason}` : ''
        return `approved task "${meta.title}"${reason}`
      }
      return 'approved a task'

    case 'task.rejected':
      if (meta?.title) {
        const reason = meta.reason ? `: ${meta.reason}` : ''
        return `rejected task "${meta.title}"${reason}`
      }
      return 'rejected a task'

    case 'task.comment_added':
      if (meta?.taskTitle) {
        return `commented on task "${meta.taskTitle}"`
      }
      return 'added a comment to a task'

    default:
      return `performed ${action}`
  }
}

export function RecentActivity({ events }: RecentActivityProps) {
  if (events.length === 0) {
    return (
      <div className="bg-white rounded-lg shadow border border-gray-200 p-6">
        <h2 className="text-lg font-medium text-gray-900 mb-4">Recent Activity</h2>
        <p className="text-sm text-gray-500">No recent activity.</p>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-lg shadow border border-gray-200 p-6">
      <h2 className="text-lg font-medium text-gray-900 mb-4">Recent Activity</h2>
      <div className="flow-root">
        <ul className="-mb-8">
          {events.map((event, eventIdx) => {
            const actorName = event.actor?.user.name || event.actor?.user.email || 'System'
            const actorImage = event.actor?.user.image
            const message = formatActivityMessage(event)

            return (
              <li key={event.id}>
                <div className="relative pb-8">
                  {eventIdx !== events.length - 1 && (
                    <span
                      className="absolute top-5 left-5 -ml-px h-full w-0.5 bg-gray-200"
                      aria-hidden="true"
                    />
                  )}
                  <div className="relative flex space-x-3">
                    <div>
                      {actorImage ? (
                        <img
                          className="h-10 w-10 rounded-full bg-gray-400 flex items-center justify-center ring-8 ring-white"
                          src={actorImage}
                          alt={actorName}
                        />
                      ) : (
                        <div className="h-10 w-10 rounded-full bg-gray-300 flex items-center justify-center ring-8 ring-white">
                          <span className="text-gray-600 font-medium text-sm">
                            {actorName[0].toUpperCase()}
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1 pt-1.5">
                      <div className="text-sm text-gray-900">
                        <span className="font-medium">{actorName}</span>{' '}
                        <span className="text-gray-600">{message}</span>
                      </div>
                      <div className="mt-1 text-xs text-gray-500">
                        {timeAgo(event.createdAt)}
                      </div>
                    </div>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
