import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertTriangle, Filter } from 'lucide-react'
import { procurementApi } from '../../api/endpoints'
import { useAsync } from '../../hooks/useAsync'
import { Alert, Card, DataTable, EmptyState, PageHeader, Pagination, StatusBadge, type Column } from '../../components/ui'
import { dateOnly, humanize, money } from '../../utils/format'
import type { PurchaseOrder, PurchaseOrderStatus } from '../../types'

const STATUSES: PurchaseOrderStatus[] = [
  'ISSUED',
  'ACKNOWLEDGED',
  'PREPARING',
  'DISPATCHED',
  'IN_TRANSIT',
  'PARTIALLY_DELIVERED',
  'DELIVERED',
  'DECLINED',
  'CANCELLED',
]

export default function PurchaseOrdersPage() {
  const navigate = useNavigate()
  const [status, setStatus] = useState<PurchaseOrderStatus | ''>('')
  const [page, setPage] = useState(0)
  const { data, error, loading } = useAsync(() => procurementApi.orders({ status, page, size: 15 }), [status, page])

  const columns: Column<PurchaseOrder>[] = [
    {
      header: 'PO Number',
      cell: (po) => (
        <Link
          to={`/procurement/orders/${po.id}`}
          onClick={(e) => e.stopPropagation()}
          className="font-semibold text-brand-700 hover:underline"
        >
          {po.poNumber}
        </Link>
      ),
    },
    {
      header: 'Requisition',
      cell: (po) => (
        <Link
          to={`/procurement/requisitions/${po.requisitionId}`}
          onClick={(e) => e.stopPropagation()}
          className="text-xs text-navy-600 hover:underline"
        >
          {po.requisitionReference}
        </Link>
      ),
    },
    { header: 'Supplier', cell: (po) => po.supplierName },
    { header: 'Total Amount', className: 'text-right', cell: (po) => money(po.totalAmount, po.currency) },
    {
      header: 'Expected Delivery',
      cell: (po) => (
        <span className="flex items-center gap-1.5">
          {dateOnly(po.expectedDelivery)}
          {po.overdue && (
            <span className="inline-flex items-center gap-0.5 rounded bg-red-100 px-1.5 py-0.5 text-[11px] font-semibold text-red-700">
              <AlertTriangle className="h-3 w-3" /> Overdue
            </span>
          )}
        </span>
      ),
    },
    { header: 'Status', cell: (po) => <StatusBadge status={po.status} /> },
  ]

  return (
    <>
      <PageHeader
        title="Purchase Orders"
        subtitle="Manage supplier fulfillment, track acknowledgments and record deliveries."
      />
      {error && <Alert tone="error" className="mb-4">{error}</Alert>}
      <Card flush>
        <div className="flex flex-wrap items-center gap-3 border-b border-navy-100 p-4">
          <div className="flex items-center gap-2 text-sm text-navy-500">
            <Filter className="h-4 w-4" /> Filter status:
          </div>
          <select
            className="input w-full sm:w-56"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as PurchaseOrderStatus | '')
              setPage(0)
            }}
          >
            <option value="">All Orders</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>{humanize(s)}</option>
            ))}
          </select>
        </div>

        <DataTable
          columns={columns}
          rows={data?.content}
          loading={loading}
          rowKey={(po) => po.id}
          onRowClick={(po) => navigate(`/procurement/orders/${po.id}`)}
          empty={<EmptyState title="No purchase orders found" />}
        />
        <Pagination page={data} onChange={setPage} />
      </Card>
    </>
  )
}
