import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

// Static allow list for paths that should not be checked for redirects
const staticAllowList = ['onboarding', 'onboarding-redirect', 'login', 'invite']

/**
 * Middleware for handling org slug redirects
 * Note: Prisma cannot be used in Edge runtime, so redirects are handled
 * in the layout component as a fallback. This middleware only handles
 * basic path filtering.
 */
export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Allow static assets and API routes (including auth routes)
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api/auth') ||
    pathname.startsWith('/favicon.ico') ||
    pathname.startsWith('/public') ||
    pathname.startsWith('/login') ||
    pathname.startsWith('/api/health') ||
    pathname.match(/\.(ico|png|jpg|jpeg|svg|gif|webp|woff|woff2|ttf|eot)$/)
  ) {
    return NextResponse.next()
  }

  // For app routes, let the layout handle redirects (server-side)
  // This middleware just passes through
  return NextResponse.next()
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
}
