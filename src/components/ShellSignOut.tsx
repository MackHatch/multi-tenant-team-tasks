'use client'

import { signOut } from 'next-auth/react'

export function ShellSignOut() {
  const handleSignOut = async () => {
    await signOut({
      callbackUrl: '/login',
    })
  }

  return (
    <button
      data-testid="signout-button"
      onClick={handleSignOut}
      className="w-full text-left px-3 py-2 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50 hover:text-gray-900 transition-colors"
    >
      Sign out
    </button>
  )
}
