import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { authApi } from '../api/endpoints'
import { setUnauthorizedHandler } from '../api/client'
import type { CurrentUser, RoleName } from '../types'

type Status = 'loading' | 'authenticated' | 'anonymous'

interface AuthContextValue {
  user: CurrentUser | null
  status: Status
  login: (email: string, password: string) => Promise<CurrentUser>
  logout: () => Promise<void>
  hasRole: (...roles: RoleName[]) => boolean
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<CurrentUser | null>(null)
  const [status, setStatus] = useState<Status>('loading')

  // Session restoration: the HttpOnly cookie is verified by the backend on page load.
  useEffect(() => {
    let cancelled = false
    authApi
      .me()
      .then((u) => { if (!cancelled) { setUser(u); setStatus('authenticated') } })
      .catch(() => { if (!cancelled) { setUser(null); setStatus('anonymous') } })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    setUnauthorizedHandler(() => { setUser(null); setStatus('anonymous') })
    return () => setUnauthorizedHandler(null)
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const u = await authApi.login(email, password)
    setUser(u)
    setStatus('authenticated')
    return u
  }, [])

  const logout = useCallback(async () => {
    try { await authApi.logout() } finally { setUser(null); setStatus('anonymous') }
  }, [])

  const value = useMemo<AuthContextValue>(() => ({
    user, status, login, logout,
    hasRole: (...roles) => !!user && roles.some((r) => user.roles.includes(r)),
  }), [user, status, login, logout])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
