import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/auth'
import Link from 'next/link'
import { InviteAcceptClient } from './InviteAcceptClient'

export default async function InviteAcceptPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; orgSlug?: string }>
}) {
  const session = await getServerSession(authOptions)
  const params = await searchParams
  const { token, orgSlug } = params

  // If missing required params, show error
  if (!token || !orgSlug) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-md w-full space-y-8">
          <div className="bg-white shadow rounded-lg p-6 border border-gray-200">
            <h2 className="text-xl font-bold text-gray-900 mb-4">Invalid Invitation</h2>
            <p className="text-gray-600 mb-4">
              This invitation link is missing required parameters.
            </p>
            <Link
              href="/login"
              className="inline-block px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
            >
              Go to Login
            </Link>
          </div>
        </div>
      </div>
    )
  }

  // If not logged in, show login prompt with callback
  if (!session?.user) {
    const callbackUrl = `/invite/accept?token=${encodeURIComponent(token)}&orgSlug=${encodeURIComponent(orgSlug)}`
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-md w-full space-y-8">
          <div className="bg-white shadow rounded-lg p-6 border border-gray-200">
            <h2 className="text-xl font-bold text-gray-900 mb-4">Accept Invitation</h2>
            <p className="text-gray-600 mb-6">
              Please sign in to accept this invitation.
            </p>
            <Link
              href={`/login?callbackUrl=${encodeURIComponent(callbackUrl)}`}
              className="inline-block w-full text-center px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
            >
              Sign In
            </Link>
          </div>
        </div>
      </div>
    )
  }

  // If logged in, render client component to handle acceptance
  return <InviteAcceptClient token={token} orgSlug={orgSlug} />
}
