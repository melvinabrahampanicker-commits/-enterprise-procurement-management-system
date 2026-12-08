import { Link } from 'react-router-dom'
import { ShieldAlert, SearchX } from 'lucide-react'
import { useAuth } from '../../auth/AuthContext'
import { defaultDashboard } from '../../utils/roles'

export function UnauthorizedPage() {
  const { user } = useAuth()
  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4">
      <div className="card max-w-md p-8 text-center">
        <span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-red-900/[0.11] text-red-900 ring-1 ring-red-800/20"><ShieldAlert className="h-6 w-6" aria-hidden /></span>
        <h1 className="text-xl font-bold text-navy-900">Access denied</h1>
        <p className="mt-2 text-sm text-navy-500">Your account is not assigned a role that can view this page. If you believe this is a mistake, contact your administrator.</p>
        <Link className="btn-primary mt-6" to={user ? defaultDashboard(user.roles, user.dashboardPath) : '/login'}>Back to my dashboard</Link>
      </div>
    </div>
  )
}

export function NotFoundPage() {
  const { user } = useAuth()
  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4">
      <div className="card max-w-md p-8 text-center">
        <span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#3A0F34]/[0.10] text-[#3A0F34] ring-1 ring-[#3A0F34]/15"><SearchX className="h-6 w-6" aria-hidden /></span>
        <h1 className="text-xl font-bold text-navy-900">Page not found</h1>
        <p className="mt-2 text-sm text-navy-500">The page you are looking for does not exist.</p>
        <Link className="btn-primary mt-6" to={user ? defaultDashboard(user.roles, user.dashboardPath) : '/login'}>Go to dashboard</Link>
      </div>
    </div>
  )
}
