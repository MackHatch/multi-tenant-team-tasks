import { z } from 'zod'
import { HttpError } from './http'

/**
 * Parse input using a Zod schema, throwing HttpError on validation failure
 * @param schema - Zod schema to validate against
 * @param input - Input data to validate
 * @returns Parsed and validated data
 * @throws {HttpError} 400 VALIDATION_ERROR if validation fails
 */
export function zodParse<T extends z.ZodTypeAny>(
  schema: T,
  input: unknown
): z.infer<T> {
  const result = schema.safeParse(input)

  if (!result.success) {
    throw new HttpError(
      400,
      'VALIDATION_ERROR',
      'Validation failed',
      result.error.flatten()
    )
  }

  return result.data
}
