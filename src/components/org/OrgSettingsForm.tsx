'use client'

import { useState, useEffect, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { normalizeSlug, isValidSlug } from '@/lib/slug'
import { useToast } from '@/components/ui/toast/useToast'
import { createApiClient } from '@/lib/client/api'

type OrgSettingsFormProps = {
  orgSlug: string
  org: {
    id: string
    name: string
    slug: string
  }
  isAdmin: boolean
}

type SlugHistoryItem = {
  fromSlug: string
  toSlug: string
  createdAt: string
}

export function OrgSettingsForm({ orgSlug, org, isAdmin }: OrgSettingsFormProps) {
  const router = useRouter()
  const { pushToast } = useToast()
  const api = useMemo(() => createApiClient(pushToast), [pushToast])
  
  const [name, setName] = useState(org.name)
  const [slug, setSlug] = useState(org.slug)
  const [slugError, setSlugError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [slugHistory, setSlugHistory] = useState<SlugHistoryItem[]>([])
  const [loadingHistory, setLoadingHistory] = useState(false)

  // Fetch slug history on mount (only for admins)
  useEffect(() => {
    if (!isAdmin) return

    const fetchSlugHistory = async () => {
      setLoadingHistory(true)
      try {
        const data = await api.fetch<{ items: SlugHistoryItem[] }>(`/api/orgs/${orgSlug}/slug-history`)
        setSlugHistory(data.items || [])
      } catch (err) {
        // Silently fail - not critical
        console.error('Failed to fetch slug history:', err)
      } finally {
        setLoadingHistory(false)
      }
    }

    fetchSlugHistory()
  }, [orgSlug, isAdmin, api])

  // Validate slug on change
  useEffect(() => {
    if (slug && slug !== org.slug) {
      if (!isValidSlug(slug)) {
        setSlugError('Slug must be 3-40 characters and contain only lowercase letters, numbers, and hyphens')
      } else {
        setSlugError(null)
      }
    } else {
      setSlugError(null)
    }
  }, [slug, org.slug])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!isAdmin) {
      setError('Only admins can update organization settings')
      return
    }

    const updates: { name?: string; slug?: string } = {}

    if (name.trim() !== org.name) {
      updates.name = name.trim()
    }

    if (slug.trim() !== org.slug) {
      if (!isValidSlug(slug)) {
        setError('Please fix the slug errors before submitting')
        return
      }
      updates.slug = slug.trim()
    }

    if (Object.keys(updates).length === 0) {
      return // No changes
    }

    setLoading(true)

    try {
      const updatedOrg = await api.fetch<{ slug: string }>(`/api/orgs/${orgSlug}`, {
        method: 'PATCH',
        body: JSON.stringify(updates),
      })

      pushToast({
        title: 'Organization settings updated successfully',
        variant: 'success',
      })

      // If slug changed, redirect to new slug route
      if (updatedOrg.slug !== orgSlug) {
        router.push(`/${updatedOrg.slug}/settings`)
        router.refresh()
      } else {
        // Just refresh the page
        router.refresh()
      }
    } catch (err: unknown) {
      if (err instanceof Error && 'code' in err && (err as { code?: string }).code === 'SLUG_TAKEN') {
        setSlugError('This slug is already taken. Please choose another.')
      } else {
        const message = err instanceof Error ? err.message : 'An error occurred'
        setError(message)
      }
      setLoading(false)
    }
  }

  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  if (!isAdmin) {
    return (
      <div className="text-gray-600">
        <p>Only organization admins can update settings.</p>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <form onSubmit={handleSubmit} className="space-y-6">
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
            {error}
          </div>
        )}

        <div>
          <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-1">
            Organization Name
          </label>
          <input
            id="name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            maxLength={100}
            className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
          />
        </div>

        <div>
          <label htmlFor="slug" className="block text-sm font-medium text-gray-700 mb-1">
            URL Slug
          </label>
          <div className="flex items-center">
            <span className="text-sm text-gray-500 mr-2">/</span>
            <input
              id="slug"
              type="text"
              value={slug}
              onChange={(e) => setSlug(normalizeSlug(e.target.value))}
              required
              maxLength={40}
              className="flex-1 px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
            />
          </div>
          {slugError && (
            <p className="mt-1 text-sm text-red-600">{slugError}</p>
          )}
          <p className="mt-1 text-xs text-gray-500">
            Changing the slug will update your organization's URL. Make sure to notify your team members.
          </p>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={loading || !!slugError || (name === org.name && slug === org.slug)}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>

      {/* Previous Slugs Section */}
      {slugHistory.length > 0 && (
        <div className="border-t border-gray-200 pt-6">
          <h2 className="text-lg font-medium text-gray-900 mb-2">Previous Slugs</h2>
          <p className="text-sm text-gray-500 mb-4">
            Old URLs will automatically redirect to the current slug.
          </p>
          <div className="space-y-3">
            {slugHistory.map((item, index) => (
              <div
                key={index}
                className="flex items-center justify-between p-3 bg-gray-50 rounded-md border border-gray-200"
              >
                <div className="flex items-center space-x-2">
                  <span className="text-sm font-mono text-gray-700">/{item.fromSlug}</span>
                  <span className="text-gray-400">→</span>
                  <span className="text-sm font-mono text-gray-700">/{item.toSlug}</span>
                </div>
                <span className="text-xs text-gray-500">
                  {formatDate(item.createdAt)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {loadingHistory && slugHistory.length === 0 && (
        <div className="border-t border-gray-200 pt-6">
          <p className="text-sm text-gray-500">Loading slug history...</p>
        </div>
      )}
    </div>
  )
}
