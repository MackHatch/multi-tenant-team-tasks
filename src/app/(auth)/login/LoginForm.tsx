'use client'

import { signIn } from 'next-auth/react'
import { useState } from 'react'
import { useSearchParams } from 'next/navigation'

export function LoginForm({
  callbackUrl,
  error,
  enableDemoLogin,
  enableTestLogin,
}: {
  callbackUrl?: string
  error?: string
  enableDemoLogin: boolean
  enableTestLogin: boolean
}) {
  const searchParams = useSearchParams()
  const [loading, setLoading] = useState<string | null>(null)
  const [testEmail, setTestEmail] = useState('')

  const getCallbackUrl = () => {
    return callbackUrl || searchParams.get('callbackUrl') || '/app/onboarding-redirect'
  }

  const handleGitHubSignIn = async () => {
    setLoading('github')
    try {
      await signIn('github', {
        callbackUrl: getCallbackUrl(),
      })
    } catch (error) {
      console.error('GitHub sign in error:', error)
      setLoading(null)
    }
  }

  const handleGoogleSignIn = async () => {
    setLoading('google')
    try {
      await signIn('google', {
        callbackUrl: getCallbackUrl(),
      })
    } catch (error) {
      console.error('Google sign in error:', error)
      setLoading(null)
    }
  }

  const handleDemoSignIn = async () => {
    setLoading('demo')
    try {
      await signIn('credentials', {
        callbackUrl: getCallbackUrl(),
      })
    } catch (error) {
      console.error('Demo sign in error:', error)
      setLoading(null)
    }
  }

  const handleTestUserSignIn = async () => {
    setLoading('test-user')
    try {
      // Pass email if provided, otherwise let provider use default
      const credentials = testEmail.trim() ? { email: testEmail.trim() } : {}
      const result = await signIn('test-user', {
        ...credentials,
        callbackUrl: getCallbackUrl(),
        redirect: false,
      })
      
      if (result?.error) {
        console.error('Test user sign in error:', result.error)
        setLoading(null)
      } else if (result?.ok) {
        // Redirect manually after successful sign in
        window.location.href = getCallbackUrl()
      }
    } catch (error) {
      console.error('Test user sign in error:', error)
      setLoading(null)
    }
  }

  return (
    <div className="space-y-4">
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
          {error === 'OAuthSignin' && 'Error signing in with OAuth provider'}
          {error === 'OAuthCallback' && 'Error in OAuth callback'}
          {error === 'OAuthCreateAccount' && 'Could not create OAuth account'}
          {error === 'OAuthAccountNotLinked' && 'Account not linked'}
          {error === 'CredentialsSignin' && 'Error signing in with demo account'}
          {error === 'SessionRequired' && 'Please sign in to access this page'}
          {error === 'RATE_LIMITED' && 'Too many login attempts. Please try again later.'}
          {!['OAuthSignin', 'OAuthCallback', 'OAuthCreateAccount', 'OAuthAccountNotLinked', 'CredentialsSignin', 'SessionRequired', 'RATE_LIMITED'].includes(error) && 'An error occurred during sign in'}
        </div>
      )}

      {/* GitHub OAuth Button */}
      <button
        type="button"
        data-testid="login-github-button"
        onClick={handleGitHubSignIn}
        disabled={loading !== null}
        className="w-full flex justify-center items-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {loading === 'github' ? (
          <span>Signing in...</span>
        ) : (
          <>
            <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 20 20">
              <path
                fillRule="evenodd"
                d="M10 0C4.477 0 0 4.484 0 10.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0110 4.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.203 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.942.359.31.678.921.678 1.856 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0020 10.017C20 4.484 15.522 0 10 0z"
                clipRule="evenodd"
              />
            </svg>
            Continue with GitHub
          </>
        )}
      </button>

      {/* Google OAuth Button */}
      <button
        type="button"
        data-testid="login-google-button"
        onClick={handleGoogleSignIn}
        disabled={loading !== null}
        className="w-full flex justify-center items-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {loading === 'google' ? (
          <span>Signing in...</span>
        ) : (
          <>
            <svg className="w-5 h-5 mr-2" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            Continue with Google
          </>
        )}
      </button>

      {/* Demo Login Button (only if enabled) */}
      {enableDemoLogin && (
        <>
          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-gray-300" />
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-2 bg-gray-50 text-gray-500">Or</span>
            </div>
          </div>

          <button
            type="button"
            data-testid="login-demo-button"
            onClick={handleDemoSignIn}
            disabled={loading !== null}
            className="w-full flex justify-center items-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading === 'demo' ? (
              <span>Signing in...</span>
            ) : (
              'Continue as Demo User'
            )}
          </button>
        </>
      )}

      {/* Test User Login (only if enabled in test/dev) */}
      {enableTestLogin && (
        <>
          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-gray-300" />
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-2 bg-gray-50 text-gray-500">Test Mode</span>
            </div>
          </div>

          <div className="space-y-2">
            <input
              type="email"
              data-testid="login-testuser-email-input"
              value={testEmail}
              onChange={(e) => setTestEmail(e.target.value)}
              placeholder="Enter email (optional, uses default if empty)"
              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm text-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
            />
            <button
              type="button"
              data-testid="login-testuser-button"
              onClick={handleTestUserSignIn}
              disabled={loading !== null}
              className="w-full flex justify-center items-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading === 'test-user' ? (
                <span>Signing in...</span>
              ) : (
                'Sign in as Test User'
              )}
            </button>
          </div>
        </>
      )}
    </div>
  )
}
