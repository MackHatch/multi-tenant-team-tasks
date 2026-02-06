import { PrismaClient } from '@prisma/client'
import { execSync } from 'child_process'
import { ensureDemoData } from '../src/lib/demo'

const prisma = new PrismaClient()

async function resetDatabase() {
  console.log('Resetting test database...')

  try {
    // Get DATABASE_URL from environment
    const databaseUrl = process.env.DATABASE_URL
    if (!databaseUrl) {
      throw new Error('DATABASE_URL environment variable is not set')
    }

    console.log('Running Prisma migrate reset...')
    // Use Prisma migrate reset to drop and recreate the database
    execSync('npx prisma migrate reset --force --skip-seed', {
      stdio: 'inherit',
      env: {
        ...process.env,
        DATABASE_URL: databaseUrl,
      },
    })

    console.log('Running Prisma migrate deploy...')
    // Apply migrations
    execSync('npx prisma migrate deploy', {
      stdio: 'inherit',
      env: {
        ...process.env,
        DATABASE_URL: databaseUrl,
      },
    })

    console.log('Ensuring demo data exists...')
    // Get or create demo user
    const demoEmail = process.env.DEMO_USER_EMAIL || 'demo@demo.local'
    const demoName = process.env.DEMO_USER_NAME || 'Demo User'

    const demoUser = await prisma.user.upsert({
      where: { email: demoEmail },
      update: {
        name: demoName,
      },
      create: {
        email: demoEmail,
        name: demoName,
      },
    })

    // Ensure demo data exists
    await ensureDemoData(demoUser.id)

    console.log('Database reset complete!')
  } catch (error) {
    console.error('Error resetting database:', error)
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

resetDatabase()
