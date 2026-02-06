import { getServerSession } from 'next-auth'
import { authOptions } from '@/auth'
import { db } from './db'
import { HttpError } from './http'

export type SessionUser = {
  id: string
  email: string
  name: string | null
  image: string | null
}

/**
 * Get the current session user, or null if not authenticated
 */
export async function getSessionUser(): Promise<SessionUser | null> {
  const session = await getServerSession(authOptions)
  
  if (!session?.user?.id || !session?.user?.email) {
    return null
  }

  // Fetch full user data from database
  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      email: true,
      name: true,
      image: true,
    },
  })

  if (!user) {
    return null
  }

  return {
    id: user.id,
    email: user.email ?? '',
    name: user.name,
    image: user.image,
  }
}

/**
 * Require a user ID, throwing an error if not authenticated
 * @throws {HttpError} HTTP 401 Unauthorized error if not authenticated
 */
export async function requireUserId(): Promise<string> {
  const session = await getServerSession(authOptions)
  
  if (!session?.user?.id) {
    throw new HttpError(401, 'UNAUTHORIZED', 'Login required')
  }

  return session.user.id
}
