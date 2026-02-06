import { NextAuthOptions } from 'next-auth'
import { PrismaAdapter } from '@auth/prisma-adapter'
import GitHubProvider from 'next-auth/providers/github'
import GoogleProvider from 'next-auth/providers/google'
import CredentialsProvider from 'next-auth/providers/credentials'
import { db } from './lib/db'
import { env } from './lib/env'
import { ensureDemoData } from './lib/demo'
import { rateLimitByEmail } from './lib/ratelimit'

const providers: NextAuthOptions['providers'] = [
  GitHubProvider({
    clientId: env.GITHUB_ID,
    clientSecret: env.GITHUB_SECRET,
  }),
  GoogleProvider({
    clientId: env.GOOGLE_CLIENT_ID,
    clientSecret: env.GOOGLE_CLIENT_SECRET,
  }),
]

// Add demo credentials provider only if enabled
if (env.ENABLE_DEMO_LOGIN === 'true') {
  providers.push(
    CredentialsProvider({
      name: 'Demo',
      credentials: {},
      async authorize() {
        // Apply rate limiting by email
        await rateLimitByEmail(
          env.DEMO_USER_EMAIL,
          'demo',
          parseInt(env.RATE_LIMIT_MAX_REQUESTS, 10),
          parseInt(env.RATE_LIMIT_WINDOW_SECONDS, 10)
        )

        // Upsert demo user
        const user = await db.user.upsert({
          where: { email: env.DEMO_USER_EMAIL },
          update: {
            name: env.DEMO_USER_NAME,
          },
          create: {
            email: env.DEMO_USER_EMAIL,
            name: env.DEMO_USER_NAME,
          },
        })

        // Ensure demo data exists (idempotent)
        await ensureDemoData(user.id)

        // Return user object for NextAuth
        return {
          id: user.id,
          email: user.email ?? undefined,
          name: user.name ?? undefined,
          image: user.image ?? undefined,
        }
      },
    })
  )
}

// Add test-user credentials provider only if enabled (for E2E tests)
if (env.ENABLE_TEST_LOGIN === 'true' && env.NODE_ENV !== 'production') {
  providers.push(
    CredentialsProvider({
      id: 'test-user',
      name: 'Test User',
      credentials: {
        email: { label: 'Email', type: 'text' },
      },
      async authorize(credentials) {
        // Use provided email or fall back to default
        const email = (credentials?.email as string) || env.TEST_LOGIN_DEFAULT_EMAIL

        if (!email) {
          return null
        }

        // Apply rate limiting by email
        await rateLimitByEmail(
          email,
          'test-user',
          parseInt(env.RATE_LIMIT_MAX_REQUESTS, 10),
          parseInt(env.RATE_LIMIT_WINDOW_SECONDS, 10)
        )

        // Upsert user by email (for test users)
        // Do NOT auto-create org; let invite acceptance create membership
        const user = await db.user.upsert({
          where: { email },
          update: {},
          create: {
            email,
            name: email.split('@')[0],
          },
        })

        // Return user object for NextAuth
        return {
          id: user.id,
          email: user.email ?? undefined,
          name: user.name ?? undefined,
          image: user.image ?? undefined,
        }
      },
    })
  )
}

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(db) as any,
  session: {
    strategy: 'database',
  },
  pages: {
    signIn: '/login',
  },
  providers,
  callbacks: {
    async session({ session, user }) {
      if (session.user && user) {
        session.user.id = user.id
        session.user.email = user.email ?? undefined
        session.user.name = user.name ?? undefined
        session.user.image = user.image ?? undefined
      }
      return session
    },
  },
  secret: env.NEXTAUTH_SECRET,
  trustHost: true,
}
