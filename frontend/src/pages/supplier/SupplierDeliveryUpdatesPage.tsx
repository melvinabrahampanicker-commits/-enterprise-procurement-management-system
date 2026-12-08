import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, Package, Truck } from 'lucide-react'
import { supplierApi } from '../../api/endpoints'
import { toApiError } from '../../api/client'
import { useAsync } from '../../hooks/useAsync'
import {
  Alert,
  Card,
  DataTable,
  EmptyState,
  FormField,
  Modal,
  PageHeader,
  Pagination,
  Spinner,
  StatusBadge,
  type Column,
} from '../../components/ui'
import { dateOnly, humanize, money } from '../../utils/format'
import type { PurchaseOrder, PurchaseOrderStatus } from '../../types'

const DELIVERY_STAGES: PurchaseOrderStatus[] = [
  'PREPARING',
  'DISPATCHED',
  'IN_TRANSIT',
  'PARTIALLY_DELIVERED',
  'DELIVERED',
]

export default function SupplierDeliveryUpdatesPage() {
  const [filterStage, setFilterStage] = useState('')
  const [page, setPage] = useState(0)
  const [notice, setNotice] = useState<string | null>(null)

  const { data, error, loading, reload } = useAsync(
    () =>
      supplierApi.orders({
        deliveryStatus: filterStage || undefined,
        page,
        size: 15,
      }),
    [filterStage, page],
  )

  const [selectedOrder, setSelectedOrder] = useState<PurchaseOrder | null>(null)
  const [status, setStatus] = useState<PurchaseOrderStatus>('PREPARING')
  const [dispatchDate, setDispatchDate] = useState('')
  const [estimatedDeliveryDate, setEstimatedDeliveryDate] = useState('')
  const [trackingNumber, setTrackingNumber] = useState('')
  const [carrier, setCarrier] = useState('')
  const [deliveryNotes, setDeliveryNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const openUpdateModal = (po: PurchaseOrder, targetStatus?: PurchaseOrderStatus) => {
    setSelectedOrder(po)
    const def: PurchaseOrderStatus =
      targetStatus ??
      (po.status === 'ACKNOWLEDGED'
        ? 'PREPARING'
        : po.status === 'PREPARING'
          ? 'DISPATCHED'
          : po.status === 'DISPATCHED'
            ? 'IN_TRANSIT'
            : 'DELIVERED')
    setStatus(def)
    setDispatchDate(po.dispatchDate ?? new Date().toISOString().slice(0, 10))
    setEstimatedDeliveryDate(po.estimatedDeliveryDate ?? po.expectedDelivery ?? '')
    setTrackingNumber(po.trackingNumber ?? '')
    setCarrier(po.carrier ?? '')
    setDeliveryNotes(po.deliveryNotes ?? '')
    setFormError(null)
  }

  const handleSaveUpdate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedOrder) return
    setSaving(true)
    setFormError(null)
    try {
      await supplierApi.deliveryUpdate(selectedOrder.id, {
        status,
        dispatchDate: dispatchDate || null,
        estimatedDeliveryDate: estimatedDeliveryDate || null,
        trackingNumber: trackingNumber.trim() || null,
        carrier: carrier.trim() || null,
        deliveryNotes: deliveryNotes.trim() || null,
      })
      setNotice(`Updated ${selectedOrder.poNumber} to ${humanize(status)}.`)
      setSelectedOrder(null)
      reload()
    } catch (err) {
      setFormError(toApiError(err).message)
    } finally {
      setSaving(false)
    }
  }

  const columns: Column<PurchaseOrder>[] = [
    {
      header: 'PO Number',
      cell: (po) => (
        <Link to={`/supplier/orders/${po.id}`} className="font-semibold text-brand-700 hover:underline">
          {po.poNumber}
        </Link>
      ),
    },
    { header: 'Status', cell: (po) => <StatusBadge status={po.status} /> },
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
    { header: 'Est. Delivery', cell: (po) => dateOnly(po.estimatedDeliveryDate) },
    { header: 'Tracking / Carrier', cell: (po) => (po.trackingNumber ? `${po.trackingNumber}${po.carrier ? ` (${po.carrier})` : ''}` : '-') },
    { header: 'Amount', className: 'text-right', cell: (po) => money(po.totalAmount, po.currency) },
    {
      header: 'Actions',
      className: 'text-right',
      cell: (po) => {
        if (po.status === 'ISSUED') {
          return (
            <Link to={`/supplier/orders/${po.id}`} className="btn-secondary px-2.5 py-1 text-xs">
              Acknowledge First
            </Link>
          )
        }
        if (po.status === 'DELIVERED' || po.status === 'CANCELLED' || po.status === 'DECLINED') {
          return (
            <Link to={`/supplier/orders/${po.id}`} className="btn-ghost px-2.5 py-1 text-xs">
              View Details
            </Link>
          )
        }
        return (
          <div className="flex justify-end gap-1.5">
            {po.status === 'ACKNOWLEDGED' && (
              <button
                onClick={() => openUpdateModal(po, 'PREPARING')}
                className="btn-secondary px-2.5 py-1 text-xs"
              >
                <Package className="mr-1 h-3.5 w-3.5" /> Preparing
              </button>
            )}
            {(po.status === 'ACKNOWLEDGED' || po.status === 'PREPARING') && (
              <button
                onClick={() => openUpdateModal(po, 'DISPATCHED')}
                className="btn-primary px-2.5 py-1 text-xs"
              >
                <Truck className="mr-1 h-3.5 w-3.5" /> Dispatch
              </button>
            )}
            {(po.status === 'DISPATCHED' || po.status === 'IN_TRANSIT' || po.status === 'PARTIALLY_DELIVERED') && (
              <button
                onClick={() => openUpdateModal(po, 'DELIVERED')}
                className="btn-primary bg-emerald-600 px-2.5 py-1 text-xs hover:bg-emerald-700"
              >
                <CheckCircle2 className="mr-1 h-3.5 w-3.5" /> Delivered
              </button>
            )}
            <button
              onClick={() => openUpdateModal(po)}
              className="btn-ghost px-2.5 py-1 text-xs"
            >
              Update
            </button>
          </div>
        )
      },
    },
  ]

  return (
    <>
      <PageHeader
        title="Delivery & Shipment Management"
        subtitle="Provide dispatch dates, shipment tracking references, estimated delivery dates and delivery confirmations."
      />
      {notice && <Alert tone="success" className="mb-4">{notice}</Alert>}
      {error && <Alert tone="error" className="mb-4">{error}</Alert>}

      <Card flush>
        <div className="flex flex-wrap items-center gap-3 border-b border-navy-100 p-4">
          <span className="text-sm font-medium text-navy-600">Fulfilment Queue:</span>
          {[
            { label: 'All Orders', value: '' },
            { label: 'Awaiting Dispatch', value: 'AWAITING_DISPATCH' },
            { label: 'In Transit', value: 'IN_TRANSIT' },
            { label: 'Overdue', value: 'OVERDUE' },
            { label: 'Delivered', value: 'DELIVERED' },
          ].map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => {
                setFilterStage(tab.value)
                setPage(0)
              }}
              className={
                filterStage === tab.value
                  ? 'btn-primary px-3 py-1.5 text-xs'
                  : 'btn-secondary px-3 py-1.5 text-xs'
              }
            >
              {tab.label}
            </button>
          ))}
        </div>

        <DataTable
          columns={columns}
          rows={data?.content}
          loading={loading}
          rowKey={(po) => po.id}
          empty={<EmptyState title="No orders in this delivery queue" />}
        />
        <Pagination page={data} onChange={setPage} />
      </Card>

      <Modal
        open={selectedOrder !== null}
        onClose={() => setSelectedOrder(null)}
        title={`Update Delivery - ${selectedOrder?.poNumber ?? ''}`}
        footer={
          <>
            <button type="button" onClick={() => setSelectedOrder(null)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" form="quick-delivery-form" disabled={saving} className="btn-primary">
              {saving ? <><Spinner /> Saving...</> : 'Save Update'}
            </button>
          </>
        }
      >
        <form id="quick-delivery-form" onSubmit={handleSaveUpdate} className="space-y-4">
          <FormField label="Delivery Status" htmlFor="qStatus">
            <select
              id="qStatus"
              className="input"
              value={status}
              onChange={(e) => setStatus(e.target.value as PurchaseOrderStatus)}
            >
              {DELIVERY_STAGES.map((s) => (
                <option key={s} value={s}>{humanize(s)}</option>
              ))}
            </select>
          </FormField>

          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Dispatch Date" htmlFor="qDispatch">
              <input
                id="qDispatch"
                type="date"
                className="input"
                value={dispatchDate}
                onChange={(e) => setDispatchDate(e.target.value)}
              />
            </FormField>
            <FormField label="Estimated Delivery Date" htmlFor="qEta">
              <input
                id="qEta"
                type="date"
                className="input"
                value={estimatedDeliveryDate}
                onChange={(e) => setEstimatedDeliveryDate(e.target.value)}
              />
            </FormField>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Tracking / Shipment Reference" htmlFor="qTracking">
              <input
                id="qTracking"
                className="input"
                maxLength={120}
                placeholder="e.g. TRK-98451200"
                value={trackingNumber}
                onChange={(e) => setTrackingNumber(e.target.value)}
              />
            </FormField>
            <FormField label="Carrier" htmlFor="qCarrier">
              <input
                id="qCarrier"
                className="input"
                maxLength={120}
                placeholder="e.g. FedEx / DHL"
                value={carrier}
                onChange={(e) => setCarrier(e.target.value)}
              />
            </FormField>
          </div>

          <FormField label="Delivery Notes" htmlFor="qNotes">
            <textarea
              id="qNotes"
              className="input min-h-[80px]"
              maxLength={1000}
              placeholder="Shipment notes, transit checkpoint or proof-of-delivery remarks..."
              value={deliveryNotes}
              onChange={(e) => setDeliveryNotes(e.target.value)}
            />
          </FormField>

          {formError && <Alert tone="error">{formError}</Alert>}
        </form>
      </Modal>
    </>
  )
}

