import { redirect } from 'next/navigation'
import { requireOrgContext } from '@/lib/tenancy'
import { OrgSwitcher } from '@/components/OrgSwitcher'
import { NavLink } from '@/components/NavLink'
import { ShellSignOut } from '@/components/ShellSignOut'
import { SystemStatus } from '@/components/system/SystemStatus'
import { db } from '@/lib/db'
import { HttpError } from '@/lib/http'

export default async function OrgLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ orgSlug: string }>
}) {
  const { orgSlug } = await params

  let orgContext
  try {
    // Require org context (will throw if not found or user not a member)
    // This already queries the org, so we don't need a separate query
    orgContext = await requireOrgContext({ orgSlug })
  } catch (error) {
    // If org not found (404), check for slug redirects
    if (error instanceof HttpError && error.status === 404) {
      try {
        const slugRedirect = await db.orgSlugRedirect.findUnique({
          where: { fromSlug: orgSlug },
          select: { toSlug: true },
        })

        if (slugRedirect) {
          // Redirect to new slug (middleware should handle this, but this is a server-side fallback)
          redirect(`/${slugRedirect.toSlug}`)
        }
      } catch (dbError) {
        // If redirect lookup fails, re-throw original error
        throw error
      }
    }
    // Re-throw any other errors (including connection errors)
    throw error
  }

  // Extract org from context (we don't actually need it for rendering, but keep for consistency)
  const { org } = orgContext

  return (
    <div className="flex flex-col h-screen bg-gray-50">
      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar */}
        <aside className="w-64 bg-white border-r border-gray-200 flex flex-col">
          <div className="p-4 border-b border-gray-200">
            <OrgSwitcher currentOrgSlug={orgSlug} />
          </div>
          <nav className="flex-1 p-4 space-y-1">
            <NavLink href={`/${orgSlug}`}>Dashboard</NavLink>
            <NavLink href={`/${orgSlug}/tasks`}>Tasks</NavLink>
            <NavLink href={`/${orgSlug}/members`}>Members</NavLink>
            <NavLink href={`/${orgSlug}/activity`}>Activity</NavLink>
            <NavLink href={`/${orgSlug}/settings`}>Settings</NavLink>
          </nav>
          <div className="p-4 border-t border-gray-200">
            <ShellSignOut />
          </div>
        </aside>

        {/* Main content */}
        <main className="flex-1 overflow-auto flex flex-col">
          <div className="flex-1 p-6">
            {children}
          </div>
          
          {/* Footer */}
          <footer className="border-t border-gray-200 bg-white px-6 py-3">
            <div className="flex justify-end">
              <SystemStatus />
            </div>
          </footer>
        </main>
      </div>
    </div>
  )
}
