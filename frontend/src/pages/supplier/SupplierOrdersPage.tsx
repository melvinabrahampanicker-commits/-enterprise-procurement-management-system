import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertTriangle, ArrowUpDown, Filter, Search } from 'lucide-react'
import { supplierApi } from '../../api/endpoints'
import { useAsync, useDebounced } from '../../hooks/useAsync'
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
import { dateOnly, humanize, money } from '../../utils/format'
import type { PurchaseOrder, PurchaseOrderStatus } from '../../types'

const PO_STATUSES: PurchaseOrderStatus[] = [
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

const DELIVERY_FILTERS = [
  { value: '', label: 'All Delivery Stages' },
  { value: 'AWAITING_ACKNOWLEDGEMENT', label: 'Awaiting Acknowledgement' },
  { value: 'AWAITING_DISPATCH', label: 'Awaiting Dispatch' },
  { value: 'IN_TRANSIT', label: 'In Transit' },
  { value: 'DELIVERED', label: 'Delivered' },
  { value: 'OVERDUE', label: 'Overdue Deliveries' },
]

function acknowledgementBadge(po: PurchaseOrder) {
  if (po.status === 'ISSUED') {
    return (
      <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
        Pending Ack
      </span>
    )
  }
  if (po.status === 'DECLINED') {
    return (
      <span className="inline-flex items-center rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-800">
        Declined
      </span>
    )
  }
  if (po.status === 'CANCELLED') {
    return (
      <span className="inline-flex items-center rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
        Cancelled
      </span>
    )
  }
  return (
    <span className="inline-flex items-center rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
      Acknowledged
    </span>
  )
}

export default function SupplierOrdersPage() {
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState<PurchaseOrderStatus | ''>('')
  const [deliveryStatus, setDeliveryStatus] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [sort, setSort] = useState('createdAt')
  const [direction, setDirection] = useState<'asc' | 'desc'>('desc')
  const [page, setPage] = useState(0)
  const dq = useDebounced(q)

  const { data, error, loading } = useAsync(
    () =>
      supplierApi.orders({
        q: dq,
        status,
        deliveryStatus,
        fromDate,
        toDate,
        sort,
        direction,
        page,
        size: 15,
      }),
    [dq, status, deliveryStatus, fromDate, toDate, sort, direction, page],
  )

  const columns: Column<PurchaseOrder>[] = [
    {
      header: 'PO Number',
      cell: (po) => (
        <Link
          to={`/supplier/orders/${po.id}`}
          onClick={(e) => e.stopPropagation()}
          className="font-semibold text-brand-700 hover:underline"
        >
          {po.poNumber}
        </Link>
      ),
    },
    { header: 'Order Date', cell: (po) => dateOnly(po.createdAt) },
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
    { header: 'Total Amount', className: 'text-right', cell: (po) => money(po.totalAmount, po.currency) },
    { header: 'Acknowledgement', cell: (po) => acknowledgementBadge(po) },
    { header: 'Delivery / PO Status', cell: (po) => <StatusBadge status={po.status} /> },
    {
      header: 'Tracking Ref',
      cell: (po) =>
        po.trackingNumber ? (
          <span className="font-mono text-xs text-navy-700">{po.trackingNumber}</span>
        ) : (
          <span className="text-xs text-navy-400">-</span>
        ),
    },
  ]

  return (
    <>
      <PageHeader
        title="Assigned Purchase Orders"
        subtitle="View purchase orders issued to your company, acknowledge new orders and manage delivery status."
      />
      {error && <Alert tone="error" className="mb-4">{error}</Alert>}

      <Card flush>
        <div className="space-y-3 border-b border-navy-100 p-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-300" />
              <input
                className="input pl-9"
                placeholder="Search by PO number or tracking reference..."
                value={q}
                onChange={(e) => {
                  setQ(e.target.value)
                  setPage(0)
                }}
              />
            </div>

            <div className="flex items-center gap-1.5 text-xs font-medium text-navy-500">
              <Filter className="h-3.5 w-3.5" /> Status:
            </div>
            <select
              aria-label="Filter by purchase order status"
              className="input w-full sm:w-44"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as PurchaseOrderStatus | '')
                setPage(0)
              }}
            >
              <option value="">All PO Statuses</option>
              {PO_STATUSES.map((s) => (
                <option key={s} value={s}>{humanize(s)}</option>
              ))}
            </select>

            <select
              aria-label="Filter by delivery stage"
              className="input w-full sm:w-52"
              value={deliveryStatus}
              onChange={(e) => {
                setDeliveryStatus(e.target.value)
                setPage(0)
              }}
            >
              {DELIVERY_FILTERS.map((df) => (
                <option key={df.value} value={df.value}>{df.label}</option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-navy-600">
            <div className="flex items-center gap-2">
              <label htmlFor="poFromDate" className="font-medium text-navy-500">From:</label>
              <input
                id="poFromDate"
                type="date"
                className="input py-1.5 text-xs"
                value={fromDate}
                onChange={(e) => {
                  setFromDate(e.target.value)
                  setPage(0)
                }}
              />
            </div>
            <div className="flex items-center gap-2">
              <label htmlFor="poToDate" className="font-medium text-navy-500">To:</label>
              <input
                id="poToDate"
                type="date"
                className="input py-1.5 text-xs"
                value={toDate}
                onChange={(e) => {
                  setToDate(e.target.value)
                  setPage(0)
                }}
              />
            </div>

            <div className="ml-auto flex items-center gap-2">
              <ArrowUpDown className="h-3.5 w-3.5 text-navy-400" />
              <select
                aria-label="Sort field"
                className="input py-1.5 text-xs"
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value)
                  setPage(0)
                }}
              >
                <option value="createdAt">Sort by Order Date</option>
                <option value="expectedDelivery">Sort by Expected Delivery</option>
                <option value="totalAmount">Sort by Total Amount</option>
                <option value="poNumber">Sort by PO Number</option>
              </select>
              <button
                type="button"
                className="btn-secondary px-2.5 py-1.5 text-xs"
                onClick={() => setDirection((d) => (d === 'asc' ? 'desc' : 'asc'))}
              >
                {direction === 'asc' ? 'Asc' : 'Desc'}
              </button>
            </div>
          </div>
        </div>

        <DataTable
          columns={columns}
          rows={data?.content}
          loading={loading}
          rowKey={(po) => po.id}
          onRowClick={(po) => navigate(`/supplier/orders/${po.id}`)}
          empty={<EmptyState title="No purchase orders match your filters" />}
        />
        <Pagination page={data} onChange={setPage} />
      </Card>
    </>
  )
}

