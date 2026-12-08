import { useState } from 'react'
import { Search } from 'lucide-react'
import { orgApi } from '../../api/endpoints'
import { useAsync, useDebounced } from '../../hooks/useAsync'
import { Alert, Card, DataTable, EmptyState, PageHeader, Pagination, type Column } from '../../components/ui'
import { dateTime } from '../../utils/format'
import type { AuditLog } from '../../types'

export default function AuditLogPage() {
  const [q, setQ] = useState('')
  const [action, setAction] = useState('')
  const [page, setPage] = useState(0)
  const dq = useDebounced(q)

  const { data, error, loading } = useAsync(
    () => orgApi.auditLogs({ q: dq, action: action || undefined, page, size: 20 }),
    [dq, action, page],
  )

  const columns: Column<AuditLog>[] = [
    { header: 'Timestamp', cell: (a) => <span className="whitespace-nowrap text-xs text-navy-500">{dateTime(a.timestamp)}</span> },
    {
      header: 'Actor',
      cell: (a) => (
        <span className="font-medium text-navy-900">{a.actorEmail || 'System / Anonymous'}</span>
      ),
    },
    {
      header: 'Action',
      cell: (a) => (
        <span className="inline-block rounded bg-navy-100 px-2 py-0.5 text-xs font-mono font-semibold text-navy-800">
          {a.action}
        </span>
      ),
    },
    {
      header: 'Target Resource',
      cell: (a) => (
        <span className="text-xs text-navy-700">
          {a.resourceType} {a.resourceId ? `#${a.resourceId}` : ''}
        </span>
      ),
    },
    {
      header: 'Correlation ID',
      cell: (a) => (
        <span className="font-mono text-[11px] text-navy-400">
          {a.correlationId ? a.correlationId.slice(0, 8) + '...' : '-'}
        </span>
      ),
    },
    {
      header: 'Safe Metadata',
      cell: (a) => {
        if (!a.metadata) return <span className="text-xs text-navy-400">-</span>
        try {
          const parsed = JSON.parse(a.metadata)
          return (
            <pre className="max-w-xs truncate rounded bg-navy-50 p-1 text-[11px] text-navy-600">
              {JSON.stringify(parsed)}
            </pre>
          )
        } catch {
          return <span className="text-xs text-navy-600">{a.metadata}</span>
        }
      },
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Security & Operational Audit Log"
        subtitle="Immutable ledger of authentication events, user updates, approvals and purchase orders."
      />
      {error && <Alert tone="error">{error}</Alert>}
      <Card flush>
        <div className="flex flex-wrap gap-3 border-b border-navy-100 p-4">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-300" />
            <input
              className="input pl-9"
              placeholder="Filter by actor email or resource ID..."
              value={q}
              onChange={(e) => {
                setQ(e.target.value)
                setPage(0)
              }}
            />
          </div>
          <input
            className="input w-full sm:w-56"
            placeholder="Action (e.g. LOGIN_SUCCESS)"
            value={action}
            onChange={(e) => {
              setAction(e.target.value)
              setPage(0)
            }}
          />
        </div>

        <DataTable
          columns={columns}
          rows={data?.content}
          loading={loading}
          rowKey={(a) => a.id}
          empty={<EmptyState title="No audit entries match query" />}
        />
        <Pagination page={data} onChange={setPage} />
      </Card>
    </div>
  )
}
