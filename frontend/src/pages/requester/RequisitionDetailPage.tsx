import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Edit3,
  FileCheck2,
  Send,
  ShoppingCart,
  XCircle,
} from 'lucide-react'
import { approvalApi, orgApi, procurementApi, requisitionApi, userApi } from '../../api/endpoints'
import { toApiError } from '../../api/client'
import { useAuth } from '../../auth/AuthContext'
import { Alert, Card, FormField, Modal, PageLoader, Spinner, StatusBadge } from '../../components/ui'
import { dateOnly, dateTime, humanize, money } from '../../utils/format'
import type { Policy, Requisition, Reviewer, Supplier } from '../../types'

export default function RequisitionDetailPage() {
  const { id } = useParams<{ id: string }>()
  const location = useLocation()
  const navigate = useNavigate()
  const { hasRole } = useAuth()

  const [req, setReq] = useState<Requisition | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>((location.state as { notice?: string })?.notice ?? null)

  // Dialogs
  const [submitModalOpen, setSubmitModalOpen] = useState(false)
  const [decisionModalOpen, setDecisionModalOpen] = useState<'manager' | 'finance' | null>(null)
  const [poModalOpen, setPoModalOpen] = useState(false)

  // Reviewers & Policy for submit
  const [approvers, setApprovers] = useState<Reviewer[]>([])
  const [financeReviewers, setFinanceReviewers] = useState<Reviewer[]>([])
  const [policy, setPolicy] = useState<Policy | null>(null)
  const [selectedApprover, setSelectedApprover] = useState<number | ''>('')
  const [selectedFinance, setSelectedFinance] = useState<number | ''>('')

  // Decision inputs
  const [decisionType, setDecisionType] = useState<'APPROVED' | 'REJECTED'>('APPROVED')
  const [decisionComment, setDecisionComment] = useState('')

  // PO inputs
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [selectedSupplier, setSelectedSupplier] = useState<number | ''>('')
  const [expectedDelivery, setExpectedDelivery] = useState('')

  // Action status
  const [acting, setActing] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  const reload = () => {
    if (!id) return
    setLoading(true)
    requisitionApi
      .get(id)
      .then((data) => {
        setReq(data)
        setError(null)
      })
      .catch((err) => setError(toApiError(err).message))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    reload()
  }, [id])

  // Load submit dependencies when opening submit modal
  const openSubmitModal = async () => {
    setActionError(null)
    setSubmitModalOpen(true)
    try {
      const [apps, fins, pol] = await Promise.all([
        userApi.reviewers('APPROVER'),
        userApi.reviewers('FINANCE_CONTROLLER'),
        orgApi.policy(),
      ])
      setApprovers(apps)
      setFinanceReviewers(fins)
      setPolicy(pol)
      if (apps.length > 0) setSelectedApprover(apps[0].id)
      if (fins.length > 0) setSelectedFinance(fins[0].id)
    } catch (e) {
      setActionError(toApiError(e).message)
    }
  }

  const handleCancel = async () => {
    if (!req || !window.confirm('Are you sure you want to cancel this requisition?')) return
    setActing(true)
    setActionError(null)
    try {
      await requisitionApi.cancel(req.id)
      setNotice('Requisition has been cancelled.')
      reload()
    } catch (e) {
      setActionError(toApiError(e).message)
    } finally {
      setActing(false)
    }
  }

  const handleSubmitRequisition = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!req || !selectedApprover) return
    setActing(true)
    setActionError(null)
    try {
      await requisitionApi.submit(req.id, {
        approverId: Number(selectedApprover),
        financeReviewerId: req.totalAmount >= (policy?.financeThreshold ?? 10000) ? Number(selectedFinance) || null : null,
      })
      setSubmitModalOpen(false)
      setNotice('Requisition submitted for approval.')
      reload()
    } catch (e) {
      setActionError(toApiError(e).message)
    } finally {
      setActing(false)
    }
  }

  const handleDecision = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!req || !decisionModalOpen) return
    if (decisionType === 'REJECTED' && !decisionComment.trim()) {
      setActionError('A comment is required when rejecting a requisition.')
      return
    }
    setActing(true)
    setActionError(null)
    try {
      await approvalApi.decide(decisionModalOpen, req.id, {
        decision: decisionType,
        comment: decisionComment.trim() || undefined,
      })
      setDecisionModalOpen(null)
      setDecisionComment('')
      setNotice(`Requisition ${decisionType.toLowerCase()} successfully.`)
      reload()
    } catch (e) {
      setActionError(toApiError(e).message)
    } finally {
      setActing(false)
    }
  }

  const openPoModal = async () => {
    setActionError(null)
    setPoModalOpen(true)
    try {
      const res = await procurementApi.suppliers({ active: true, size: 100 })
      setSuppliers(res.content)
      if (res.content.length > 0) setSelectedSupplier(res.content[0].id)
    } catch (e) {
      setActionError(toApiError(e).message)
    }
  }

  const handleCreatePo = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!req || !selectedSupplier) return
    setActing(true)
    setActionError(null)
    try {
      const po = await procurementApi.createOrder({
        requisitionId: req.id,
        supplierId: Number(selectedSupplier),
        expectedDelivery: expectedDelivery || null,
      })
      setPoModalOpen(false)
      setNotice(`Purchase Order ${po.poNumber} created successfully.`)
      reload()
    } catch (e) {
      setActionError(toApiError(e).message)
    } finally {
      setActing(false)
    }
  }

  if (loading) return <PageLoader />
  if (error || !req) {
    return (
      <div className="space-y-4">
        <Link to=".." relative="path" className="btn-secondary inline-flex">
          <ArrowLeft className="h-4 w-4" /> Back
        </Link>
        <Alert tone="error">{error || 'Requisition not found.'}</Alert>
      </div>
    )
  }

  const needsFinance = policy ? req.totalAmount >= policy.financeThreshold : req.needsFinanceReview

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(-1)} className="btn-secondary px-2.5 py-1.5" aria-label="Go back">
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold tracking-tight text-navy-900">{req.reference}</h1>
              <StatusBadge status={req.status} />
            </div>
            <p className="text-sm text-navy-500">Created by {req.requesterName} on {dateTime(req.createdAt)}</p>
          </div>
        </div>

        {/* Dynamic Contextual Action Bar */}
        <div className="flex flex-wrap items-center gap-2">
          {req.actions.canEdit && (
            <Link to={`/requester/requisitions/${req.id}/edit`} className="btn-secondary">
              <Edit3 className="h-4 w-4" /> Edit Request
            </Link>
          )}

          {req.actions.canSubmit && (
            <button onClick={openSubmitModal} className="btn-primary">
              <Send className="h-4 w-4" /> Submit for Approval
            </button>
          )}

          {req.actions.canCancel && (
            <button onClick={handleCancel} disabled={acting} className="btn-danger">
              <XCircle className="h-4 w-4" /> Cancel Request
            </button>
          )}

          {req.actions.canDecideManager && (
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setDecisionType('APPROVED')
                  setActionError(null)
                  setDecisionModalOpen('manager')
                }}
                className="btn-primary bg-emerald-600 hover:bg-emerald-700"
              >
                <CheckCircle2 className="h-4 w-4" /> Approve (Manager)
              </button>
              <button
                onClick={() => {
                  setDecisionType('REJECTED')
                  setActionError(null)
                  setDecisionModalOpen('manager')
                }}
                className="btn-danger"
              >
                <XCircle className="h-4 w-4" /> Reject
              </button>
            </div>
          )}

          {req.actions.canDecideFinance && (
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setDecisionType('APPROVED')
                  setActionError(null)
                  setDecisionModalOpen('finance')
                }}
                className="btn-primary bg-emerald-600 hover:bg-emerald-700"
              >
                <FileCheck2 className="h-4 w-4" /> Approve (Finance)
              </button>
              <button
                onClick={() => {
                  setDecisionType('REJECTED')
                  setActionError(null)
                  setDecisionModalOpen('finance')
                }}
                className="btn-danger"
              >
                <XCircle className="h-4 w-4" /> Reject
              </button>
            </div>
          )}

          {req.actions.canCreatePurchaseOrder && (
            <button onClick={openPoModal} className="btn-primary bg-brand-700 hover:bg-brand-800">
              <ShoppingCart className="h-4 w-4" /> Create Purchase Order
            </button>
          )}

          {req.purchaseOrderId && hasRole('PROCUREMENT_OFFICER') && (
            <Link to={`/procurement/orders/${req.purchaseOrderId}`} className="btn-secondary">
              <ShoppingCart className="h-4 w-4" /> View Purchase Order
            </Link>
          )}
        </div>
      </div>

      {notice && <Alert tone="success">{notice}</Alert>}
      {actionError && <Alert tone="error">{actionError}</Alert>}

      {/* Summary info cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card p-4">
          <p className="text-xs font-medium uppercase text-navy-400">Total Amount</p>
          <p className="mt-1 text-2xl font-bold text-navy-900">{money(req.totalAmount, req.currency)}</p>
          <p className="mt-0.5 text-xs text-navy-500">{req.items.length} item(s)</p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-medium uppercase text-navy-400">Department</p>
          <p className="mt-1 text-lg font-semibold text-navy-800">{req.departmentName ?? 'Unassigned'}</p>
          <p className="mt-0.5 text-xs text-navy-500">Requester: {req.requesterName}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-medium uppercase text-navy-400">Assigned Approver</p>
          <p className="mt-1 text-lg font-semibold text-navy-800">{req.approverName ?? 'None assigned'}</p>
          <p className="mt-0.5 text-xs text-navy-500">Stage 1: Manager Review</p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-medium uppercase text-navy-400">Finance Review</p>
          <p className="mt-1 text-lg font-semibold text-navy-800">
            {req.needsFinanceReview ? req.financeReviewerName ?? 'Required' : 'Not Required'}
          </p>
          <p className="mt-0.5 text-xs text-navy-500">
            {req.needsFinanceReview ? 'Stage 2: Threshold review' : 'Below finance threshold'}
          </p>
        </div>
      </div>

      {/* Details & Line Items */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card title="Request Overview">
            <div className="space-y-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-navy-400">Title</p>
                <p className="mt-1 text-base font-medium text-navy-900">{req.title}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-navy-400">Business Justification</p>
                <p className="mt-1 whitespace-pre-wrap text-sm text-navy-700">
                  {req.justification || 'No justification provided.'}
                </p>
              </div>
            </div>
          </Card>

          <Card title="Line Items" flush>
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
                  {req.items.map((item) => (
                    <tr key={item.id}>
                      <td className="td font-medium">{item.description}</td>
                      <td className="td text-right">{item.quantity}</td>
                      <td className="td text-right">{money(item.unitPrice, req.currency)}</td>
                      <td className="td text-right font-semibold">{money(item.lineTotal, req.currency)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-navy-50/60 font-semibold">
                    <td colSpan={3} className="px-4 py-3 text-right text-sm text-navy-800">Total:</td>
                    <td className="px-4 py-3 text-right text-base text-navy-900">{money(req.totalAmount, req.currency)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </Card>
        </div>

        {/* Approval Timeline Sidebar */}
        <div>
          <Card title="Approval Timeline">
            {req.approvals.length === 0 ? (
              <div className="py-6 text-center text-sm text-navy-500">
                <Clock className="mx-auto mb-2 h-6 w-6 text-navy-300" />
                {req.status === 'DRAFT'
                  ? 'Requisition is currently a draft. Submit to start the approval workflow.'
                  : 'Awaiting initial reviewer action.'}
              </div>
            ) : (
              <ol className="relative ml-2 space-y-4 border-l-2 border-navy-100 pl-4">
                {req.approvals.map((app) => (
                  <li key={app.id} className="relative">
                    <span
                      className={`absolute -left-[25px] flex h-5 w-5 items-center justify-center rounded-full ring-4 ring-white ${
                        app.decision === 'APPROVED' ? 'bg-emerald-500 text-white' : 'bg-red-500 text-white'
                      }`}
                    >
                      {app.decision === 'APPROVED' ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5" />
                      )}
                    </span>
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-navy-500">
                          {app.stage} Review
                        </span>
                        <span className="text-xs text-navy-400">{dateTime(app.decidedAt)}</span>
                      </div>
                      <p className="text-sm font-semibold text-navy-800">
                        {app.decision === 'APPROVED' ? 'Approved' : 'Rejected'} by {app.reviewerName}
                      </p>
                      {app.comment && (
                        <p className="mt-1 rounded bg-navy-50 p-2 text-xs text-navy-700">"{app.comment}"</p>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            )}

            {req.status === 'PENDING_APPROVAL' && (
              <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                <strong>Pending:</strong> Waiting for manager review ({req.approverName ?? 'Assigned approver'}).
              </div>
            )}
            {req.status === 'PENDING_FINANCE' && (
              <div className="mt-4 rounded-lg border border-orange-200 bg-orange-50 p-3 text-xs text-orange-800">
                <strong>Pending:</strong> Manager approved. Waiting for financial review ({req.financeReviewerName}).
              </div>
            )}
            {req.status === 'APPROVED' && (
              <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
                <strong>Fully Approved:</strong> Eligible for purchase order generation.
              </div>
            )}
            {req.status === 'ORDERED' && (
              <div className="mt-4 rounded-lg border border-brand-200 bg-brand-50 p-3 text-xs text-brand-800">
                <strong>Purchase Order Issued:</strong> Requisition has been ordered.
              </div>
            )}
          </Card>

          {req.purchaseOrder && (
            <Card title="Purchase Order & Delivery Progress" className="mt-6">
              <div className="space-y-2.5 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-navy-500">PO Number:</span>
                  <span className="font-semibold text-navy-900">{req.purchaseOrder.poNumber}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-navy-500">Supplier:</span>
                  <span className="font-medium text-navy-800">{req.purchaseOrder.supplierName}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-navy-500">Fulfilment Status:</span>
                  <StatusBadge status={req.purchaseOrder.status} />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-navy-500">Expected Delivery:</span>
                  <span className="font-medium text-navy-800">{dateOnly(req.purchaseOrder.expectedDelivery)}</span>
                </div>
                {req.purchaseOrder.estimatedDeliveryDate && (
                  <div className="flex items-center justify-between">
                    <span className="text-navy-500">Supplier ETA:</span>
                    <span className="font-medium text-navy-800">{dateOnly(req.purchaseOrder.estimatedDeliveryDate)}</span>
                  </div>
                )}
                {req.purchaseOrder.trackingNumber && (
                  <div className="flex items-center justify-between">
                    <span className="text-navy-500">Tracking Ref:</span>
                    <span className="font-mono text-xs font-semibold text-navy-900">{req.purchaseOrder.trackingNumber}</span>
                  </div>
                )}
              </div>
            </Card>
          )}
        </div>
      </div>

      {/* Modal: Submit for Approval */}
      <Modal
        open={submitModalOpen}
        onClose={() => setSubmitModalOpen(false)}
        title="Submit Requisition for Approval"
        footer={
          <>
            <button type="button" onClick={() => setSubmitModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" form="submit-form" disabled={acting || !selectedApprover} className="btn-primary">
              {acting ? <><Spinner /> Submitting...</> : 'Confirm Submission'}
            </button>
          </>
        }
      >
        <form id="submit-form" onSubmit={handleSubmitRequisition} className="space-y-4">
          <p className="text-sm text-navy-600">
            Select the designated reviewer. Requisitions are routed for department manager approval before moving to purchasing.
          </p>

          <FormField label="Assigned Approver (Department Manager)" htmlFor="approverSelect">
            <select
              id="approverSelect"
              className="input"
              value={selectedApprover}
              onChange={(e) => setSelectedApprover(Number(e.target.value))}
              required
            >
              {approvers.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.fullName} {a.departmentName ? `(${a.departmentName})` : ''}
                </option>
              ))}
            </select>
          </FormField>

          {needsFinance && (
            <FormField
              label="Finance Controller (Required for amounts >= threshold)"
              htmlFor="financeSelect"
              hint={`Total is ${money(req.totalAmount, req.currency)}, requiring financial review.`}
            >
              <select
                id="financeSelect"
                className="input"
                value={selectedFinance}
                onChange={(e) => setSelectedFinance(Number(e.target.value))}
                required
              >
                {financeReviewers.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.fullName} {f.departmentName ? `(${f.departmentName})` : ''}
                  </option>
                ))}
              </select>
            </FormField>
          )}

          {actionError && <Alert tone="error">{actionError}</Alert>}
        </form>
      </Modal>

      {/* Modal: Approval Decision (Manager or Finance) */}
      <Modal
        open={decisionModalOpen !== null}
        onClose={() => setDecisionModalOpen(null)}
        title={`Record ${decisionType === 'APPROVED' ? 'Approval' : 'Rejection'} (${humanize(decisionModalOpen ?? '')})`}
        footer={
          <>
            <button type="button" onClick={() => setDecisionModalOpen(null)} className="btn-secondary">
              Cancel
            </button>
            <button
              type="submit"
              form="decision-form"
              disabled={acting}
              className={decisionType === 'APPROVED' ? 'btn-primary bg-emerald-600 hover:bg-emerald-700' : 'btn-danger'}
            >
              {acting ? <><Spinner /> Saving...</> : `Confirm ${humanize(decisionType)}`}
            </button>
          </>
        }
      >
        <form id="decision-form" onSubmit={handleDecision} className="space-y-4">
          <p className="text-sm text-navy-600">
            {decisionType === 'APPROVED'
              ? 'Are you sure you want to approve this requisition? It will progress to the next workflow step.'
              : 'Please explain the reason for rejection so the requester can revise.'}
          </p>

          <FormField
            label={decisionType === 'REJECTED' ? 'Rejection Reason (Required)' : 'Comments (Optional)'}
            htmlFor="comment"
          >
            <textarea
              id="comment"
              className="input min-h-[96px]"
              maxLength={1000}
              placeholder={decisionType === 'REJECTED' ? 'Provide constructive feedback or budget restrictions...' : 'Optional review notes...'}
              value={decisionComment}
              onChange={(e) => setDecisionComment(e.target.value)}
              required={decisionType === 'REJECTED'}
            />
          </FormField>

          {actionError && <Alert tone="error">{actionError}</Alert>}
        </form>
      </Modal>

      {/* Modal: Create Purchase Order (Procurement) */}
      <Modal
        open={poModalOpen}
        onClose={() => setPoModalOpen(false)}
        title="Generate Purchase Order"
        footer={
          <>
            <button type="button" onClick={() => setPoModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" form="po-form" disabled={acting || !selectedSupplier} className="btn-primary">
              {acting ? <><Spinner /> Generating...</> : 'Issue Purchase Order'}
            </button>
          </>
        }
      >
        <form id="po-form" onSubmit={handleCreatePo} className="space-y-4">
          <p className="text-sm text-navy-600">
            Generate an official purchase order from this approved requisition. The requisition status will become <strong>ORDERED</strong>.
          </p>

          <FormField label="Select Supplier" htmlFor="supplierSelect">
            <select
              id="supplierSelect"
              className="input"
              value={selectedSupplier}
              onChange={(e) => setSelectedSupplier(Number(e.target.value))}
              required
            >
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} {s.contactEmail ? `(${s.contactEmail})` : ''}
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Expected Delivery Date" htmlFor="deliveryDate">
            <input
              id="deliveryDate"
              type="date"
              className="input"
              value={expectedDelivery}
              onChange={(e) => setExpectedDelivery(e.target.value)}
            />
          </FormField>

          {actionError && <Alert tone="error">{actionError}</Alert>}
        </form>
      </Modal>
    </div>
  )
}
