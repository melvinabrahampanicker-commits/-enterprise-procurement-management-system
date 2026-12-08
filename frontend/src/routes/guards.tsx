import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { FullScreenLoader } from '../components/ui'
import { defaultDashboard } from '../utils/roles'
import type { RoleName } from '../types'

/** Sign-in is only for anonymous visitors. Authenticated users go to their dashboard (or the page they wanted). */
export function PublicRoute() {
  const { status, user } = useAuth()
  const location = useLocation()
  if (status === 'loading') return <FullScreenLoader label="Checking your session..." />
  if (status === 'authenticated' && user) {
    const from = (location.state as { from?: string } | null)?.from
    return <Navigate to={from && canUse(user.roles, from) ? from : defaultDashboard(user.roles, user.dashboardPath)} replace />
  }
  return <Outlet />
}

export function ProtectedRoute() {
  const { status } = useAuth()
  const location = useLocation()
  if (status === 'loading') return <FullScreenLoader label="Verifying your session..." />
  if (status === 'anonymous') return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  return <Outlet />
}

/** Usability guard only - the Spring Boot backend independently enforces every permission. */
export function RoleGuard({ roles }: { roles: RoleName[] }) {
  const { user } = useAuth()
  if (!user) return null
  if (!roles.some((r) => user.roles.includes(r))) return <Navigate to="/unauthorized" replace />
  return <Outlet />
}

const BASES: Record<string, RoleName> = {
  '/requester': 'REQUESTER', '/approver': 'APPROVER', '/procurement': 'PROCUREMENT_OFFICER',
  '/finance': 'FINANCE_CONTROLLER', '/admin': 'ADMIN', '/supplier': 'SUPPLIER',
}

function canUse(roles: RoleName[], path: string): boolean {
  const hit = Object.keys(BASES).find((b) => path === b || path.startsWith(b + '/'))
  return !hit || roles.includes(BASES[hit])
}
