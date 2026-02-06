'use client'

type AuditEvent = {
  id: string
  action: string
  metadata: unknown
  createdAt: string
  actor: {
    membershipId: string
    user: {
      id: string
      email: string
      name: string | null
    }
  } | null
}

type HistoryTimelineProps = {
  events: AuditEvent[]
}

const actionLabels: Record<string, string> = {
  'task.created': 'Task created',
  'task.updated': 'Task updated',
  'task.submitted': 'Task submitted',
  'task.approved': 'Task approved',
  'task.rejected': 'Task rejected',
  'task.comment_added': 'Comment added',
}

export function HistoryTimeline({ events }: HistoryTimelineProps) {
  if (events.length === 0) {
    return <p className="text-sm text-gray-500">No history available.</p>
  }

  return (
    <div className="flow-root" data-testid="history-timeline">
      <ul className="-mb-8">
        {events.map((event, eventIdx) => (
          <li key={event.id}>
            <div className="relative pb-8">
              {eventIdx !== events.length - 1 && (
                <span
                  className="absolute top-4 left-4 -ml-px h-full w-0.5 bg-gray-200"
                  aria-hidden="true"
                />
              )}
              <div className="relative flex space-x-3">
                <div>
                  <span className="h-8 w-8 rounded-full bg-blue-500 flex items-center justify-center ring-8 ring-white">
                    <svg
                      className="h-5 w-5 text-white"
                      fill="currentColor"
                      viewBox="0 0 20 20"
                    >
                      <path
                        fillRule="evenodd"
                        d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z"
                        clipRule="evenodd"
                      />
                    </svg>
                  </span>
                </div>
                <div className="min-w-0 flex-1 pt-1.5 flex justify-between space-x-4">
                  <div>
                    <p className="text-sm text-gray-900">
                      <span className="font-medium">
                        {actionLabels[event.action] || event.action}
                      </span>
                      {event.actor && (
                        <span className="text-gray-500">
                          {' '}
                          by {event.actor.user.name || event.actor.user.email}
                        </span>
                      )}
                    </p>
                    {event.metadata && typeof event.metadata === 'object' && (
                      <div className="mt-1 text-xs text-gray-500">
                        {Object.entries(event.metadata as Record<string, unknown>).map(
                          ([key, value]) => (
                            <div key={key}>
                              {key}: {String(value)}
                            </div>
                          )
                        )}
                      </div>
                    )}
                  </div>
                  <div className="text-right text-sm whitespace-nowrap text-gray-500">
                    {new Date(event.createdAt).toLocaleString()}
                  </div>
                </div>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
