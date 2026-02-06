'use client'

import { useState, useEffect, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { normalizeSlug, isValidSlug } from '@/lib/slug'
import { useToast } from '@/components/ui/toast/useToast'
import { createApiClient } from '@/lib/client/api'

export function CreateOrgForm() {
  const router = useRouter()
  const { pushToast } = useToast()
  const api = useMemo(() => createApiClient(pushToast), [pushToast])
  
  const [name, setName] = useState('')
  const [slug, setSlug] = useState('')
  const [slugError, setSlugError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Auto-generate slug from name, but keep it editable
  useEffect(() => {
    if (name && !slug) {
      const normalized = normalizeSlug(name)
      setSlug(normalized)
    }
  }, [name, slug])

  // Validate slug on change
  useEffect(() => {
    if (slug) {
      if (!isValidSlug(slug)) {
        setSlugError('Slug must be 3-40 characters and contain only lowercase letters, numbers, and hyphens')
      } else {
        setSlugError(null)
      }
    } else {
      setSlugError(null)
    }
  }, [slug])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!name.trim()) {
      setError('Organization name is required')
      return
    }

    if (!slug.trim()) {
      setError('Slug is required')
      return
    }

    if (!isValidSlug(slug)) {
      setError('Please fix the slug errors before submitting')
      return
    }

    setLoading(true)

    try {
      const org = await api.fetch<{ slug: string }>('/api/orgs', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          slug: slug.trim(),
        }),
      })

      pushToast({
        title: 'Organization created successfully',
        variant: 'success',
      })
      
      // Redirect to the new org's tasks page
      router.push(`/${org.slug}/tasks`)
      router.refresh()
    } catch (err: unknown) {
      if (err instanceof Error && 'status' in err && (err as { status: number }).status === 400) {
        const apiErr = err as { code?: string; message?: string }
        if (apiErr.code === 'SLUG_TAKEN') {
          setSlugError('This slug is already taken. Please choose another.')
        } else {
          setError(apiErr.message || 'Failed to create organization')
        }
      } else {
        setError(err instanceof Error ? err.message : 'An error occurred')
      }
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

      <div>
        <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-1">
          Organization Name
        </label>
        <input
          id="name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Acme Corporation"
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
          <span className="text-sm text-gray-500 mr-2">/app/</span>
          <input
            id="slug"
            type="text"
            value={slug}
            onChange={(e) => setSlug(normalizeSlug(e.target.value))}
            placeholder="acme-corp"
            required
            maxLength={40}
            className="flex-1 px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
          />
        </div>
        {slugError && (
          <p className="mt-1 text-sm text-red-600">{slugError}</p>
        )}
        <p className="mt-1 text-xs text-gray-500">
          This will be your organization's unique URL identifier. You can edit it, but it must be unique.
        </p>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={loading || !!slugError || !name.trim() || !slug.trim()}
          className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? 'Creating...' : 'Create Organization'}
        </button>
      </div>
    </form>
  )
}
