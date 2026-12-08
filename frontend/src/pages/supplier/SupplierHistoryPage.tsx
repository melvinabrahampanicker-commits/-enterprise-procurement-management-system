import { useState } from 'react'
import { Link } from 'react-router-dom'
import { supplierApi } from '../../api/endpoints'
import { useAsync } from '../../hooks/useAsync'
import {
  Alert,
  Card,
  DataTable,
  EmptyState,
  PageHeader,
  Pagination,
  StatusBadge,
  type Column,
} from '../../components/ui'
import { dateTime, humanize } from '../../utils/format'
import type { PurchaseOrderHistory } from '../../types'

export default function SupplierHistoryPage() {
  const [page, setPage] = useState(0)
  const { data, error, loading } = useAsync(() => supplierApi.history({ page, size: 20 }), [page])

  const columns: Column<PurchaseOrderHistory>[] = [
    {
      header: 'Purchase Order',
      cell: (h) => (
        <Link
          to={`/supplier/orders/${h.purchaseOrderId}`}
          className="font-semibold text-brand-700 hover:underline"
        >
          {h.poNumber}
        </Link>
      ),
    },
    { header: 'Action', cell: (h) => <span className="font-medium text-navy-800">{humanize(h.action)}</span> },
    {
      header: 'Previous Status',
      cell: (h) => (h.previousStatus ? <StatusBadge status={h.previousStatus} /> : <span className="text-xs text-navy-400">Initial</span>),
    },
    {
      header: 'New Status',
      cell: (h) => <StatusBadge status={h.newStatus} />,
    },
    {
      header: 'Updated By',
      cell: (h) => (
        <div>
          <span className="font-medium text-navy-800">{h.actorName ?? 'System'}</span>
          {h.actorRole && <span className="ml-1.5 text-xs text-navy-400">({humanize(h.actorRole)})</span>}
        </div>
      ),
    },
    {
      header: 'Tracking / Remarks',
      cell: (h) => (
        <div className="max-w-md">
          {h.trackingNumber && (
            <span className="mr-2 rounded bg-navy-100 px-1.5 py-0.5 font-mono text-[11px] text-navy-700">
              {h.trackingNumber}
            </span>
          )}
          <span className="text-xs text-navy-600">{h.remarks || '-'}</span>
        </div>
      ),
    },
    { header: 'Timestamp', cell: (h) => dateTime(h.createdAt) },
  ]

  return (
    <>
      <PageHeader
        title="Delivery & Order Status History"
        subtitle="Immutable timeline of purchase order acknowledgements, dispatches and delivery status updates for your company."
      />
      {error && <Alert tone="error" className="mb-4">{error}</Alert>}

      <Card flush>
        <DataTable
          columns={columns}
          rows={data?.content}
          loading={loading}
          rowKey={(h) => h.id}
          empty={<EmptyState title="No order status updates have been recorded yet" />}
        />
        <Pagination page={data} onChange={setPage} />
      </Card>
    </>
  )
}

