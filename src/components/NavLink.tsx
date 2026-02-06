'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ReactNode } from 'react'

export function NavLink({ href, children }: { href: string; children: ReactNode }) {
  const pathname = usePathname()
  const isActive = pathname === href || pathname.startsWith(`${href}/`)

  // Generate test ID based on href
  const testId = href.includes('/tasks') ? 'nav-tasks-link' : 
                 href.includes('/members') ? 'nav-members-link' :
                 href.includes('/activity') ? 'nav-activity-link' :
                 href.includes('/settings') ? 'nav-settings-link' :
                 href.match(/^\/[\w-]+$/) ? 'nav-dashboard-link' : undefined

  return (
    <Link
      href={href}
      data-testid={testId}
      className={`
        block px-3 py-2 rounded-md text-sm font-medium transition-colors
        ${
          isActive
            ? 'bg-blue-50 text-blue-700 border-l-4 border-blue-700'
            : 'text-gray-700 hover:bg-gray-50 hover:text-gray-900'
        }
      `}
    >
      {children}
    </Link>
  )
}
