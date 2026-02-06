import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/auth'
import { LoginForm } from './LoginForm'
import { env } from '@/lib/env'

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string; error?: string }>
}) {
  const session = await getServerSession(authOptions)
  const params = await searchParams

  // If already logged in, redirect
  if (session?.user) {
    const callbackUrl = params.callbackUrl || '/app/onboarding-redirect'
    redirect(callbackUrl)
  }

  const enableDemoLogin = env.ENABLE_DEMO_LOGIN === 'true'
  const enableTestLogin = env.ENABLE_TEST_LOGIN === 'true' && env.NODE_ENV !== 'production'

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <div>
          <h2 className="mt-6 text-center text-3xl font-extrabold text-gray-900">
            Sign in to your account
          </h2>
        </div>
        <LoginForm 
          callbackUrl={params.callbackUrl} 
          error={params.error} 
          enableDemoLogin={enableDemoLogin}
          enableTestLogin={enableTestLogin}
        />
      </div>
    </div>
  )
}
