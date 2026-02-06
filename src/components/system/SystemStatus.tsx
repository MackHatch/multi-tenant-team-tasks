'use client'

import { useState, useEffect, useRef } from 'react'

interface HealthResponse {
  ok: boolean
  db: {
    ok: boolean
    latencyMs?: number
    error?: string
  }
  version: string
  time: string
}

export function SystemStatus() {
  const [health, setHealth] = useState<HealthResponse | null>(null)
  const [checkedAt, setCheckedAt] = useState<Date | null>(null)
  const intervalRef = useRef<NodeJS.Timeout | null>(null)

  const checkHealth = async () => {
    try {
      const res = await fetch('/api/health', {
        cache: 'no-store',
      })
      const data: HealthResponse = await res.json()
      setHealth(data)
      setCheckedAt(new Date())
    } catch (error) {
      // If fetch fails, mark as degraded
      setHealth({
        ok: false,
        db: { ok: false, error: 'Health check failed' },
        version: 'unknown',
        time: new Date().toISOString(),
      })
      setCheckedAt(new Date())
    }
  }

  useEffect(() => {
    // Initial check
    checkHealth()

    // Poll every 60 seconds
    intervalRef.current = setInterval(() => {
      checkHealth()
    }, 60000)

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
      }
    }
  }, [])

  const getTimeAgo = () => {
    if (!checkedAt) return 'Never'
    const seconds = Math.floor((Date.now() - checkedAt.getTime()) / 1000)
    if (seconds < 60) return `${seconds}s ago`
    const minutes = Math.floor(seconds / 60)
    if (minutes < 60) return `${minutes}m ago`
    const hours = Math.floor(minutes / 60)
    return `${hours}h ago`
  }

  const isHealthy = health?.ok === true

  return (
    <div className="flex items-center space-x-2">
      <div
        data-testid="system-status"
        className={`inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
          isHealthy
            ? 'bg-gray-100 text-gray-700'
            : 'bg-gray-200 text-gray-800'
        }`}
        title={`Last checked: ${getTimeAgo()}`}
      >
        <span
          className={`h-1.5 w-1.5 rounded-full ${
            isHealthy ? 'bg-green-500' : 'bg-yellow-500'
          }`}
          aria-hidden="true"
        />
        <span>
          {isHealthy ? 'All systems operational' : 'Degraded (health check failed)'}
        </span>
      </div>
    </div>
  )
}
