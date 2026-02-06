import { db } from './db'

/**
 * Typed action constants for audit events
 */
export const AuditAction = {
  ORG_CREATED: 'org.created',
  ORG_UPDATED: 'org.updated',
  INVITE_CREATED: 'invite.created',
  INVITE_ACCEPTED: 'invite.accepted',
  MEMBERSHIP_ROLE_CHANGED: 'membership.role_changed',
  TASK_CREATED: 'task.created',
  TASK_UPDATED: 'task.updated',
  TASK_SUBMITTED: 'task.submitted',
  TASK_APPROVED: 'task.approved',
  TASK_REJECTED: 'task.rejected',
  TASK_COMMENT_ADDED: 'task.comment_added',
} as const

/**
 * Union type of all audit action strings
 */
export type AuditActionType =
  | 'org.created'
  | 'invite.created'
  | 'invite.accepted'
  | 'membership.role_changed'
  | 'task.created'
  | 'task.updated'
  | 'task.submitted'
  | 'task.approved'
  | 'task.rejected'
  | 'task.comment_added'

/**
 * Input for audit log function
 */
export type AuditLogInput = {
  orgId: string
  actorMembershipId?: string | null
  entityType: string
  entityId: string
  action: string
  metadata?: unknown
}

/**
 * Create an audit log entry
 * @param input - Audit log input data
 * @returns Created audit event
 */
export async function auditLog(input: AuditLogInput) {
  return await db.auditEvent.create({
    data: {
      orgId: input.orgId,
      actorMembershipId: input.actorMembershipId ?? null,
      entityType: input.entityType,
      entityId: input.entityId,
      action: input.action,
      metadata: input.metadata ? (input.metadata as object) : null,
      // createdAt is automatically set by Prisma with @default(now())
    },
  })
}
