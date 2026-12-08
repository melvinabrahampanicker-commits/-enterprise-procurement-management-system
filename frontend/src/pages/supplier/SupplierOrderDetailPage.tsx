import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  Clock,
  MapPin,
  Package,
  Truck,
  XCircle,
} from 'lucide-react'
import { supplierApi } from '../../api/endpoints'
import { toApiError } from '../../api/client'
import {
  Alert,
  Card,
  FormField,
  Modal,
  PageLoader,
  Spinner,
  StatusBadge,
} from '../../components/ui'
import { dateOnly, dateTime, humanize, money } from '../../utils/format'
import type { PurchaseOrder, PurchaseOrderStatus } from '../../types'

const DELIVERY_STAGE_OPTIONS: PurchaseOrderStatus[] = [
  'PREPARING',
  'DISPATCHED',
  'IN_TRANSIT',
  'PARTIALLY_DELIVERED',
  'DELIVERED',
]

export default function SupplierOrderDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [po, setPo] = useState<PurchaseOrder | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  // Active modal
  const [modal, setModal] = useState<'acknowledge' | 'decline' | 'dispatch' | 'delivery' | 'confirm' | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  // Acknowledge form
  const [ackEta, setAckEta] = useState('')
  const [ackRemarks, setAckRemarks] = useState('')

  // Decline form
  const [declineReason, setDeclineReason] = useState('')

  // Dispatch / Delivery form
  const [deliveryStatus, setDeliveryStatus] = useState<PurchaseOrderStatus>('PREPARING')
  const [dispatchDate, setDispatchDate] = useState('')
  const [estimatedDeliveryDate, setEstimatedDeliveryDate] = useState('')
  const [trackingNumber, setTrackingNumber] = useState('')
  const [carrier, setCarrier] = useState('')
  const [deliveryNotes, setDeliveryNotes] = useState('')

  const reload = () => {
    if (!id) return
    setLoading(true)
    supplierApi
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

  const openAcknowledgeModal = () => {
    setAckEta(po?.expectedDelivery ?? '')
    setAckRemarks('')
    setActionError(null)
    setModal('acknowledge')
  }

  const openDeclineModal = () => {
    setDeclineReason('')
    setActionError(null)
    setModal('decline')
  }

  const openDispatchModal = () => {
    setDispatchDate(po?.dispatchDate ?? new Date().toISOString().slice(0, 10))
    setEstimatedDeliveryDate(po?.estimatedDeliveryDate ?? po?.expectedDelivery ?? '')
    setTrackingNumber(po?.trackingNumber ?? '')
    setCarrier(po?.carrier ?? '')
    setDeliveryNotes(po?.deliveryNotes ?? '')
    setActionError(null)
    setModal('dispatch')
  }

  const openDeliveryUpdateModal = (defaultStatus?: PurchaseOrderStatus) => {
    const nextDefault =
      defaultStatus ??
      (po?.status === 'ACKNOWLEDGED'
        ? 'PREPARING'
        : po?.status === 'PREPARING'
          ? 'DISPATCHED'
          : po?.status === 'DISPATCHED'
            ? 'IN_TRANSIT'
            : 'DELIVERED')
    setDeliveryStatus(nextDefault)
    setDispatchDate(po?.dispatchDate ?? '')
    setEstimatedDeliveryDate(po?.estimatedDeliveryDate ?? po?.expectedDelivery ?? '')
    setTrackingNumber(po?.trackingNumber ?? '')
    setCarrier(po?.carrier ?? '')
    setDeliveryNotes(po?.deliveryNotes ?? '')
    setActionError(null)
    setModal('delivery')
  }

  const openConfirmDeliveryModal = () => {
    setDeliveryNotes('')
    setActionError(null)
    setModal('confirm')
  }

  const handleAcknowledge = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!po) return
    setSubmitting(true)
    setActionError(null)
    try {
      const updated = await supplierApi.acknowledge(po.id, {
        estimatedDeliveryDate: ackEta || null,
        remarks: ackRemarks.trim() || undefined,
      })
      setPo(updated)
      setModal(null)
      setNotice(`Purchase Order ${po.poNumber} has been acknowledged.`)
    } catch (err) {
      setActionError(toApiError(err).message)
    } finally {
      setSubmitting(false)
    }
  }

  const handleDecline = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!po) return
    if (!declineReason.trim()) {
      setActionError('Please provide a reason for declining this order.')
      return
    }
    setSubmitting(true)
    setActionError(null)
    try {
      const updated = await supplierApi.decline(po.id, { reason: declineReason.trim() })
      setPo(updated)
      setModal(null)
      setNotice(`Purchase Order ${po.poNumber} has been declined.`)
    } catch (err) {
      setActionError(toApiError(err).message)
    } finally {
      setSubmitting(false)
    }
  }

  const handleDispatch = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!po) return
    if (!trackingNumber.trim()) {
      setActionError('A shipment or tracking reference is required.')
      return
    }
    setSubmitting(true)
    setActionError(null)
    try {
      const updated = await supplierApi.dispatch(po.id, {
        dispatchDate: dispatchDate || null,
        estimatedDeliveryDate: estimatedDeliveryDate || null,
        trackingNumber: trackingNumber.trim(),
        carrier: carrier.trim() || null,
        deliveryNotes: deliveryNotes.trim() || null,
      })
      setPo(updated)
      setModal(null)
      setNotice(`Order ${po.poNumber} marked as dispatched.`)
    } catch (err) {
      setActionError(toApiError(err).message)
    } finally {
      setSubmitting(false)
    }
  }

  const handleDeliveryUpdate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!po) return
    setSubmitting(true)
    setActionError(null)
    try {
      const updated = await supplierApi.deliveryUpdate(po.id, {
        status: deliveryStatus,
        dispatchDate: dispatchDate || null,
        estimatedDeliveryDate: estimatedDeliveryDate || null,
        trackingNumber: trackingNumber.trim() || null,
        carrier: carrier.trim() || null,
        deliveryNotes: deliveryNotes.trim() || null,
      })
      setPo(updated)
      setModal(null)
      setNotice(`Delivery status updated to ${humanize(deliveryStatus)}.`)
    } catch (err) {
      setActionError(toApiError(err).message)
    } finally {
      setSubmitting(false)
    }
  }

  const handleConfirmDelivery = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!po) return
    setSubmitting(true)
    setActionError(null)
    try {
      const updated = await supplierApi.confirmDelivery(po.id, {
        deliveryNotes: deliveryNotes.trim() || null,
      })
      setPo(updated)
      setModal(null)
      setNotice(`Delivery confirmed for ${po.poNumber}.`)
    } catch (err) {
      setActionError(toApiError(err).message)
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <PageLoader />
  if (error || !po) {
    return (
      <div className="space-y-4">
        <Link to="/supplier/orders" className="btn-secondary inline-flex">
          <ArrowLeft className="h-4 w-4" /> Back to Purchase Orders
        </Link>
        <Alert tone="error">{error || 'Purchase order not found.'}</Alert>
      </div>
    )
  }

  const canAcknowledgeOrDecline = po.status === 'ISSUED'
  const canDispatch = po.status === 'ACKNOWLEDGED' || po.status === 'PREPARING'
  const canUpdateDelivery =
    po.status === 'ACKNOWLEDGED' ||
    po.status === 'PREPARING' ||
    po.status === 'DISPATCHED' ||
    po.status === 'IN_TRANSIT' ||
    po.status === 'PARTIALLY_DELIVERED'
  const canConfirmDelivery =
    po.status === 'ACKNOWLEDGED' ||
    po.status === 'PREPARING' ||
    po.status === 'DISPATCHED' ||
    po.status === 'IN_TRANSIT' ||
    po.status === 'PARTIALLY_DELIVERED'

  return (
    <div className="space-y-6">
      {/* Header & Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/supplier/orders')}
            className="btn-secondary px-2.5 py-1.5"
            aria-label="Go back"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-tight text-navy-900">{po.poNumber}</h1>
              <StatusBadge status={po.status} />
              {po.overdue && (
                <span className="inline-flex items-center gap-1 rounded bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">
                  <AlertTriangle className="h-3.5 w-3.5" /> Overdue
                </span>
              )}
            </div>
            <p className="text-sm text-navy-500">
              Issued on {dateTime(po.createdAt)} - Requisition Ref: {po.requisitionReference}
            </p>
          </div>
        </div>

        {/* Contextual Supplier Actions */}
        <div className="flex flex-wrap items-center gap-2">
          {canAcknowledgeOrDecline && (
            <>
              <button
                onClick={openAcknowledgeModal}
                className="btn-primary bg-emerald-600 hover:bg-emerald-700"
              >
                <CheckCircle2 className="h-4 w-4" /> Acknowledge Order
              </button>
              <button onClick={openDeclineModal} className="btn-danger">
                <XCircle className="h-4 w-4" /> Decline Order
              </button>
            </>
          )}

          {po.status === 'ACKNOWLEDGED' && (
            <button
              onClick={() => openDeliveryUpdateModal('PREPARING')}
              className="btn-secondary"
            >
              <Package className="h-4 w-4" /> Mark as Preparing
            </button>
          )}

          {canDispatch && (
            <button onClick={openDispatchModal} className="btn-primary">
              <Truck className="h-4 w-4" /> Dispatch Shipment
            </button>
          )}

          {canUpdateDelivery && (
            <button
              onClick={() => openDeliveryUpdateModal()}
              className="btn-secondary"
            >
              Update Delivery Progress
            </button>
          )}

          {canConfirmDelivery && (
            <button
              onClick={openConfirmDeliveryModal}
              className="btn-primary bg-emerald-600 hover:bg-emerald-700"
            >
              <CheckCircle2 className="h-4 w-4" /> Confirm Delivered
            </button>
          )}
        </div>
      </div>

      {notice && <Alert tone="success">{notice}</Alert>}
      {po.status === 'DECLINED' && po.declineReason && (
        <Alert tone="error">
          <strong>Order Declined:</strong> {po.declineReason}
        </Alert>
      )}

      {/* Top KPI / Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card p-4">
          <p className="text-xs font-medium uppercase text-navy-400">Total Order Amount</p>
          <p className="mt-1 text-2xl font-bold text-navy-900">{money(po.totalAmount, po.currency)}</p>
          <p className="mt-0.5 text-xs text-navy-500">{po.items.length} line item(s)</p>
        </div>

        <div className="card p-4">
          <p className="text-xs font-medium uppercase text-navy-400">Expected Delivery Date</p>
          <p className="mt-1 text-lg font-semibold text-navy-800">{dateOnly(po.expectedDelivery)}</p>
          <p className="mt-0.5 text-xs text-navy-500">
            Est. Delivery: {dateOnly(po.estimatedDeliveryDate)}
          </p>
        </div>

        <div className="card p-4">
          <p className="text-xs font-medium uppercase text-navy-400">Issuing Organization</p>
          <p className="mt-1 text-lg font-semibold text-navy-800">ProcureHub Enterprise</p>
          <p className="mt-0.5 text-xs text-navy-500">
            Dept: {po.departmentName ?? 'Corporate Procurement'}
          </p>
        </div>

        <div className="card p-4">
          <p className="text-xs font-medium uppercase text-navy-400">Procurement Contact</p>
          <p className="mt-1 text-lg font-semibold text-navy-800">{po.createdByName}</p>
          <p className="mt-0.5 truncate text-xs text-navy-500">{po.createdByEmail ?? '-'}</p>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Line Items (Read-Only for Supplier) */}
          <Card title="Purchase Order Items" flush>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-navy-100">
                <thead className="bg-navy-50/70">
                  <tr>
                    <th scope="col" className="th">Item Description</th>
                    <th scope="col" className="th text-right">Quantity</th>
                    <th scope="col" className="th text-right">Agreed Unit Price</th>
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
                    <td colSpan={3} className="px-4 py-3 text-right text-sm text-navy-800">Total Order Amount:</td>
                    <td className="px-4 py-3 text-right text-base text-navy-900">{money(po.totalAmount, po.currency)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </Card>

          {/* Delivery & Shipment Details */}
          <div className="grid gap-6 sm:grid-cols-2">
            <Card title="Delivery Destination & Instructions">
              <div className="space-y-3 text-sm">
                <div className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-navy-400">Delivery Address</p>
                    <p className="mt-0.5 text-navy-800">
                      {po.deliveryAddress || 'ProcureHub Corporate Receiving Dock'}
                    </p>
                  </div>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-navy-400">Delivery Instructions</p>
                  <p className="mt-0.5 text-navy-700">
                    {po.deliveryInstructions || 'Standard receiving hours (09:00 - 17:00). Reference PO number on packing slip.'}
                  </p>
                </div>
                <div className="border-t border-navy-100 pt-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-navy-400">Supplier Company</p>
                  <p className="mt-0.5 font-medium text-navy-900">{po.supplierName}</p>
                  {po.supplierContactEmail && (
                    <p className="text-xs text-navy-500">{po.supplierContactEmail} {po.supplierContactPhone ? `• ${po.supplierContactPhone}` : ''}</p>
                  )}
                </div>
              </div>
            </Card>

            <Card title="Shipment & Tracking Status">
              <div className="space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-navy-500">Current Status:</span>
                  <StatusBadge status={po.status} />
                </div>
                <div className="flex justify-between">
                  <span className="text-navy-500">Acknowledged At:</span>
                  <span className="font-medium text-navy-800">{dateTime(po.acknowledgedAt)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-navy-500">Dispatch Date:</span>
                  <span className="font-medium text-navy-800">{dateOnly(po.dispatchDate)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-navy-500">Estimated Delivery:</span>
                  <span className="font-medium text-navy-800">{dateOnly(po.estimatedDeliveryDate)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-navy-500">Carrier / Courier:</span>
                  <span className="font-medium text-navy-800">{po.carrier || '-'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-navy-500">Tracking Reference:</span>
                  <span className="font-mono text-xs font-semibold text-navy-900">{po.trackingNumber || '-'}</span>
                </div>
                {po.deliveredAt && (
                  <div className="flex justify-between">
                    <span className="text-navy-500">Delivered At:</span>
                    <span className="font-medium text-emerald-700">{dateTime(po.deliveredAt)}</span>
                  </div>
                )}
                {po.deliveryNotes && (
                  <div className="border-t border-navy-100 pt-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-navy-400">Latest Delivery Notes</p>
                    <p className="mt-1 rounded bg-navy-50 p-2 text-xs text-navy-700">{po.deliveryNotes}</p>
                  </div>
                )}
              </div>
            </Card>
          </div>
        </div>

        {/* Order & Delivery Status History Timeline */}
        <div>
          <Card title="Order & Delivery History">
            {!po.history || po.history.length === 0 ? (
              <div className="py-6 text-center text-sm text-navy-500">
                <Clock className="mx-auto mb-2 h-6 w-6 text-navy-300" />
                No status updates recorded yet.
              </div>
            ) : (
              <ol className="relative ml-2 space-y-4 border-l-2 border-navy-100 pl-4">
                {po.history.map((h) => (
                  <li key={h.id} className="relative">
                    <span className="absolute -left-[25px] flex h-5 w-5 items-center justify-center rounded-full bg-brand-600 text-white ring-4 ring-white">
                      <Building2 className="h-3 w-3" />
                    </span>
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <StatusBadge status={h.newStatus} />
                        <span className="text-[11px] text-navy-400">{dateTime(h.createdAt)}</span>
                      </div>
                      <p className="mt-1 text-xs font-semibold text-navy-800">
                        {h.previousStatus ? `${humanize(h.previousStatus)} → ${humanize(h.newStatus)}` : humanize(h.newStatus)}
                      </p>
                      <p className="text-xs text-navy-500">By {h.actorName ?? 'System'}</p>
                      {h.trackingNumber && (
                        <p className="mt-0.5 font-mono text-[11px] text-navy-600">Tracking: {h.trackingNumber}</p>
                      )}
                      {h.remarks && (
                        <p className="mt-1 rounded bg-navy-50 p-2 text-xs text-navy-700">{h.remarks}</p>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>
      </div>

      {/* Modal: Acknowledge Order */}
      <Modal
        open={modal === 'acknowledge'}
        onClose={() => setModal(null)}
        title={`Acknowledge Purchase Order ${po.poNumber}`}
        footer={
          <>
            <button type="button" onClick={() => setModal(null)} className="btn-secondary">Cancel</button>
            <button type="submit" form="ack-form" disabled={submitting} className="btn-primary bg-emerald-600 hover:bg-emerald-700">
              {submitting ? <><Spinner /> Confirming...</> : 'Confirm Acknowledgement'}
            </button>
          </>
        }
      >
        <form id="ack-form" onSubmit={handleAcknowledge} className="space-y-4">
          <p className="text-sm text-navy-600">
            Confirm that your company accepts purchase order <strong>{po.poNumber}</strong> for{' '}
            <strong>{money(po.totalAmount, po.currency)}</strong>.
          </p>
          <FormField label="Estimated Delivery Date" htmlFor="ackEta">
            <input
              id="ackEta"
              type="date"
              className="input"
              value={ackEta}
              onChange={(e) => setAckEta(e.target.value)}
            />
          </FormField>
          <FormField label="Acknowledgement Notes (Optional)" htmlFor="ackRemarks">
            <textarea
              id="ackRemarks"
              className="input min-h-[80px]"
              maxLength={1000}
              placeholder="Optional fulfilment notes or order confirmation reference..."
              value={ackRemarks}
              onChange={(e) => setAckRemarks(e.target.value)}
            />
          </FormField>
          {actionError && <Alert tone="error">{actionError}</Alert>}
        </form>
      </Modal>

      {/* Modal: Decline Order */}
      <Modal
        open={modal === 'decline'}
        onClose={() => setModal(null)}
        title={`Decline Purchase Order ${po.poNumber}`}
        footer={
          <>
            <button type="button" onClick={() => setModal(null)} className="btn-secondary">Cancel</button>
            <button type="submit" form="decline-form" disabled={submitting} className="btn-danger">
              {submitting ? <><Spinner /> Declining...</> : 'Decline Order'}
            </button>
          </>
        }
      >
        <form id="decline-form" onSubmit={handleDecline} className="space-y-4">
          <p className="text-sm text-navy-600">
            Provide a clear reason for declining <strong>{po.poNumber}</strong>. The Procurement Officer will be notified via the order activity log.
          </p>
          <FormField label="Reason for Declining (Required)" htmlFor="declineReason">
            <textarea
              id="declineReason"
              className="input min-h-[96px]"
              required
              maxLength={1000}
              placeholder="Explain stock unavailability, lead-time constraints or pricing discrepancy..."
              value={declineReason}
              onChange={(e) => setDeclineReason(e.target.value)}
            />
          </FormField>
          {actionError && <Alert tone="error">{actionError}</Alert>}
        </form>
      </Modal>

      {/* Modal: Dispatch Order */}
      <Modal
        open={modal === 'dispatch'}
        onClose={() => setModal(null)}
        title={`Dispatch Shipment for ${po.poNumber}`}
        footer={
          <>
            <button type="button" onClick={() => setModal(null)} className="btn-secondary">Cancel</button>
            <button type="submit" form="dispatch-form" disabled={submitting} className="btn-primary">
              {submitting ? <><Spinner /> Saving...</> : 'Mark as Dispatched'}
            </button>
          </>
        }
      >
        <form id="dispatch-form" onSubmit={handleDispatch} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Dispatch Date" htmlFor="dispDate">
              <input
                id="dispDate"
                type="date"
                className="input"
                value={dispatchDate}
                onChange={(e) => setDispatchDate(e.target.value)}
              />
            </FormField>
            <FormField label="Estimated Delivery Date" htmlFor="dispEta">
              <input
                id="dispEta"
                type="date"
                className="input"
                value={estimatedDeliveryDate}
                onChange={(e) => setEstimatedDeliveryDate(e.target.value)}
              />
            </FormField>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Shipment / Tracking Reference" htmlFor="dispTrack">
              <input
                id="dispTrack"
                className="input"
                required
                maxLength={120}
                placeholder="e.g. TRK-98451200"
                value={trackingNumber}
                onChange={(e) => setTrackingNumber(e.target.value)}
              />
            </FormField>
            <FormField label="Carrier / Logistics Partner" htmlFor="dispCarrier">
              <input
                id="dispCarrier"
                className="input"
                maxLength={120}
                placeholder="e.g. FedEx Freight / DHL"
                value={carrier}
                onChange={(e) => setCarrier(e.target.value)}
              />
            </FormField>
          </div>
          <FormField label="Delivery Notes" htmlFor="dispNotes">
            <textarea
              id="dispNotes"
              className="input min-h-[80px]"
              maxLength={1000}
              placeholder="Handling instructions, pallet count or dispatch remarks..."
              value={deliveryNotes}
              onChange={(e) => setDeliveryNotes(e.target.value)}
            />
          </FormField>
          {actionError && <Alert tone="error">{actionError}</Alert>}
        </form>
      </Modal>

      {/* Modal: Update Delivery Progress */}
      <Modal
        open={modal === 'delivery'}
        onClose={() => setModal(null)}
        title={`Update Delivery Progress - ${po.poNumber}`}
        footer={
          <>
            <button type="button" onClick={() => setModal(null)} className="btn-secondary">Cancel</button>
            <button type="submit" form="delivery-form" disabled={submitting} className="btn-primary">
              {submitting ? <><Spinner /> Saving...</> : 'Save Delivery Update'}
            </button>
          </>
        }
      >
        <form id="delivery-form" onSubmit={handleDeliveryUpdate} className="space-y-4">
          <FormField label="Delivery Stage" htmlFor="delivStage">
            <select
              id="delivStage"
              className="input"
              value={deliveryStatus}
              onChange={(e) => setDeliveryStatus(e.target.value as PurchaseOrderStatus)}
            >
              {DELIVERY_STAGE_OPTIONS.map((st) => (
                <option key={st} value={st}>{humanize(st)}</option>
              ))}
            </select>
          </FormField>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Dispatch Date" htmlFor="updDispDate">
              <input
                id="updDispDate"
                type="date"
                className="input"
                value={dispatchDate}
                onChange={(e) => setDispatchDate(e.target.value)}
              />
            </FormField>
            <FormField label="Estimated Delivery Date" htmlFor="updEta">
              <input
                id="updEta"
                type="date"
                className="input"
                value={estimatedDeliveryDate}
                onChange={(e) => setEstimatedDeliveryDate(e.target.value)}
              />
            </FormField>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Shipment / Tracking Reference" htmlFor="updTrack">
              <input
                id="updTrack"
                className="input"
                maxLength={120}
                placeholder="e.g. TRK-98451200"
                value={trackingNumber}
                onChange={(e) => setTrackingNumber(e.target.value)}
              />
            </FormField>
            <FormField label="Carrier" htmlFor="updCarrier">
              <input
                id="updCarrier"
                className="input"
                maxLength={120}
                placeholder="e.g. UPS / DHL"
                value={carrier}
                onChange={(e) => setCarrier(e.target.value)}
              />
            </FormField>
          </div>
          <FormField label="Delivery Notes / Remarks" htmlFor="updNotes">
            <textarea
              id="updNotes"
              className="input min-h-[80px]"
              maxLength={1000}
              placeholder="Provide status details, transit checkpoint or delivery notes..."
              value={deliveryNotes}
              onChange={(e) => setDeliveryNotes(e.target.value)}
            />
          </FormField>
          {actionError && <Alert tone="error">{actionError}</Alert>}
        </form>
      </Modal>

      {/* Modal: Confirm Final Delivery */}
      <Modal
        open={modal === 'confirm'}
        onClose={() => setModal(null)}
        title={`Confirm Delivery for ${po.poNumber}`}
        footer={
          <>
            <button type="button" onClick={() => setModal(null)} className="btn-secondary">Cancel</button>
            <button type="submit" form="confirm-form" disabled={submitting} className="btn-primary bg-emerald-600 hover:bg-emerald-700">
              {submitting ? <><Spinner /> Confirming...</> : 'Mark as Delivered'}
            </button>
          </>
        }
      >
        <form id="confirm-form" onSubmit={handleConfirmDelivery} className="space-y-4">
          <p className="text-sm text-navy-600">
            Confirm that all items in <strong>{po.poNumber}</strong> have been delivered to the destination address.
          </p>
          <FormField label="Delivery Confirmation Notes (Optional)" htmlFor="confNotes">
            <textarea
              id="confNotes"
              className="input min-h-[80px]"
              maxLength={1000}
              placeholder="Signed by receiving dock, POD reference or delivery remarks..."
              value={deliveryNotes}
              onChange={(e) => setDeliveryNotes(e.target.value)}
            />
          </FormField>
          {actionError && <Alert tone="error">{actionError}</Alert>}
        </form>
      </Modal>
    </div>
  )
}

