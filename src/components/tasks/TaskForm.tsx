'use client'

import { useState, useEffect, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { useToast } from '@/components/ui/toast/useToast'
import { createApiClient } from '@/lib/client/api'

type Member = {
  id: string
  role: string
  joinedAt: string
  user: {
    id: string
    email: string
    name: string | null
    image: string | null
  }
}

type TaskFormProps = {
  orgSlug: string
  taskId?: string
  initialData?: {
    title?: string
    description?: string
    assignedToMembershipId?: string | null
  }
  onSubmitSuccess?: (taskId: string) => void
}

export function TaskForm({ orgSlug, taskId, initialData, onSubmitSuccess }: TaskFormProps) {
  const router = useRouter()
  const { pushToast } = useToast()
  const api = useMemo(() => createApiClient(pushToast), [pushToast])
  
  const [title, setTitle] = useState(initialData?.title || '')
  const [description, setDescription] = useState(initialData?.description || '')
  const [assignedToMembershipId, setAssignedToMembershipId] = useState<string | null>(
    initialData?.assignedToMembershipId || null
  )
  const [members, setMembers] = useState<Member[]>([])
  const [loading, setLoading] = useState(false)
  const [loadingMembers, setLoadingMembers] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Load members
  useEffect(() => {
    async function loadMembers() {
      try {
        const data = await api.fetch<Member[]>(`/api/orgs/${orgSlug}/members`)
        setMembers(data)
      } catch (err) {
        console.error('Failed to load members:', err)
      } finally {
        setLoadingMembers(false)
      }
    }

    loadMembers()
  }, [orgSlug, api])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    try {
      const body: {
        title: string
        description?: string
        assignedToMembershipId?: string | null
      } = {
        title,
        description: description || undefined,
        assignedToMembershipId: assignedToMembershipId || null,
      }

      let task: { id: string }
      if (taskId) {
        // Update existing task
        task = await api.fetch<{ id: string }>(`/api/orgs/${orgSlug}/tasks/${taskId}`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        })
        pushToast({
          title: 'Task updated successfully',
          variant: 'success',
        })
      } else {
        // Create new task
        task = await api.fetch<{ id: string }>(`/api/orgs/${orgSlug}/tasks`, {
          method: 'POST',
          body: JSON.stringify(body),
        })
        pushToast({
          title: 'Task created successfully',
          variant: 'success',
        })
      }

      if (onSubmitSuccess) {
        onSubmitSuccess(task.id)
      } else {
        // Default: redirect to task detail page
        router.push(`/${orgSlug}/tasks/${task.id}`)
        router.refresh()
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'An error occurred'
      setError(message)
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
          {error}
        </div>
      )}

      {/* Title */}
      <div>
        <label htmlFor="title" className="block text-sm font-medium text-gray-700 mb-1">
          Title <span className="text-red-500">*</span>
        </label>
        <input
          id="title"
          type="text"
          data-testid="task-title-input"
          required
          minLength={1}
          maxLength={200}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
          placeholder="Enter task title"
        />
      </div>

      {/* Description */}
      <div>
        <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-1">
          Description
        </label>
        <textarea
          id="description"
          data-testid="task-description-input"
          rows={6}
          maxLength={5000}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
          placeholder="Enter task description (optional)"
        />
        <p className="mt-1 text-sm text-gray-500">
          {description.length} / 5000 characters
        </p>
      </div>

      {/* Assignee */}
      <div>
        <label htmlFor="assignee" className="block text-sm font-medium text-gray-700 mb-1">
          Assign To
        </label>
        {loadingMembers ? (
          <div className="text-sm text-gray-500">Loading members...</div>
        ) : (
          <select
            id="assignee"
            value={assignedToMembershipId || ''}
            onChange={(e) => setAssignedToMembershipId(e.target.value || null)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
          >
            <option value="">Unassigned</option>
            {members.map((member) => (
              <option key={member.id} value={member.id}>
                {member.user.name || member.user.email} ({member.role})
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Submit Button */}
      <div className="flex justify-end space-x-3">
        <button
          type="button"
          onClick={() => router.back()}
          className="px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
        >
          Cancel
        </button>
        <button
          type="submit"
          data-testid="task-save-button"
          disabled={loading || !title.trim()}
          className="px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? 'Saving...' : taskId ? 'Update Task' : 'Create Task'}
        </button>
      </div>
    </form>
  )
}
