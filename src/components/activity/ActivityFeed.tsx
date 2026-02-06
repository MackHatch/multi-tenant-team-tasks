'use client'

import { useState, useEffect } from 'react'

type ActivityEvent = {
  id: string
  entityType: string
  entityId: string
  action: string
  metadata: unknown
  createdAt: string
  actor: {
    membershipId: string
    role: string
    user: {
      id: string
      email: string
      name: string | null
      image: string | null
    }
  } | null
}

type ActivityFeedProps = {
  orgSlug: string
}

function formatTimeAgo(date: Date): string {
  const seconds = Math.floor((new Date().getTime() - date.getTime()) / 1000)

  if (seconds < 60) return 'just now'
  if (seconds < 3600) return `${Math.floor(seconds / 60)} minute${Math.floor(seconds / 60) === 1 ? '' : 's'} ago`
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} hour${Math.floor(seconds / 3600) === 1 ? '' : 's'} ago`
  if (seconds < 604800) return `${Math.floor(seconds / 86400)} day${Math.floor(seconds / 86400) === 1 ? '' : 's'} ago`
  if (seconds < 2592000) return `${Math.floor(seconds / 604800)} week${Math.floor(seconds / 604800) === 1 ? '' : 's'} ago`
  if (seconds < 31536000) return `${Math.floor(seconds / 2592000)} month${Math.floor(seconds / 2592000) === 1 ? '' : 's'} ago`
  return `${Math.floor(seconds / 31536000)} year${Math.floor(seconds / 31536000) === 1 ? '' : 's'} ago`
}

function formatActivityMessage(event: ActivityEvent): string {
  const { action, metadata } = event
  const meta = metadata as Record<string, unknown> | null

  switch (action) {
    case 'org.created':
      return 'created the organization'

    case 'invite.created':
      if (meta?.email && meta?.role) {
        return `invited ${meta.email} as ${meta.role.toLowerCase()}`
      }
      return 'sent an invitation'

    case 'invite.accepted':
      if (meta?.email) {
        return `accepted invitation for ${meta.email}`
      }
      return 'accepted an invitation'

    case 'membership.role_changed':
      if (meta?.targetUserEmail && meta?.fromRole && meta?.toRole) {
        return `changed ${meta.targetUserEmail}'s role from ${meta.fromRole.toLowerCase()} to ${meta.toRole.toLowerCase()}`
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

export function ActivityFeed({ orgSlug }: ActivityFeedProps) {
  const [events, setEvents] = useState<ActivityEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function loadActivity() {
      setLoading(true)
      setError(null)

      try {
        const res = await fetch(`/api/orgs/${orgSlug}/activity`)
        if (!res.ok) {
          throw new Error('Failed to load activity')
        }

        const data = await res.json()
        setEvents(data)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'An error occurred')
      } finally {
        setLoading(false)
      }
    }

    loadActivity()
  }, [orgSlug])

  if (loading) {
    return <div className="text-center py-8 text-gray-500">Loading activity...</div>
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
        {error}
      </div>
    )
  }

  if (events.length === 0) {
    return (
      <div className="text-center py-8 text-gray-500">
        <p>No activity yet.</p>
      </div>
    )
  }

  return (
    <div className="flow-root">
      <ul className="-mb-8">
        {events.map((event, eventIdx) => {
          const actorName = event.actor?.user.name || event.actor?.user.email || 'System'
          const actorImage = event.actor?.user.image
          const timeAgo = formatTimeAgo(new Date(event.createdAt))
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
                    <div className="mt-1 text-xs text-gray-500">{timeAgo}</div>
                  </div>
                </div>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
