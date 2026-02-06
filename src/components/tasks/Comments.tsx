'use client'

import { useState, useEffect, useMemo } from 'react'
import { useToast } from '@/components/ui/toast/useToast'
import { createApiClient } from '@/lib/client/api'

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

type TaskResponse = {
  comments: Comment[]
}

type CommentsProps = {
  orgSlug: string
  taskId: string
}

export function Comments({ orgSlug, taskId }: CommentsProps) {
  const { pushToast } = useToast()
  const api = useMemo(() => createApiClient(pushToast), [pushToast])
  
  const [comments, setComments] = useState<Comment[]>([])
  const [newComment, setNewComment] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Load comments
  useEffect(() => {
    async function loadComments() {
      try {
        const data = await api.fetch<TaskResponse>(`/api/orgs/${orgSlug}/tasks/${taskId}`)
        setComments(data.comments || [])
      } catch (err) {
        console.error('Failed to load comments:', err)
      } finally {
        setLoading(false)
      }
    }

    loadComments()
  }, [orgSlug, taskId, api])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newComment.trim()) return

    setSubmitting(true)
    setError(null)

    try {
      const comment = await api.fetch<Comment>(`/api/orgs/${orgSlug}/tasks/${taskId}/comments`, {
        method: 'POST',
        body: JSON.stringify({ body: newComment }),
      })

      pushToast({
        title: 'Comment added successfully',
        variant: 'success',
      })

      setComments([...comments, comment])
      setNewComment('')
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'An error occurred'
      setError(message)
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return <div className="text-sm text-gray-500">Loading comments...</div>
  }

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-medium text-gray-900">Comments</h3>

      {/* Add Comment Form */}
      <form onSubmit={handleSubmit} className="space-y-2">
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-2 rounded text-sm">
            {error}
          </div>
        )}
        <textarea
          value={newComment}
          onChange={(e) => setNewComment(e.target.value)}
          placeholder="Add a comment..."
          rows={3}
          className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
        />
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting || !newComment.trim()}
            className="px-4 py-2 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {submitting ? 'Posting...' : 'Post Comment'}
          </button>
        </div>
      </form>

      {/* Comments List */}
      <div className="space-y-4">
        {comments.length === 0 ? (
          <p className="text-sm text-gray-500">No comments yet.</p>
        ) : (
          comments.map((comment) => (
            <div key={comment.id} className="border-b border-gray-200 pb-4 last:border-0">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center space-x-2 mb-1">
                    <span className="text-sm font-medium text-gray-900">
                      {comment.author.user.name || comment.author.user.email}
                    </span>
                    <span className="text-xs text-gray-500">
                      {new Date(comment.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-sm text-gray-700 whitespace-pre-wrap">{comment.body}</p>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
