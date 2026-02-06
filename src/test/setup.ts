import { beforeAll, afterEach, afterAll } from 'vitest'
import { resetDatabase, cleanup } from './harness'

// Reset database before all tests and after each test
beforeAll(async () => {
  await resetDatabase()
})

afterEach(async () => {
  await resetDatabase()
})

afterAll(async () => {
  await cleanup()
})
