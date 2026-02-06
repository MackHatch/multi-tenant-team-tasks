import { z } from 'zod'

// Server-side only - this file should not be imported in client components
if (typeof window !== 'undefined') {
  throw new Error('env.ts should only be imported in server-side code')
}

const envSchema = z.object({
  DATABASE_URL: z.string().url(),
  NEXTAUTH_URL: z.string().url(),
  NEXTAUTH_SECRET: z.string().min(1),
  GITHUB_ID: z.string().min(1),
  GITHUB_SECRET: z.string().min(1),
  GOOGLE_CLIENT_ID: z.string().min(1),
  GOOGLE_CLIENT_SECRET: z.string().min(1),
  ENABLE_DEMO_LOGIN: z.string().default('false'),
  DEMO_USER_EMAIL: z.string().email().default('demo@demo.local'),
  DEMO_USER_NAME: z.string().default('Demo User'),
  ENABLE_TEST_LOGIN: z.string().default('false'),
  TEST_LOGIN_DEFAULT_EMAIL: z.string().email().default('member@test.local'),
  RATE_LIMIT_ENABLED: z.string().default('true'),
  RATE_LIMIT_WINDOW_SECONDS: z.string().default('60'),
  RATE_LIMIT_MAX_REQUESTS: z.string().default('60'),
  INVITE_RATE_LIMIT_MAX_REQUESTS: z.string().default('5'),
  TASK_CREATE_RATE_LIMIT_MAX_REQUESTS: z.string().default('20'),
  COMMENT_RATE_LIMIT_MAX_REQUESTS: z.string().default('30'),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
})

function getEnv() {
  const parsed = envSchema.safeParse(process.env)

  if (!parsed.success) {
    console.error('❌ Invalid environment variables:', parsed.error.flatten().fieldErrors)
    throw new Error('Invalid environment variables')
  }

  return parsed.data
}

export const env = getEnv()
