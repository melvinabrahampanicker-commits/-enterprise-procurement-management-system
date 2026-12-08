import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AlertTriangle, ArrowLeft } from 'lucide-react'
import { procurementApi } from '../../api/endpoints'
import { toApiError } from '../../api/client'
import { Alert, Card, Modal, PageLoader, Spinner, StatusBadge } from '../../components/ui'
import { dateOnly, dateTime, humanize, money } from '../../utils/format'
import type { PurchaseOrder, PurchaseOrderStatus } from '../../types'

const ALLOWED_NEXT: Record<PurchaseOrderStatus, PurchaseOrderStatus[]> = {
  ISSUED: ['ACKNOWLEDGED', 'CANCELLED'],
  ACKNOWLEDGED: ['PREPARING', 'DISPATCHED', 'IN_TRANSIT', 'PARTIALLY_DELIVERED', 'DELIVERED', 'CANCELLED'],
  PREPARING: ['DISPATCHED', 'IN_TRANSIT', 'PARTIALLY_DELIVERED', 'DELIVERED', 'CANCELLED'],
  DISPATCHED: ['IN_TRANSIT', 'PARTIALLY_DELIVERED', 'DELIVERED', 'CANCELLED'],
  IN_TRANSIT: ['PARTIALLY_DELIVERED', 'DELIVERED', 'CANCELLED'],
  PARTIALLY_DELIVERED: ['DELIVERED', 'CANCELLED'],
  DECLINED: ['ISSUED', 'CANCELLED'],
  DELIVERED: [],
  CANCELLED: [],
}

export default function PurchaseOrderDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [po, setPo] = useState<PurchaseOrder | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  // Status update modal
  const [targetStatus, setTargetStatus] = useState<PurchaseOrderStatus | null>(null)
  const [updating, setUpdating] = useState(false)

  const reload = () => {
    if (!id) return
    setLoading(true)
    procurementApi
      .order(id)
      .then((data) => {
        setPo(data)
        setError(null)
      })
      .catch((err) => setError(toApiError(err).message))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    reload()
  }, [id])

  const handleUpdateStatus = async () => {
    if (!po || !targetStatus) return
    setUpdating(true)
    setError(null)
    try {
      await procurementApi.updateOrderStatus(po.id, targetStatus)
      setTargetStatus(null)
      setNotice(`Purchase Order status updated to ${humanize(targetStatus)}.`)
      reload()
    } catch (err) {
      setError(toApiError(err).message)
    } finally {
      setUpdating(false)
    }
  }

  if (loading) return <PageLoader />
  if (error || !po) {
    return (
      <div className="space-y-4">
        <Link to="/procurement/orders" className="btn-secondary inline-flex">
          <ArrowLeft className="h-4 w-4" /> Back to Orders
        </Link>
        <Alert tone="error">{error || 'Purchase Order not found.'}</Alert>
      </div>
    )
  }

  const nextOptions = ALLOWED_NEXT[po.status] ?? []

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/procurement/orders')} className="btn-secondary px-2.5 py-1.5" aria-label="Go back">
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold tracking-tight text-navy-900">{po.poNumber}</h1>
              <StatusBadge status={po.status} />
              {po.overdue && (
                <span className="inline-flex items-center gap-1 rounded bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">
                  <AlertTriangle className="h-3.5 w-3.5" /> Delivery Overdue
                </span>
              )}
            </div>
            <p className="text-sm text-navy-500">Issued by {po.createdByName} on {dateTime(po.createdAt)}</p>
          </div>
        </div>

        {/* Transition Actions */}
        {nextOptions.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {nextOptions.map((opt) => (
              <button
                key={opt}
                onClick={() => setTargetStatus(opt)}
                className={opt === 'CANCELLED' ? 'btn-danger' : 'btn-primary'}
              >
                Mark as {humanize(opt)}
              </button>
            ))}
          </div>
        )}
      </div>

      {notice && <Alert tone="success">{notice}</Alert>}
      {po.status === 'DECLINED' && po.declineReason && (
        <Alert tone="error">
          <strong>Supplier Declined Order:</strong> {po.declineReason}
        </Alert>
      )}

      {/* Info Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card p-4">
          <p className="text-xs font-medium uppercase text-navy-400">Total Order Value</p>
          <p className="mt-1 text-2xl font-bold text-navy-900">{money(po.totalAmount, po.currency)}</p>
          <p className="mt-0.5 text-xs text-navy-500">{po.items.length} line item(s)</p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-medium uppercase text-navy-400">Supplier</p>
          <p className="mt-1 text-lg font-semibold text-navy-800">{po.supplierName}</p>
          <p className="mt-0.5 text-xs text-navy-500">
            {po.acknowledgedAt ? `Acknowledged ${dateOnly(po.acknowledgedAt)}` : 'Primary contractor'}
          </p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-medium uppercase text-navy-400">Original Requisition</p>
          <Link
            to={`/procurement/requisitions/${po.requisitionId}`}
            className="mt-1 block text-lg font-semibold text-brand-700 hover:underline"
          >
            {po.requisitionReference}
          </Link>
          <p className="mt-0.5 text-xs text-navy-500">Approved requisition</p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-medium uppercase text-navy-400">Expected Delivery</p>
          <p className="mt-1 text-lg font-semibold text-navy-800">{dateOnly(po.expectedDelivery)}</p>
          <p className="mt-0.5 text-xs text-navy-500">
            {po.estimatedDeliveryDate ? `Supplier ETA: ${dateOnly(po.estimatedDeliveryDate)}` : `Updated: ${dateTime(po.updatedAt)}`}
          </p>
        </div>
      </div>

      {/* Supplier Dispatch & Delivery Tracking */}
      {(po.trackingNumber || po.dispatchDate || po.deliveryNotes || po.acknowledgedAt || po.deliveredAt) && (
        <Card title="Supplier Fulfilment & Shipment Details">
          <div className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-navy-400">Acknowledgement</p>
              <p className="mt-1 font-medium text-navy-900">
                {po.acknowledgedAt ? dateTime(po.acknowledgedAt) : 'Awaiting supplier'}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-navy-400">Dispatch Date</p>
              <p className="mt-1 font-medium text-navy-900">{dateOnly(po.dispatchDate)}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-navy-400">Tracking & Carrier</p>
              <p className="mt-1 font-mono text-xs font-semibold text-navy-900">
                {po.trackingNumber ? `${po.trackingNumber}${po.carrier ? ` (${po.carrier})` : ''}` : '-'}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-navy-400">Delivered At</p>
              <p className="mt-1 font-medium text-navy-900">{dateTime(po.deliveredAt)}</p>
            </div>
          </div>
          {po.deliveryNotes && (
            <div className="mt-3 rounded-lg bg-navy-50 p-3 text-xs text-navy-700">
              <strong>Supplier Delivery Notes:</strong> {po.deliveryNotes}
            </div>
          )}
        </Card>
      )}

      {/* Line Items */}
      <Card title="Purchase Order Line Items" flush>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-navy-100">
            <thead className="bg-navy-50/70">
              <tr>
                <th scope="col" className="th">Description</th>
                <th scope="col" className="th text-right">Quantity</th>
                <th scope="col" className="th text-right">Unit Price</th>
                <th scope="col" className="th text-right">Line Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-navy-100 bg-white">
              {po.items.map((item) => (
                <tr key={item.id}>
                  <td className="td font-medium">{item.description}</td>
                  <td className="td text-right">{item.quantity}</td>
                  <td className="td text-right">{money(item.unitPrice, po.currency)}</td>
                  <td className="td text-right font-semibold">{money(item.lineTotal, po.currency)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-navy-50/60 font-semibold">
                <td colSpan={3} className="px-4 py-3 text-right text-sm text-navy-800">Total:</td>
                <td className="px-4 py-3 text-right text-base text-navy-900">{money(po.totalAmount, po.currency)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </Card>

      {po.history && po.history.length > 0 && (
        <Card title="Order & Supplier Delivery History">
          <ol className="relative ml-2 space-y-4 border-l-2 border-navy-100 pl-4">
            {po.history.map((h) => (
              <li key={h.id} className="relative">
                <span className="absolute -left-[21px] top-1 h-3 w-3 rounded-full bg-brand-600 ring-4 ring-white" />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <StatusBadge status={h.newStatus} />
                    <span className="text-xs font-semibold text-navy-800">
                      {h.previousStatus ? `${humanize(h.previousStatus)} → ${humanize(h.newStatus)}` : humanize(h.newStatus)}
                    </span>
                  </div>
                  <span className="text-xs text-navy-400">
                    {h.actorName ?? 'System'} ({humanize(h.actorRole ?? '')}) • {dateTime(h.createdAt)}
                  </span>
                </div>
                {h.trackingNumber && (
                  <p className="mt-1 font-mono text-xs text-navy-600">Tracking Ref: {h.trackingNumber}</p>
                )}
                {h.remarks && <p className="mt-1 text-xs text-navy-700">{h.remarks}</p>}
              </li>
            ))}
          </ol>
        </Card>
      )}

      {/* Confirmation Modal */}
      <Modal
        open={targetStatus !== null}
        onClose={() => setTargetStatus(null)}
        title={`Update Order Status to ${targetStatus ? humanize(targetStatus) : ''}`}
        footer={
          <>
            <button type="button" onClick={() => setTargetStatus(null)} className="btn-secondary">
              Cancel
            </button>
            <button
              type="button"
              onClick={handleUpdateStatus}
              disabled={updating}
              className={targetStatus === 'CANCELLED' ? 'btn-danger' : 'btn-primary'}
            >
              {updating ? <><Spinner /> Updating...</> : 'Confirm Update'}
            </button>
          </>
        }
      >
        <p className="text-sm text-navy-600">
          Are you sure you want to transition <strong>{po.poNumber}</strong> from{' '}
          <strong>{humanize(po.status)}</strong> to <strong>{targetStatus ? humanize(targetStatus) : ''}</strong>?
          This status change will be logged in the system audit trail.
        </p>
      </Modal>
    </div>
  )
}
