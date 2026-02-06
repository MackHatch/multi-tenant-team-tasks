'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'

type InviteAcceptClientProps = {
  token: string
  orgSlug: string
}

export function InviteAcceptClient({ token, orgSlug }: InviteAcceptClientProps) {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function acceptInvite() {
      setLoading(true)
      setError(null)

      try {
        const res = await fetch('/api/invites/accept', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            orgSlug,
            token,
          }),
        })

        if (!res.ok) {
          const data = await res.json()
          throw new Error(data.error?.message || 'Failed to accept invitation')
        }

        const data = await res.json()
        
        // Redirect to the organization's tasks page
        router.push(`/${orgSlug}/tasks`)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'An error occurred')
        setLoading(false)
      }
    }

    acceptInvite()
  }, [token, orgSlug, router])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-md w-full space-y-8">
          <div className="bg-white shadow rounded-lg p-6 border border-gray-200 text-center">
            <h2 className="text-xl font-bold text-gray-900 mb-4">Accepting Invitation...</h2>
            <p className="text-gray-600">Please wait while we process your invitation.</p>
          </div>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-md w-full space-y-8">
          <div className="bg-white shadow rounded-lg p-6 border border-gray-200">
            <h2 className="text-xl font-bold text-gray-900 mb-4">Error Accepting Invitation</h2>
            <p className="text-gray-600 mb-4">{error}</p>
            <div className="flex space-x-3">
              <button
                onClick={() => window.location.reload()}
                className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
              >
                Try Again
              </button>
              <a
                href="/login"
                className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
              >
                Go to Login
              </a>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // This shouldn't render as we redirect on success, but just in case
  return null
}
