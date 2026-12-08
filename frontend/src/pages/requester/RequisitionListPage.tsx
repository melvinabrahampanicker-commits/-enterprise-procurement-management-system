import { useState } from 'react'
import { Link } from 'react-router-dom'
import { FilePlus2, Search } from 'lucide-react'
import { requisitionApi } from '../../api/endpoints'
import { useAsync, useDebounced } from '../../hooks/useAsync'
import { Alert, Card, PageHeader, Pagination } from '../../components/ui'
import { RequisitionTable } from '../../components/widgets'
import type { RequisitionStatus } from '../../types'
import { humanize } from '../../utils/format'

const STATUSES: RequisitionStatus[] = ['DRAFT', 'PENDING_APPROVAL', 'PENDING_FINANCE', 'APPROVED', 'REJECTED', 'ORDERED', 'CANCELLED']

export default function RequisitionListPage() {
  const [q, setQ] = useState('')
  const [status, setStatus] = useState<RequisitionStatus | ''>('')
  const [page, setPage] = useState(0)
  const dq = useDebounced(q)
  const { data, error, loading } = useAsync(() => requisitionApi.mine({ q: dq, status, page, size: 10 }), [dq, status, page])

  return (
    <>
      <PageHeader title="My requisitions" subtitle="Everything you have requested, with live status."
        actions={<Link to="/requester/requisitions/new" className="btn-primary"><FilePlus2 className="h-4 w-4" aria-hidden />Create Requisition</Link>} />
      {error && <Alert tone="error" className="mb-4">{error}</Alert>}
      <Card flush>
        <div className="flex flex-wrap gap-3 border-b border-navy-100 p-4">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-300" aria-hidden />
            <input className="input pl-9" placeholder="Search by title or reference" aria-label="Search requisitions" value={q}
              onChange={(e) => { setQ(e.target.value); setPage(0) }} />
          </div>
          <select className="input w-full sm:w-52" aria-label="Filter by status" value={status}
            onChange={(e) => { setStatus(e.target.value as RequisitionStatus | ''); setPage(0) }}>
            <option value="">All statuses</option>
            {STATUSES.map((s) => <option key={s} value={s}>{humanize(s)}</option>)}
          </select>
        </div>
        <RequisitionTable rows={data?.content} loading={loading} basePath="/requester/requisitions"
          emptyTitle={q || status ? 'No requisitions match your filters' : 'You have not created any requisitions yet'} />
        <Pagination page={data} onChange={setPage} />
      </Card>
    </>
  )
}
