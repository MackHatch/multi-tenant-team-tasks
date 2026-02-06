import { NextResponse } from 'next/server'
import { rateLimitHeaders, retryAfterSeconds } from './ratelimit'

export class HttpError extends Error {
  status: number
  code: string
  details?: unknown

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message)
    this.name = 'HttpError'
    this.status = status
    this.code = code
    this.details = details
    Error.captureStackTrace?.(this, HttpError)
  }
}

/**
 * Assert a condition, throwing HttpError if false
 * @param condition - Condition to check
 * @param status - HTTP status code (default: 400)
 * @param code - Error code string
 * @param message - Error message
 * @param details - Optional error details
 * @throws {HttpError} If condition is false
 */
export function assert(
  condition: unknown,
  status: number,
  code: string,
  message: string,
  details?: unknown
): asserts condition {
  if (!condition) {
    throw new HttpError(status, code, message, details)
  }
}

/**
 * Create a successful JSON response
 * @param data - Data to return in response
 * @param init - Optional ResponseInit (status, headers, etc.)
 * @returns NextResponse with JSON body
 */
export function jsonOk<T>(data: T, init?: ResponseInit): NextResponse {
  const headers = new Headers(init?.headers)

  // Merge any additional headers
  if (init?.headers) {
    if (init.headers instanceof Headers) {
      init.headers.forEach((value, key) => {
        headers.set(key, value)
      })
    } else if (Array.isArray(init.headers)) {
      init.headers.forEach(([key, value]) => {
        headers.set(key, value)
      })
    } else {
      Object.entries(init.headers).forEach(([key, value]) => {
        headers.set(key, String(value))
      })
    }
  }

  return NextResponse.json(data, {
    status: init?.status ?? 200,
    headers,
  })
}

/**
 * Create an error JSON response from an error
 * @param error - Error to convert to JSON response
 * @returns NextResponse with error JSON body
 */
export function jsonError(error: unknown): NextResponse {
  if (error instanceof HttpError) {
    const headers = new Headers()

    // Add rate limit headers for 429 errors
    if (error.status === 429 && error.details && typeof error.details === 'object') {
      const details = error.details as Record<string, unknown>
      const limit = typeof details.limit === 'number' ? details.limit : 0
      const remaining = typeof details.remaining === 'number' ? details.remaining : 0
      const resetAt = typeof details.resetAt === 'string' ? new Date(details.resetAt).getTime() : Date.now()
      const retryAfter = typeof details.retryAfter === 'number' ? details.retryAfter : retryAfterSeconds(resetAt)

      // Add standard rate limit headers
      const rateLimitHeadersObj = rateLimitHeaders({
        limit,
        remaining,
        resetAt,
      })
      Object.entries(rateLimitHeadersObj).forEach(([key, value]) => {
        headers.set(key, value)
      })

      // Add Retry-After header
      headers.set('Retry-After', String(retryAfter))
    }

    return NextResponse.json(
      {
        error: {
          code: error.code,
          message: error.message,
          ...(error.details !== undefined && { details: error.details }),
        },
      },
      { status: error.status, headers }
    )
  }

  if (error instanceof Error) {
    return NextResponse.json(
      {
        error: {
          code: 'INTERNAL_ERROR',
          message: error.message,
        },
      },
      { status: 500 }
    )
  }

  return NextResponse.json(
    {
      error: {
        code: 'UNKNOWN_ERROR',
        message: 'An unknown error occurred',
      },
    },
    { status: 500 }
  )
}
