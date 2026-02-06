'use client'

import { useEffect, useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'

type Organization = {
  id: string
  name: string
  slug: string
}

export function OrgSwitcher({ currentOrgSlug }: { currentOrgSlug: string }) {
  const router = useRouter()
  const pathname = usePathname()
  const [orgs, setOrgs] = useState<Organization[]>([])
  const [loading, setLoading] = useState(true)
  const [currentOrg, setCurrentOrg] = useState<Organization | null>(null)

  useEffect(() => {
    async function loadOrgs() {
      try {
        const res = await fetch('/api/orgs')
        if (!res.ok) throw new Error('Failed to load organizations')
        const data = await res.json()
        setOrgs(data)
        
        const current = data.find((org: Organization) => org.slug === currentOrgSlug)
        setCurrentOrg(current || null)
      } catch (error) {
        console.error('Failed to load organizations:', error)
      } finally {
        setLoading(false)
      }
    }

    loadOrgs()
  }, [currentOrgSlug])

  const handleOrgChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newSlug = e.target.value
    if (newSlug && newSlug !== currentOrgSlug) {
      // Replace the orgSlug in the current path
      const newPath = pathname.replace(`/${currentOrgSlug}`, `/${newSlug}`)
      router.push(newPath)
    }
  }

  if (loading) {
    return (
      <div className="text-sm text-gray-500">Loading...</div>
    )
  }

  return (
    <div>
      <label htmlFor="org-select" className="block text-xs font-medium text-gray-700 mb-1">
        Organization
      </label>
      <select
        id="org-select"
        value={currentOrgSlug}
        onChange={handleOrgChange}
        className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
      >
        {orgs.map((org) => (
          <option key={org.id} value={org.slug}>
            {org.name}
          </option>
        ))}
      </select>
      {currentOrg && (
        <p className="mt-1 text-xs text-gray-500">{currentOrg.name}</p>
      )}
    </div>
  )
}
