/**
 * Normalize a string into a valid slug
 * @param input - Input string to normalize
 * @returns Normalized slug string
 */
export function normalizeSlug(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[\s_]+/g, '-') // Replace spaces and underscores with hyphen
    .replace(/[^a-z0-9-]/g, '') // Remove invalid chars (keep a-z, 0-9, hyphen)
    .replace(/-+/g, '-') // Collapse multiple hyphens
    .replace(/^-+|-+$/g, '') // Remove leading/trailing hyphens
    .slice(0, 40) // Enforce max length
    .replace(/^-+|-+$/g, '') // Remove leading/trailing hyphens again after slice
}

/**
 * Validate if a string is a valid slug
 * @param slug - Slug string to validate
 * @returns True if valid, false otherwise
 */
export function isValidSlug(slug: string): boolean {
  if (!slug || typeof slug !== 'string') {
    return false
  }

  // Length check: 3-40 characters
  if (slug.length < 3 || slug.length > 40) {
    return false
  }

  // Must match pattern: lowercase letters, numbers, hyphens only
  // Cannot start or end with hyphen
  const slugPattern = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/
  return slugPattern.test(slug)
}
