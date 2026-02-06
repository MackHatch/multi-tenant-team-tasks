'use client'

import { useState, useEffect, useMemo } from 'react'
import { useToast } from '@/components/ui/toast/useToast'
import { createApiClient } from '@/lib/client/api'

type Member = {
  id: string
  role: 'ADMIN' | 'MANAGER' | 'MEMBER'
  joinedAt: string
  user: {
    id: string
    email: string
    name: string | null
    image: string | null
  }
}

type MembersClientProps = {
  orgSlug: string
  currentRole: 'ADMIN' | 'MANAGER' | 'MEMBER'
}

export function MembersClient({ orgSlug, currentRole }: MembersClientProps) {
  const { pushToast } = useToast()
  const api = useMemo(() => createApiClient(pushToast), [pushToast])
  
  const [members, setMembers] = useState<Member[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  
  // Invite form state
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState<'ADMIN' | 'MANAGER' | 'MEMBER'>('MEMBER')
  const [inviteSubmitting, setInviteSubmitting] = useState(false)
  
  // Role update state
  const [updatingRole, setUpdatingRole] = useState<string | null>(null)

  const isAdmin = currentRole === 'ADMIN'

  // Load members
  useEffect(() => {
    async function loadMembers() {
      setLoading(true)
      setError(null)

      try {
        const data = await api.fetch<Member[]>(`/api/orgs/${orgSlug}/members`)
        setMembers(data)
      } catch (err) {
        const message = err instanceof Error ? err.message : 'An error occurred'
        setError(message)
        pushToast({
          title: 'Failed to load members',
          variant: 'error',
        })
      } finally {
        setLoading(false)
      }
    }

    loadMembers()
  }, [orgSlug, api, pushToast])

  const handleRoleChange = async (membershipId: string, newRole: 'ADMIN' | 'MANAGER' | 'MEMBER') => {
    if (!isAdmin) return

    setUpdatingRole(membershipId)

    try {
      const updatedMember = await api.fetch<Member>(`/api/orgs/${orgSlug}/members/${membershipId}`, {
        method: 'PATCH',
        body: JSON.stringify({ role: newRole }),
      })
      
      // Update local state
      setMembers(members.map((m) => (m.id === membershipId ? updatedMember : m)))
      pushToast({
        title: 'Role updated successfully',
        variant: 'success',
      })
    } catch (err: unknown) {
      if (err instanceof Error && 'code' in err && (err as { code?: string }).code === 'LAST_ADMIN') {
        pushToast({
          title: 'Cannot remove the last admin from the organization. Please assign another admin first.',
          variant: 'error',
        })
      } else {
        const message = err instanceof Error ? err.message : 'Failed to update role'
        pushToast({
          title: message,
          variant: 'error',
        })
      }
    } finally {
      setUpdatingRole(null)
    }
  }

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!inviteEmail.trim() || !isAdmin) return

    setInviteSubmitting(true)

    try {
      const data = await api.fetch<{ inviteLink?: string }>(`/api/orgs/${orgSlug}/invites`, {
        method: 'POST',
        body: JSON.stringify({
          email: inviteEmail.trim(),
          role: inviteRole,
        }),
      })
      
      // Show success message with invite link in dev/test
      if (data.inviteLink) {
        pushToast({
          title: `Invite sent! Link: ${data.inviteLink}`,
          variant: 'success',
        })
      } else {
        pushToast({
          title: `Invite sent to ${inviteEmail}`,
          variant: 'success',
        })
      }
      
      setInviteEmail('')
      setInviteRole('MEMBER')
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to send invitation'
      pushToast({
        title: message,
        variant: 'error',
      })
    } finally {
      setInviteSubmitting(false)
    }
  }

  if (loading) {
    return <div className="text-center py-8 text-gray-500">Loading members...</div>
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
        {error}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-gray-900">Members</h1>
      </div>

      {/* Invite Form (Admin only) */}
      {isAdmin && (
        <div className="bg-white shadow rounded-lg p-6 border border-gray-200">
          <h2 className="text-lg font-medium text-gray-900 mb-4">Invite New Member</h2>
          <form onSubmit={handleInviteSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label htmlFor="invite-email" className="block text-sm font-medium text-gray-700 mb-1">
                  Email
                </label>
                <input
                  id="invite-email"
                  data-testid="invite-email-input"
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="user@example.com"
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              <div>
                <label htmlFor="invite-role" className="block text-sm font-medium text-gray-700 mb-1">
                  Role
                </label>
                <select
                  id="invite-role"
                  data-testid="invite-role-select"
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as 'ADMIN' | 'MANAGER' | 'MEMBER')}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="MEMBER">Member</option>
                  <option value="MANAGER">Manager</option>
                  <option value="ADMIN">Admin</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                data-testid="invite-send-button"
                disabled={inviteSubmitting || !inviteEmail.trim()}
                className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {inviteSubmitting ? 'Sending...' : 'Send Invitation'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Members List */}
      <div className="bg-white shadow rounded-lg border border-gray-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-medium text-gray-900">
            {members.length} {members.length === 1 ? 'Member' : 'Members'}
          </h2>
        </div>
        <div className="divide-y divide-gray-200">
          {members.length === 0 ? (
            <div className="px-6 py-8 text-center text-gray-500">
              No members found.
            </div>
          ) : (
            members.map((member) => (
              <div key={member.id} className="px-6 py-4 hover:bg-gray-50">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="flex items-center space-x-3">
                      <div className="flex-shrink-0">
                        {member.user.image ? (
                          <img
                            className="h-10 w-10 rounded-full"
                            src={member.user.image}
                            alt={member.user.name || member.user.email}
                          />
                        ) : (
                          <div className="h-10 w-10 rounded-full bg-gray-300 flex items-center justify-center">
                            <span className="text-gray-600 font-medium text-sm">
                              {(member.user.name || member.user.email)[0].toUpperCase()}
                            </span>
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 truncate">
                          {member.user.name || member.user.email}
                        </p>
                        <p className="text-sm text-gray-500 truncate">{member.user.email}</p>
                        <p className="text-xs text-gray-400 mt-1">
                          Joined {new Date(member.joinedAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center space-x-4">
                    {isAdmin ? (
                      <select
                        value={member.role}
                        onChange={(e) =>
                          handleRoleChange(member.id, e.target.value as 'ADMIN' | 'MANAGER' | 'MEMBER')
                        }
                        disabled={updatingRole === member.id}
                        className="px-3 py-2 border border-gray-300 rounded-md shadow-sm text-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <option value="MEMBER">Member</option>
                        <option value="MANAGER">Manager</option>
                        <option value="ADMIN">Admin</option>
                      </select>
                    ) : (
                      <span className="px-3 py-1 text-xs font-medium rounded-full bg-blue-100 text-blue-800">
                        {member.role}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
