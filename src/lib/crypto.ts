import { createHash, randomBytes } from 'crypto'

/**
 * Generate a secure random token
 * @param length - Length of token in bytes (default: 32)
 * @returns Hex-encoded random token string
 */
export function randomToken(length: number = 32): string {
  return randomBytes(length).toString('hex')
}

/**
 * Hash a token using SHA-256
 * @param token - Token to hash
 * @returns SHA-256 hash of the token (hex-encoded)
 */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}
