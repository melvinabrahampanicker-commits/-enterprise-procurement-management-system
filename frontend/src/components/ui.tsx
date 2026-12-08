import { useEffect, useId, useRef, type ReactNode } from 'react'
import { AlertCircle, CheckCircle2, ChevronLeft, ChevronRight, Info, Inbox, Loader2, X } from 'lucide-react'
import clsx from 'clsx'
import { humanize } from '../utils/format'
import type { PageResponse } from '../types'

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={clsx('h-4 w-4 animate-spin', className)} aria-hidden />
}

export function FullScreenLoader({ label = 'Loading...' }: { label?: string }) {
  return (
    <div className="flex h-full min-h-screen items-center justify-center bg-navy-50" role="status" aria-live="polite">
      <div className="flex items-center gap-3 text-navy-700">
        <Loader2 className="h-6 w-6 animate-spin text-brand-600" aria-hidden />
        <span className="text-sm font-medium">{label}</span>
      </div>
    </div>
  )
}

export function PageLoader() {
  return (
    <div className="flex items-center justify-center py-16 text-navy-500" role="status">
      <Spinner className="mr-2 h-5 w-5 text-brand-600" /> Loading...
    </div>
  )
}

type AlertTone = 'error' | 'success' | 'info'
export function Alert({ tone = 'info', children, className }: { tone?: AlertTone; children: ReactNode; className?: string }) {
  const styles: Record<AlertTone, string> = {
    error: 'border-red-900/20 bg-red-900/[0.08] text-red-900',
    success: 'border-emerald-900/20 bg-emerald-900/[0.08] text-emerald-900',
    info: 'border-[#3A0F34]/20 bg-[#3A0F34]/[0.07] text-navy-800',
  }
  const Icon = tone === 'error' ? AlertCircle : tone === 'success' ? CheckCircle2 : Info
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={clsx('flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm', styles[tone], className)}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <div className="min-w-0 flex-1">
        <h1 className="text-2xl font-bold tracking-tight text-navy-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-navy-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  )
}

export function StatCard({ label, value, hint, icon, tone = 'brand' }: {
  label: string; value: ReactNode; hint?: string; icon?: ReactNode; tone?: 'brand' | 'amber' | 'green' | 'red' | 'slate'
}) {
  const tones = {
    brand: 'bg-[#3A0F34]/[0.10] text-[#3A0F34] ring-1 ring-[#3A0F34]/15',
    amber: 'bg-amber-900/[0.11] text-amber-900 ring-1 ring-amber-800/20',
    green: 'bg-emerald-900/[0.11] text-emerald-900 ring-1 ring-emerald-800/20',
    red: 'bg-red-900/[0.11] text-red-900 ring-1 ring-red-800/20',
    slate: 'bg-[#374550]/[0.12] text-[#374550] ring-1 ring-[#374550]/18',
  }
  return (
    <div className="card animate-fade-in flex h-full flex-col justify-between p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 flex-1 text-sm font-medium leading-snug text-navy-600">{label}</p>
        {icon && (
          <span className={clsx('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', tones[tone])}>
            {icon}
          </span>
        )}
      </div>
      <div className="mt-4">
        <p className="text-3xl font-bold tracking-tight text-navy-900">{value}</p>
        {hint && <p className="mt-1 text-xs text-navy-400">{hint}</p>}
      </div>
    </div>
  )
}

const STATUS_STYLE: Record<string, string> = {
  DRAFT: 'bg-navy-100 text-navy-700',
  PENDING_APPROVAL: 'bg-amber-100 text-amber-800',
  PENDING_FINANCE: 'bg-orange-100 text-orange-800',
  APPROVED: 'bg-emerald-100 text-emerald-800',
  REJECTED: 'bg-red-100 text-red-800',
  CANCELLED: 'bg-slate-200 text-slate-700',
  ORDERED: 'bg-brand-100 text-brand-700',
  ISSUED: 'bg-brand-100 text-brand-700',
  ACKNOWLEDGED: 'bg-brand-100 text-brand-800',
  DECLINED: 'bg-red-100 text-red-800',
  PREPARING: 'bg-amber-100 text-amber-800',
  DISPATCHED: 'bg-indigo-100 text-indigo-800',
  IN_TRANSIT: 'bg-blue-100 text-blue-800',
  PARTIALLY_DELIVERED: 'bg-amber-100 text-amber-800',
  DELIVERED: 'bg-emerald-100 text-emerald-800',
  ACTIVE: 'bg-emerald-100 text-emerald-800',
  INACTIVE: 'bg-slate-200 text-slate-700',
}

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={clsx('inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold', STATUS_STYLE[status] ?? 'bg-navy-100 text-navy-700')}>
      {humanize(status)}
    </span>
  )
}

export function EmptyState({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <span className="mb-3.5 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#3A0F34]/[0.08] text-[#3A0F34] ring-1 ring-[#3A0F34]/15">
        <Inbox className="h-5 w-5" aria-hidden />
      </span>
      <p className="text-sm font-semibold text-navy-800">{title}</p>
      {description && <p className="mt-1 max-w-sm text-xs text-navy-500">{description}</p>}
      {action && <div className="mt-4 flex items-center justify-center">{action}</div>}
    </div>
  )
}

export function FormField({ label, error, hint, children, htmlFor }: {
  label: string; error?: string; hint?: string; children: ReactNode; htmlFor?: string
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="label">{label}</label>
      {children}
      {hint && !error && <p className="mt-1 text-xs text-navy-400">{hint}</p>}
      {error && <p className="mt-1 text-xs font-medium text-red-600" role="alert">{error}</p>}
    </div>
  )
}

export function Modal({ open, onClose, title, children, footer, wide }: {
  open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; wide?: boolean
}) {
  const titleId = useId()
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const previous = document.activeElement as HTMLElement | null
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'Tab' && panelRef.current) {
        const f = panelRef.current.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')
        if (f.length === 0) return
        const first = f[0], last = f[f.length - 1]
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
      }
    }
    document.addEventListener('keydown', onKey)
    const t = window.setTimeout(() => panelRef.current?.querySelector<HTMLElement>('input, select, textarea, button')?.focus(), 30)
    return () => { document.removeEventListener('keydown', onKey); window.clearTimeout(t); previous?.focus() }
  }, [open, onClose])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-navy-950/50" onClick={onClose} aria-hidden />
      <div ref={panelRef} role="dialog" aria-modal="true" aria-labelledby={titleId}
        className={clsx('relative max-h-[90vh] w-full animate-fade-in overflow-y-auto rounded-xl bg-white shadow-pop', wide ? 'max-w-2xl' : 'max-w-lg')}>
        <div className="flex items-center justify-between border-b border-navy-100 px-5 py-4">
          <h2 id={titleId} className="text-lg font-semibold text-navy-900">{title}</h2>
          <button className="btn-ghost -mr-2 px-2 py-2" onClick={onClose} aria-label="Close dialog"><X className="h-4 w-4" /></button>
        </div>
        <div className="px-5 py-4">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-navy-100 bg-navy-50/60 px-5 py-3">{footer}</div>}
      </div>
    </div>
  )
}

export interface Column<T> { header: string; cell: (row: T) => ReactNode; className?: string }

export function DataTable<T>({ columns, rows, loading, empty, rowKey, onRowClick }: {
  columns: Column<T>[]; rows: T[] | undefined; loading?: boolean; empty?: ReactNode; rowKey: (row: T) => string | number
  onRowClick?: (row: T) => void
}) {
  if (loading && !rows) return <PageLoader />
  if (!rows || rows.length === 0) return <>{empty ?? <EmptyState title="Nothing to show" />}</>
  return (
    <div className={clsx('overflow-x-auto', loading && 'opacity-60 transition')}>
      <table className="min-w-full divide-y divide-navy-100">
        <thead className="bg-navy-50/70">
          <tr>{columns.map((c) => <th key={c.header} scope="col" className={clsx('th', c.className)}>{c.header}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-navy-100 bg-white">
          {rows.map((row) => (
            <tr key={rowKey(row)} className={clsx(onRowClick && 'cursor-pointer hover:bg-navy-50/70')}
              onClick={onRowClick ? () => onRowClick(row) : undefined}>
              {columns.map((c) => <td key={c.header} className={clsx('td', c.className)}>{c.cell(row)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function Pagination({ page, onChange }: { page: PageResponse<unknown> | undefined; onChange: (p: number) => void }) {
  if (!page || page.totalPages <= 1) return null
  return (
    <div className="flex items-center justify-between border-t border-navy-100 px-4 py-3 text-sm text-navy-600">
      <span>Page {page.page + 1} of {page.totalPages} - {page.totalElements} records</span>
      <div className="flex gap-2">
        <button className="btn-secondary px-2 py-1.5" disabled={page.page === 0} onClick={() => onChange(page.page - 1)} aria-label="Previous page"><ChevronLeft className="h-4 w-4" /></button>
        <button className="btn-secondary px-2 py-1.5" disabled={page.page + 1 >= page.totalPages} onClick={() => onChange(page.page + 1)} aria-label="Next page"><ChevronRight className="h-4 w-4" /></button>
      </div>
    </div>
  )
}

export function Card({ title, actions, children, className, flush }: {
  title?: string; actions?: ReactNode; children: ReactNode; className?: string; flush?: boolean
}) {
  return (
    <section className={clsx('card', className)}>
      {(title || actions) && (
        <header className="flex items-center justify-between border-b border-navy-100 px-5 py-3.5">
          {title && <h2 className="text-base font-semibold text-navy-900">{title}</h2>}
          {actions}
        </header>
      )}
      <div className={flush ? '' : 'p-5'}>{children}</div>
    </section>
  )
}
