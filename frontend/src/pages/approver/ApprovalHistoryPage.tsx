import { useState } from 'react'
import { Link } from 'react-router-dom'
import { approvalApi } from '../../api/endpoints'
import { useAsync } from '../../hooks/useAsync'
import { Alert, Card, DataTable, EmptyState, PageHeader, Pagination, StatusBadge, type Column } from '../../components/ui'
import { dateTime, money } from '../../utils/format'
import type { ApprovalHistory } from '../../types'

export default function ApprovalHistoryPage() {
  const [page, setPage] = useState(0)
  const { data, error, loading } = useAsync(() => approvalApi.history('manager', { page, size: 15 }), [page])

  const columns: Column<ApprovalHistory>[] = [
    {
      header: 'Reference',
      cell: (r) => (
        <Link to={`/approver/requisitions/${r.requisitionId}`} className="font-semibold text-brand-700 hover:underline">
          {r.reference}
        </Link>
      ),
    },
    { header: 'Title', cell: (r) => <span className="line-clamp-1 max-w-xs">{r.title}</span> },
    { header: 'Requester', cell: (r) => r.requesterName },
    { header: 'Department', cell: (r) => r.departmentName ?? '-' },
    { header: 'Amount', className: 'text-right', cell: (r) => money(r.totalAmount, r.currency) },
    { header: 'Decision', cell: (r) => <StatusBadge status={r.decision} /> },
    { header: 'Comment', cell: (r) => <span className="line-clamp-1 max-w-xs text-xs text-navy-600">{r.comment || '-'}</span> },
    { header: 'Decided At', cell: (r) => dateTime(r.decidedAt) },
  ]

  return (
    <>
      <PageHeader
        title="Completed Decisions"
        subtitle="Historical record of requisitions reviewed by you as department manager."
      />
      {error && <Alert tone="error" className="mb-4">{error}</Alert>}
      <Card flush>
        <DataTable
          columns={columns}
          rows={data?.content}
          loading={loading}
          rowKey={(r) => `${r.requisitionId}-${r.decidedAt}`}
          empty={<EmptyState title="No approval history yet" />}
        />
        <Pagination page={data} onChange={setPage} />
      </Card>
    </>
  )
}
