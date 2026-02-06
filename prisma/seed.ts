import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  console.log('🌱 Seeding database...')

  // Clear existing data (optional - comment out if you want to keep existing data)
  console.log('🧹 Cleaning existing data...')
  await prisma.auditEvent.deleteMany()
  await prisma.taskComment.deleteMany()
  await prisma.task.deleteMany()
  await prisma.invite.deleteMany()
  await prisma.membership.deleteMany()
  await prisma.organization.deleteMany()
  await prisma.user.deleteMany()

  // Create users
  console.log('👤 Creating users...')
  const adminUser = await prisma.user.create({
    data: {
      email: 'admin@example.com',
      name: 'Admin User',
    },
  })

  const managerUser = await prisma.user.create({
    data: {
      email: 'manager@example.com',
      name: 'Manager User',
    },
  })

  const memberUser = await prisma.user.create({
    data: {
      email: 'member@example.com',
      name: 'Member User',
    },
  })

  // Create organization
  console.log('🏢 Creating organization...')
  const org = await prisma.organization.create({
    data: {
      name: 'Acme Corporation',
      slug: 'acme-corp',
      createdByUserId: adminUser.id,
    },
  })

  // Create memberships
  console.log('👥 Creating memberships...')
  const adminMembership = await prisma.membership.create({
    data: {
      orgId: org.id,
      userId: adminUser.id,
      role: 'ADMIN',
    },
  })

  const managerMembership = await prisma.membership.create({
    data: {
      orgId: org.id,
      userId: managerUser.id,
      role: 'MANAGER',
    },
  })

  const memberMembership = await prisma.membership.create({
    data: {
      orgId: org.id,
      userId: memberUser.id,
      role: 'MEMBER',
    },
  })

  // Create tasks in different statuses
  console.log('📋 Creating tasks...')
  
  // DRAFT task
  const draftTask = await prisma.task.create({
    data: {
      orgId: org.id,
      title: 'Draft Task - Review Documentation',
      description: 'This is a draft task that needs to be completed before submission.',
      status: 'DRAFT',
      createdByMembershipId: memberMembership.id,
      assignedToMembershipId: memberMembership.id,
    },
  })

  // SUBMITTED task
  const submittedTask = await prisma.task.create({
    data: {
      orgId: org.id,
      title: 'Submitted Task - Website Redesign',
      description: 'Redesign the company website with modern UI/UX principles.',
      status: 'SUBMITTED',
      createdByMembershipId: memberMembership.id,
      assignedToMembershipId: managerMembership.id,
      submittedAt: new Date(),
    },
  })

  // APPROVED task
  const approvedTask = await prisma.task.create({
    data: {
      orgId: org.id,
      title: 'Approved Task - Implement Feature',
      description: 'Implement the new authentication feature with OAuth support.',
      status: 'APPROVED',
      createdByMembershipId: memberMembership.id,
      assignedToMembershipId: memberMembership.id,
      submittedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000), // 2 days ago
      decidedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000), // 1 day ago
      decisionByMembershipId: adminMembership.id,
      decisionReason: 'Looks good! Approved for implementation.',
    },
  })

  // REJECTED task
  const rejectedTask = await prisma.task.create({
    data: {
      orgId: org.id,
      title: 'Rejected Task - Remove Feature',
      description: 'Remove the deprecated feature from the codebase.',
      status: 'REJECTED',
      createdByMembershipId: memberMembership.id,
      assignedToMembershipId: null,
      submittedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000), // 3 days ago
      decidedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000), // 2 days ago
      decisionByMembershipId: managerMembership.id,
      decisionReason: 'This feature is still in use by some clients. Please reconsider.',
    },
  })

  // Create audit events
  console.log('📝 Creating audit events...')

  // Org created event
  await prisma.auditEvent.create({
    data: {
      orgId: org.id,
      actorMembershipId: adminMembership.id,
      entityType: 'Organization',
      entityId: org.id,
      action: 'org.created',
      metadata: {
        name: org.name,
        slug: org.slug,
      },
    },
  })

  // Task created events
  await prisma.auditEvent.create({
    data: {
      orgId: org.id,
      actorMembershipId: memberMembership.id,
      entityType: 'Task',
      entityId: draftTask.id,
      action: 'task.created',
      metadata: {
        title: draftTask.title,
        status: draftTask.status,
      },
    },
  })

  await prisma.auditEvent.create({
    data: {
      orgId: org.id,
      actorMembershipId: memberMembership.id,
      entityType: 'Task',
      entityId: submittedTask.id,
      action: 'task.created',
      metadata: {
        title: submittedTask.title,
        status: submittedTask.status,
      },
    },
  })

  await prisma.auditEvent.create({
    data: {
      orgId: org.id,
      actorMembershipId: memberMembership.id,
      entityType: 'Task',
      entityId: submittedTask.id,
      action: 'task.submitted',
      metadata: {
        title: submittedTask.title,
      },
    },
  })

  await prisma.auditEvent.create({
    data: {
      orgId: org.id,
      actorMembershipId: adminMembership.id,
      entityType: 'Task',
      entityId: approvedTask.id,
      action: 'task.approved',
      metadata: {
        title: approvedTask.title,
        reason: approvedTask.decisionReason,
      },
    },
  })

  await prisma.auditEvent.create({
    data: {
      orgId: org.id,
      actorMembershipId: managerMembership.id,
      entityType: 'Task',
      entityId: rejectedTask.id,
      action: 'task.rejected',
      metadata: {
        title: rejectedTask.title,
        reason: rejectedTask.decisionReason,
      },
    },
  })

  // Membership role changed event
  await prisma.auditEvent.create({
    data: {
      orgId: org.id,
      actorMembershipId: adminMembership.id,
      entityType: 'Membership',
      entityId: managerMembership.id,
      action: 'membership.role_changed',
      metadata: {
        targetUserEmail: managerUser.email,
        fromRole: 'MEMBER',
        toRole: 'MANAGER',
      },
    },
  })

  // Print credentials (dev only)
  if (process.env.NODE_ENV !== 'production') {
    console.log('\n✅ Seeding completed!\n')
    console.log('📧 User Credentials:')
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
    console.log(`Admin User:`)
    console.log(`  Email: ${adminUser.email}`)
    console.log(`  Name: ${adminUser.name}`)
    console.log(`  Role: ADMIN`)
    console.log(`  Organization: ${org.name} (${org.slug})`)
    console.log('')
    console.log(`Manager User:`)
    console.log(`  Email: ${managerUser.email}`)
    console.log(`  Name: ${managerUser.name}`)
    console.log(`  Role: MANAGER`)
    console.log(`  Organization: ${org.name} (${org.slug})`)
    console.log('')
    console.log(`Member User:`)
    console.log(`  Email: ${memberUser.email}`)
    console.log(`  Name: ${memberUser.name}`)
    console.log(`  Role: MEMBER`)
    console.log(`  Organization: ${org.name} (${org.slug})`)
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
    console.log('\n📊 Created:')
    console.log(`  - ${3} users`)
    console.log(`  - ${1} organization`)
    console.log(`  - ${3} memberships`)
    console.log(`  - ${4} tasks (DRAFT, SUBMITTED, APPROVED, REJECTED)`)
    console.log(`  - ${7} audit events`)
    console.log('')
  } else {
    console.log('✅ Seeding completed!')
  }
}

main()
  .catch((e) => {
    console.error('❌ Error seeding database:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
