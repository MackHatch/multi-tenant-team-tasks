'use client'

import { useState, useEffect, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { StatusBadge } from './StatusBadge'
import { Comments } from './Comments'
import { HistoryTimeline } from './HistoryTimeline'
import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui/toast/useToast'
import { createApiClient } from '@/lib/client/api'

type Task = {
  id: string
  title: string
  description: string | null
  status: 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'REJECTED'
  createdAt: string
  updatedAt: string
  submittedAt: string | null
  decidedAt: string | null
  decisionReason: string | null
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

type Comment = {
  id: string
  body: string
  createdAt: string
  author: {
    membershipId: string
    user: {
      id: string
      email: string
      name: string | null
      image: string | null
    }
  }
}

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

type TaskDetailResponse = {
  task: Task
  comments: Comment[]
  events: AuditEvent[]
}

type TaskDetailClientProps = {
  orgSlug: string
  taskId: string
  currentMembershipId: string
  currentRole: 'ADMIN' | 'MANAGER' | 'MEMBER'
}

export function TaskDetailClient({
  orgSlug,
  taskId,
  currentMembershipId,
  currentRole,
}: TaskDetailClientProps) {
  const router = useRouter()
  const { pushToast } = useToast()
  const api = useMemo(() => createApiClient(pushToast), [pushToast])
  
  const [task, setTask] = useState<Task | null>(null)
  const [comments, setComments] = useState<Comment[]>([])
  const [events, setEvents] = useState<AuditEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [rejectModalOpen, setRejectModalOpen] = useState(false)
  const [rejectReason, setRejectReason] = useState('')

  // Load task data
  useEffect(() => {
    async function loadTask() {
      setLoading(true)
      setError(null)

      try {
        const data = await api.fetch<TaskDetailResponse>(`/api/orgs/${orgSlug}/tasks/${taskId}`)
        setTask(data.task)
        setComments(data.comments)
        setEvents(data.events)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'An error occurred')
      } finally {
        setLoading(false)
      }
    }

    loadTask()
  }, [orgSlug, taskId, api])

  const reloadTask = async () => {
    try {
      const data = await api.fetch<TaskDetailResponse>(`/api/orgs/${orgSlug}/tasks/${taskId}`)
      setTask(data.task)
      setEvents(data.events)
    } catch (err) {
      console.error('Failed to reload task:', err)
    }
  }

  const handleSubmit = async () => {
    if (!task || task.status !== 'DRAFT' || task.createdBy.membershipId !== currentMembershipId) {
      return
    }

    setSubmitting(true)
    try {
      await api.fetch(`/api/orgs/${orgSlug}/tasks/${taskId}/submit`, {
        method: 'POST',
      })

      pushToast({
        title: 'Task submitted successfully',
        variant: 'success',
      })

      router.refresh()
      await reloadTask()
    } catch (err) {
      console.error('Failed to submit task:', err)
    } finally {
      setSubmitting(false)
    }
  }

  const handleApprove = async () => {
    if (!task || task.status !== 'SUBMITTED') return

    setSubmitting(true)
    try {
      await api.fetch(`/api/orgs/${orgSlug}/tasks/${taskId}/decide`, {
        method: 'POST',
        body: JSON.stringify({ decision: 'APPROVE' }),
      })

      pushToast({
        title: 'Task approved successfully',
        variant: 'success',
      })

      router.refresh()
      await reloadTask()
    } catch (err) {
      console.error('Failed to approve task:', err)
    } finally {
      setSubmitting(false)
    }
  }

  const handleReject = async () => {
    if (!task || task.status !== 'SUBMITTED') return

    setSubmitting(true)
    try {
      await api.fetch(`/api/orgs/${orgSlug}/tasks/${taskId}/decide`, {
        method: 'POST',
        body: JSON.stringify({
          decision: 'REJECT',
          reason: rejectReason || undefined,
        }),
      })

      pushToast({
        title: 'Task rejected',
        variant: 'success',
      })

      setRejectModalOpen(false)
      setRejectReason('')
      router.refresh()
      await reloadTask()
    } catch (err) {
      console.error('Failed to reject task:', err)
    } finally {
      setSubmitting(false)
    }
  }

  const canSubmit =
    task?.status === 'DRAFT' && task.createdBy.membershipId === currentMembershipId
  const canDecide =
    task?.status === 'SUBMITTED' && (currentRole === 'ADMIN' || currentRole === 'MANAGER')
  const canEdit =
    task?.status === 'DRAFT' &&
    (task.createdBy.membershipId === currentMembershipId ||
      currentRole === 'ADMIN' ||
      currentRole === 'MANAGER')

  if (loading) {
    return <div className="text-center py-8 text-gray-500">Loading task...</div>
  }

  if (error || !task) {
    return (
      <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
        {error || 'Task not found'}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-start">
        <div className="flex-1">
          <div className="flex items-center space-x-3 mb-2">
            <h1 className="text-2xl font-bold text-gray-900">{task.title}</h1>
            <StatusBadge status={task.status} />
          </div>
          {task.description && (
            <p className="text-gray-700 whitespace-pre-wrap mt-2">{task.description}</p>
          )}
        </div>
        {canEdit && (
          <Link
            href={`/${orgSlug}/tasks/${taskId}/edit`}
            className="px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
          >
            Edit
          </Link>
        )}
      </div>

      {/* Task Details */}
      <div className="bg-white shadow rounded-lg p-6 border border-gray-200">
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-sm font-medium text-gray-500">Created By</dt>
            <dd className="mt-1 text-sm text-gray-900">
              {task.createdBy.user.name || task.createdBy.user.email}
            </dd>
          </div>
          <div>
            <dt className="text-sm font-medium text-gray-500">Assigned To</dt>
            <dd className="mt-1 text-sm text-gray-900">
              {task.assignedTo ? task.assignedTo.user.name || task.assignedTo.user.email : 'Unassigned'}
            </dd>
          </div>
          <div>
            <dt className="text-sm font-medium text-gray-500">Created</dt>
            <dd className="mt-1 text-sm text-gray-900">
              {new Date(task.createdAt).toLocaleString()}
            </dd>
          </div>
          {task.submittedAt && (
            <div>
              <dt className="text-sm font-medium text-gray-500">Submitted</dt>
              <dd className="mt-1 text-sm text-gray-900">
                {new Date(task.submittedAt).toLocaleString()}
              </dd>
            </div>
          )}
          {task.decidedAt && (
            <div>
              <dt className="text-sm font-medium text-gray-500">Decided</dt>
              <dd className="mt-1 text-sm text-gray-900">
                {new Date(task.decidedAt).toLocaleString()}
              </dd>
            </div>
          )}
          {task.decisionReason && (
            <div className="sm:col-span-2">
              <dt className="text-sm font-medium text-gray-500">Decision Reason</dt>
              <dd className="mt-1 text-sm text-gray-900">{task.decisionReason}</dd>
            </div>
          )}
        </dl>
      </div>

      {/* Actions */}
      <div className="flex space-x-3">
        {canSubmit && (
          <button
            data-testid="task-submit-button"
            onClick={handleSubmit}
            disabled={submitting}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {submitting ? 'Submitting...' : 'Submit for Approval'}
          </button>
        )}
        {canDecide && (
          <>
            <button
              data-testid="task-approve-button"
              onClick={handleApprove}
              disabled={submitting}
              className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {submitting ? 'Approving...' : 'Approve'}
            </button>
            <button
              onClick={() => setRejectModalOpen(true)}
              disabled={submitting}
              className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Reject
            </button>
          </>
        )}
      </div>

      {/* Reject Modal */}
      <Modal
        isOpen={rejectModalOpen}
        onClose={() => {
          setRejectModalOpen(false)
          setRejectReason('')
        }}
        title="Reject Task"
      >
        <div className="space-y-4">
          <div>
            <label htmlFor="reject-reason" className="block text-sm font-medium text-gray-700 mb-1">
              Reason (optional)
            </label>
            <textarea
              id="reject-reason"
              rows={4}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              maxLength={1000}
              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              placeholder="Enter rejection reason..."
            />
          </div>
          <div className="flex justify-end space-x-3">
            <button
              onClick={() => {
                setRejectModalOpen(false)
                setRejectReason('')
              }}
              className="px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={handleReject}
              disabled={submitting}
              className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {submitting ? 'Rejecting...' : 'Reject Task'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Comments */}
      <div className="bg-white shadow rounded-lg p-6 border border-gray-200">
        <Comments orgSlug={orgSlug} taskId={taskId} />
      </div>

      {/* History Timeline */}
      <div className="bg-white shadow rounded-lg p-6 border border-gray-200">
        <h3 className="text-lg font-medium text-gray-900 mb-4">History</h3>
        <HistoryTimeline events={events} />
      </div>
    </div>
  )
}
