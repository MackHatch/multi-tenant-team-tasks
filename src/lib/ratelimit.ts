import { NextRequest } from 'next/server'
import { HttpError } from './http'
import { env } from './env'

export type RateLimitKey = string

export interface RateLimiter {
  consume(key: RateLimitKey, max: number, windowSeconds: number): Promise<{
    allowed: boolean
    remaining: number
    resetAt: number
  }>
}

export interface RateLimitHeaders {
  'X-RateLimit-Limit': string
  'X-RateLimit-Remaining': string
  'X-RateLimit-Reset': string
}

export interface RateLimitResult {
  allowed: boolean
  limit: number
  remaining: number
  resetAt: number
  headers: RateLimitHeaders
}

/**
 * In-memory rate limiter with fixed window algorithm
 * Redis-ready interface for future migration
 */
class MemoryRateLimiter implements RateLimiter {
  private store: Map<string, { count: number; resetAtEpochMs: number }> = new Map()

  async consume(key: RateLimitKey, max: number, windowSeconds: number): Promise<{
    allowed: boolean
    remaining: number
    resetAt: number
  }> {
    const now = Date.now()
    const windowMs = windowSeconds * 1000
    const entry = this.store.get(key)

    // If no entry or window expired, create new window
    if (!entry || now >= entry.resetAtEpochMs) {
      const resetAt = now + windowMs
      this.store.set(key, { count: 1, resetAtEpochMs: resetAt })
      return {
        allowed: true,
        remaining: max - 1,
        resetAt,
      }
    }

    // Check if limit exceeded
    if (entry.count >= max) {
      return {
        allowed: false,
        remaining: 0,
        resetAt: entry.resetAtEpochMs,
      }
    }

    // Increment count
    entry.count++
    this.store.set(key, entry)

    return {
      allowed: true,
      remaining: max - entry.count,
      resetAt: entry.resetAtEpochMs,
    }
  }

  /**
   * Clear expired entries (optional cleanup)
   */
  clearExpired() {
    const now = Date.now()
    for (const [key, entry] of this.store.entries()) {
      if (now >= entry.resetAtEpochMs) {
        this.store.delete(key)
      }
    }
  }
}

// Singleton instance
const rateLimiter = new MemoryRateLimiter()

// Cleanup expired entries periodically (only in Node.js runtime, not Edge)
// Use a lazy initialization pattern to avoid issues in serverless/edge environments
let cleanupInterval: NodeJS.Timeout | null = null

function startCleanupInterval() {
  if (typeof setInterval !== 'undefined' && !cleanupInterval) {
    cleanupInterval = setInterval(() => {
      rateLimiter.clearExpired()
    }, 5 * 60 * 1000)
  }
}

// Start cleanup only if we're in a Node.js environment
if (typeof process !== 'undefined' && process.env.NODE_ENV !== 'test') {
  startCleanupInterval()
}

/**
 * Extract client IP from NextRequest
 * Handles x-forwarded-for header (for proxies/load balancers)
 */
export function getClientIp(request: NextRequest): string {
  const forwardedFor = request.headers.get('x-forwarded-for')
  if (forwardedFor) {
    // x-forwarded-for can contain multiple IPs, take the first one
    const ips = forwardedFor.split(',').map((ip) => ip.trim())
    return ips[0] || 'unknown'
  }

  const realIp = request.headers.get('x-real-ip')
  if (realIp) {
    return realIp
  }

  // Check request.ip if available (Next.js 13+)
  if ('ip' in request && request.ip) {
    return request.ip
  }

  // Fallback for development
  return 'unknown'
}

/**
 * Generate rate limit headers from limit info
 */
export function rateLimitHeaders(input: {
  limit: number
  remaining: number
  resetAt: number
}): RateLimitHeaders {
  return {
    'X-RateLimit-Limit': String(input.limit),
    'X-RateLimit-Remaining': String(input.remaining),
    'X-RateLimit-Reset': String(Math.floor(input.resetAt / 1000)),
  }
}

/**
 * Calculate retry after seconds from reset timestamp
 */
export function retryAfterSeconds(resetAtMs: number): number {
  return Math.ceil((resetAtMs - Date.now()) / 1000)
}

export interface RateLimitParams {
  request: NextRequest
  keyParts: string[]
  max: number
  windowSeconds: number
}

/**
 * Apply rate limiting and return headers (does not throw)
 * Returns result with headers for both allowed and rate-limited cases
 */
export async function consumeOrThrow(params: RateLimitParams): Promise<RateLimitResult> {
  const { request, keyParts, max, windowSeconds } = params
  const key = keyParts.join(':')
  const result = await rateLimiter.consume(key, max, windowSeconds)

  const headers = rateLimitHeaders({
    limit: max,
    remaining: result.remaining,
    resetAt: result.resetAt,
  })

  if (!result.allowed) {
    const retryAfter = retryAfterSeconds(result.resetAt)
    throw new HttpError(
      429,
      'RATE_LIMITED',
      'Too many requests. Please try again later.',
      {
        resetAt: new Date(result.resetAt).toISOString(),
        retryAfter,
        limit: max,
        remaining: result.remaining,
      }
    )
  }

  return {
    allowed: true,
    limit: max,
    remaining: result.remaining,
    resetAt: result.resetAt,
    headers,
  }
}

/**
 * Apply rate limiting and throw HttpError if limit exceeded
 * @throws {HttpError} 429 RATE_LIMITED if limit exceeded
 * @deprecated Use consumeOrThrow() instead to get headers
 */
export async function rateLimitOrThrow(params: RateLimitParams): Promise<void> {
  // Skip rate limiting if disabled
  if (env.RATE_LIMIT_ENABLED === 'false') {
    return
  }

  await consumeOrThrow(params)
}

/**
 * Rate limit by email (for auth providers that don't have direct request access)
 */
export async function rateLimitByEmail(
  email: string,
  provider: 'demo' | 'test-user',
  max: number,
  windowSeconds: number
): Promise<void> {
  // Skip rate limiting if disabled
  if (env.RATE_LIMIT_ENABLED === 'false') {
    return
  }

  const keyParts = ['auth', provider, email]
  const key = keyParts.join(':')
  const result = await rateLimiter.consume(key, max, windowSeconds)

  if (!result.allowed) {
    const resetAtDate = new Date(result.resetAt)
    throw new HttpError(
      429,
      'RATE_LIMITED',
      'Too many login attempts. Please try again later.',
      {
        resetAt: resetAtDate.toISOString(),
        retryAfter: retryAfterSeconds(result.resetAt),
        limit: max,
        remaining: result.remaining,
      }
    )
  }
}
