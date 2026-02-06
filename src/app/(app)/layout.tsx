import { redirect } from 'next/navigation'
import { getSessionUser } from '@/lib/auth'
import { ToastProvider } from '@/components/ui/toast/ToastProvider'

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const user = await getSessionUser()

  if (!user) {
    redirect('/login')
  }

  return <ToastProvider>{children}</ToastProvider>
}
