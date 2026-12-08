import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Bell, ChevronDown, ChevronRight, LogOut, Menu, UserCircle2, ArrowLeftRight } from 'lucide-react'
import { HugeiconsIcon } from '@hugeicons/react'
import { ShoppingBag01Icon, Cancel01Icon } from '@hugeicons/core-free-icons'
import clsx from 'clsx'
import { useAuth } from '../auth/AuthContext'
import { BRANCHED_NAV, ROLE_BASE, ROLE_DASHBOARD, ROLE_LABEL, roleForPath } from '../utils/roles'
import BranchedMenu from '../components/BranchedMenu'
import { humanize, initials } from '../utils/format'

function useClickAway(ref: React.RefObject<HTMLElement>, onAway: () => void, active: boolean) {
  useEffect(() => {
    if (!active) return
    const onDown = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) onAway() }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onAway() }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey) }
  }, [ref, onAway, active])
}

function Breadcrumbs({ pathname }: { pathname: string }) {
  const parts = pathname.split('/').filter(Boolean)
  const crumbs = parts.map((p, i) => ({
    label: /^\d+$/.test(p) ? `#${p}` : humanize(p.replace(/-/g, '_')),
    to: '/' + parts.slice(0, i + 1).join('/'),
  }))
  return (
    <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center text-sm text-navy-500 sm:flex">
      <Link to="/" className="hover:text-navy-800">Home</Link>
      {crumbs.map((c, i) => (
        <span key={c.to} className="flex min-w-0 items-center">
          <ChevronRight className="mx-1 h-3.5 w-3.5 shrink-0 text-navy-300" aria-hidden />
          {i === crumbs.length - 1
            ? <span aria-current="page" className="truncate font-medium text-navy-800">{c.label}</span>
            : <Link to={c.to} className="truncate hover:text-navy-800">{c.label}</Link>}
        </span>
      ))}
    </nav>
  )
}

export default function AppLayout() {
  const { user, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [menu, setMenu] = useState<'profile' | 'notifications' | 'roles' | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  useClickAway(menuRef, () => setMenu(null), menu !== null)

  useEffect(() => { setMobileOpen(false); setMenu(null) }, [location.pathname])

  if (!user) return null
  const pathRole = roleForPath(location.pathname)
  const activeRole = pathRole && user.roles.includes(pathRole) ? pathRole : user.activeRole
  const branchedNav = BRANCHED_NAV[activeRole]
  const activeKid = branchedNav
    ?.flatMap((s) => s.children ?? [])
    .find((kid) => location.pathname === kid.value || (kid.value !== ROLE_DASHBOARD[activeRole] && location.pathname.startsWith(kid.value + '/')))
  const currentActive = activeKid?.value ?? location.pathname

  const sidebar = (
    <div className="flex h-full flex-col bg-[#3A0F34] text-[#DDE3E8]">
      <div className="flex h-16 items-center gap-2.5 px-5 border-b border-[#2A0B26]">
        <span className="rounded-lg bg-[#52154B] p-1.5 text-[#DDE3E8] ring-1 ring-[#DDE3E8]/20"><HugeiconsIcon icon={ShoppingBag01Icon} size={20} className="h-5 w-5" aria-hidden /></span>
        <div className="leading-tight">
          <p className="text-base font-bold text-[#DDE3E8]">ProcureHub</p>
          <p className="text-[11px] uppercase tracking-wider text-[#DDE3E8]/70">{ROLE_LABEL[activeRole]}</p>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto px-4 py-4">
        <BranchedMenu
          items={branchedNav}
          defaultOpen={[0, 1]}
          defaultActive={currentActive}
          onSelect={(value) => {
            navigate(value)
            setMobileOpen(false)
          }}
          color="#DDE3E8"
          accentColor="#DDE3E8"
          lineColor="#6B1D62"
          width={224}
          rowHeight={38}
          indent={36}
          trunk={12}
          radius={8}
          fontSize={13}
        />
      </div>
      <div className="border-t border-[#2A0B26] p-4 text-xs text-[#DDE3E8]/70">Signed in as<br /><span className="text-[#DDE3E8] font-medium">{user.email}</span></div>
    </div>
  )

  return (
    <div className="flex min-h-screen bg-[#DDE3E8]">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">{sidebar}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <div className="absolute inset-0 bg-[#190517]/60" onClick={() => setMobileOpen(false)} aria-hidden />
          <div className="relative h-full w-64 animate-fade-in">
            {sidebar}
            <button className="absolute right-2 top-4 rounded p-1 text-[#DDE3E8] hover:bg-[#2A0B26]" onClick={() => setMobileOpen(false)} aria-label="Close navigation"><HugeiconsIcon icon={Cancel01Icon} size={20} className="h-5 w-5" /></button>
          </div>
        </div>
      )}

      <div className="flex min-h-screen flex-1 flex-col bg-[#DDE3E8] lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-[#CAD4DC] bg-[#DDE3E8]/95 px-4 backdrop-blur sm:px-6">
          <button className="btn-ghost px-2 py-2 lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open navigation"><Menu className="h-5 w-5" /></button>
          <Breadcrumbs pathname={location.pathname} />
          <div className="flex-1" />

          <div ref={menuRef} className="flex items-center gap-1.5">
            {user.roles.length > 1 && (
              <div className="relative">
                <button className="btn-secondary px-3 py-1.5" aria-haspopup="menu" aria-expanded={menu === 'roles'}
                  onClick={() => setMenu(menu === 'roles' ? null : 'roles')}>
                  <ArrowLeftRight className="h-4 w-4" aria-hidden /><span className="hidden md:inline">{ROLE_LABEL[activeRole]}</span>
                </button>
                {menu === 'roles' && (
                  <div role="menu" className="absolute right-0 mt-2 w-60 rounded-xl border border-[#CAD4DC] bg-[#DDE3E8] p-1.5 shadow-pop">
                    <p className="px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-navy-400">Switch workspace</p>
                    {user.roles.map((r) => (
                      <button key={r} role="menuitem" onClick={() => navigate(ROLE_DASHBOARD[r])}
                        className={clsx('flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm hover:bg-[#CAD4DC]', r === activeRole && 'font-semibold text-[#3A0F34]')}>
                        {ROLE_LABEL[r]}{location.pathname.startsWith(ROLE_BASE[r]) && <span className="text-xs text-navy-400">current</span>}
                      </button>
                    ))}
                    <p className="px-3 py-1.5 text-xs text-navy-400">Only roles assigned to your account are listed.</p>
                  </div>
                )}
              </div>
            )}

            <div className="relative">
              <button className="btn-ghost relative px-2 py-2" aria-label="Notifications" aria-haspopup="dialog" aria-expanded={menu === 'notifications'}
                onClick={() => setMenu(menu === 'notifications' ? null : 'notifications')}>
                <Bell className="h-5 w-5" />
              </button>
              {menu === 'notifications' && (
                <div role="dialog" aria-label="Notifications" className="absolute right-0 mt-2 w-72 rounded-xl border border-[#CAD4DC] bg-[#DDE3E8] p-4 shadow-pop">
                  <p className="text-sm font-semibold text-navy-900">Notifications</p>
                  <p className="mt-1 text-sm text-navy-500">No notifications. In-app notifications are planned for a later release; use your dashboard for current work.</p>
                </div>
              )}
            </div>

            <div className="relative">
              <button className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-[#CAD4DC]" aria-haspopup="menu" aria-expanded={menu === 'profile'}
                onClick={() => setMenu(menu === 'profile' ? null : 'profile')}>
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#3A0F34] text-xs font-bold text-[#DDE3E8]" aria-hidden>{initials(user.fullName)}</span>
                <span className="hidden text-left leading-tight md:block">
                  <span className="block text-sm font-semibold text-navy-900">{user.fullName}</span>
                  <span className="block text-xs text-navy-500">{ROLE_LABEL[activeRole]}</span>
                </span>
                <ChevronDown className="hidden h-4 w-4 text-navy-400 md:block" aria-hidden />
              </button>
              {menu === 'profile' && (
                <div role="menu" className="absolute right-0 mt-2 w-64 rounded-xl border border-[#CAD4DC] bg-[#DDE3E8] p-1.5 shadow-pop">
                  <div className="px-3 py-2">
                    <p className="text-sm font-semibold text-navy-900">{user.fullName}</p>
                    <p className="truncate text-xs text-navy-500">{user.email}</p>
                    <p className="mt-1 text-xs text-navy-400">{user.department?.name ?? 'No department'}</p>
                  </div>
                  <hr className="my-1 border-[#CAD4DC]" />
                  <Link role="menuitem" to="/profile" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-[#CAD4DC]"><UserCircle2 className="h-4 w-4" aria-hidden />My profile</Link>
                  <button role="menuitem" onClick={async () => { await logout(); navigate('/login', { replace: true }) }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50"><LogOut className="h-4 w-4" aria-hidden />Sign out</button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 bg-[#DDE3E8] px-4 py-6 sm:px-6 lg:px-8" id="main">
          <div className="mx-auto max-w-7xl animate-fade-in"><Outlet /></div>
        </main>
      </div>
    </div>
  )
}
