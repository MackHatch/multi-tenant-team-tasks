import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

export const runtime = 'nodejs'

/**
 * GET /api/health
 * Health check endpoint that verifies database connectivity
 */
export async function GET() {
  const startTime = Date.now()
  let dbOk = false
  let dbError: string | null = null
  let dbLatencyMs = 0

  try {
    // Perform a trivial DB query to check connectivity
    await db.$queryRaw`SELECT 1`
    dbOk = true
    dbLatencyMs = Date.now() - startTime
  } catch (error) {
    dbOk = false
    dbError = error instanceof Error ? error.message : 'Unknown database error'
    dbLatencyMs = Date.now() - startTime
  }

  const ok = dbOk
  const version = process.env.APP_VERSION || 'dev'
  const time = new Date().toISOString()

  const response = {
    ok,
    db: {
      ok: dbOk,
      ...(dbOk ? { latencyMs: dbLatencyMs } : { error: dbError }),
    },
    version,
    time,
  }

  return NextResponse.json(response, {
    status: ok ? 200 : 503,
    headers: {
      'Cache-Control': 'no-store',
    },
  })
}
