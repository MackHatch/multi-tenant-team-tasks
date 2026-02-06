'use client'

export class ApiError extends Error {
  status: number
  code?: string
  details?: unknown
  retryAfterSeconds?: number

  constructor(message: string, status: number, code?: string, details?: unknown, retryAfterSeconds?: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
    this.retryAfterSeconds = retryAfterSeconds
  }
}

export interface ApiClient {
  fetch<T>(url: string, init?: RequestInit): Promise<T>
}

/**
 * Create an API client with toast integration for rate limiting
 */
export function createApiClient(
  pushToast: (toast: { title: string; description?: string; variant?: 'success' | 'error' | 'info' }) => void
): ApiClient {
  return {
    async fetch<T>(url: string, init?: RequestInit): Promise<T> {
      const headers = new Headers(init?.headers)
      
      // Set Content-Type if not already set and body exists
      if (init?.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json')
      }

      const res = await fetch(url, {
        ...init,
        headers,
      })

      // Handle successful responses
      if (res.ok) {
        return await res.json()
      }

      // Handle errors
      let errorData: { error?: { code?: string; message?: string; details?: unknown } } = {}
      
      try {
        errorData = await res.json()
      } catch {
        // If response is not JSON, use status text
        throw new ApiError(res.statusText || 'Request failed', res.status)
      }

      const error = errorData.error
      const code = error?.code
      const message = error?.message || res.statusText || 'Request failed'
      const details = error?.details

      // Handle rate limiting (429)
      if (res.status === 429) {
        const retryAfter = Number(res.headers.get('Retry-After') || '0')
        const retryAfterSeconds = retryAfter > 0 ? retryAfter : undefined

        // Show toast notification
        if (retryAfterSeconds) {
          pushToast({
            title: `Rate limited — try again in ${retryAfterSeconds}s`,
            variant: 'error',
          })
        } else {
          pushToast({
            title: 'Rate limited — please try again later',
            variant: 'error',
          })
        }

        throw new ApiError(message, res.status, code, details, retryAfterSeconds)
      }

      // Handle other errors
      throw new ApiError(message, res.status, code, details)
    },
  }
}
