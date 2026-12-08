import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Plus, Save, Trash2 } from 'lucide-react'
import { requisitionApi } from '../../api/endpoints'
import { toApiError } from '../../api/client'
import { Alert, Card, FormField, PageHeader, PageLoader, Spinner } from '../../components/ui'
import { money } from '../../utils/format'

interface Row { description: string; quantity: string; unitPrice: string }
const emptyRow = (): Row => ({ description: '', quantity: '1', unitPrice: '' })

export default function RequisitionFormPage() {
  const { id } = useParams()
  const editing = !!id
  const navigate = useNavigate()
  const [title, setTitle] = useState('')
  const [justification, setJustification] = useState('')
  const [rows, setRows] = useState<Row[]>([emptyRow()])
  const [loading, setLoading] = useState(editing)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [submitted, setSubmitted] = useState(false)

  useEffect(() => {
    if (!id) return
    requisitionApi.get(id)
      .then((r) => {
        if (!r.actions.canEdit) { setError('This requisition can no longer be edited.'); return }
        setTitle(r.title)
        setJustification(r.justification ?? '')
        setRows(r.items.map((i) => ({ description: i.description, quantity: String(i.quantity), unitPrice: String(i.unitPrice) })))
      })
      .catch((e) => setError(toApiError(e).message))
      .finally(() => setLoading(false))
  }, [id])

  const total = useMemo(() => rows.reduce((s, r) => s + (Number(r.quantity) || 0) * (Number(r.unitPrice) || 0), 0), [rows])
  const update = (i: number, patch: Partial<Row>) => setRows((rs) => rs.map((r, idx) => (idx === i ? { ...r, ...patch } : r)))

  const rowInvalid = (r: Row) => !r.description.trim() || !(Number(r.quantity) > 0) || r.unitPrice === '' || Number(r.unitPrice) < 0
  const invalid = !title.trim() || rows.length === 0 || rows.some(rowInvalid)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setSubmitted(true)
    setError(null)
    setFieldErrors({})
    if (invalid) return
    const body = {
      title: title.trim(),
      justification: justification.trim() || undefined,
      items: rows.map((r) => ({ description: r.description.trim(), quantity: Number(r.quantity), unitPrice: Number(r.unitPrice) })),
    }
    setSaving(true)
    try {
      const saved = editing ? await requisitionApi.update(Number(id), body) : await requisitionApi.create(body)
      navigate(`/requester/requisitions/${saved.id}`, { replace: true, state: { notice: 'Draft saved. Review it and submit for approval when ready.' } })
    } catch (err) {
      const apiErr = toApiError(err)
      setError(apiErr.message)
      setFieldErrors(apiErr.fieldErrors ?? {})
      setSaving(false)
    }
  }

  if (loading) return <PageLoader />

  return (
    <>
      <PageHeader title={editing ? 'Edit requisition' : 'Create requisition'}
        subtitle="Save as a draft first; you choose the reviewers when you submit." />
      {error && <Alert tone="error" className="mb-4">{error}</Alert>}
      <form onSubmit={onSubmit} noValidate className="space-y-6">
        <Card title="Request details">
          <div className="grid gap-4">
            <FormField label="Title" htmlFor="title" error={submitted && !title.trim() ? 'Title is required.' : fieldErrors.title}>
              <input id="title" className="input" maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Laptops for new engineering hires" />
            </FormField>
            <FormField label="Business justification" htmlFor="justification" hint="Explain why this purchase is needed (optional but recommended).">
              <textarea id="justification" className="input min-h-[96px]" maxLength={2000} value={justification} onChange={(e) => setJustification(e.target.value)} />
            </FormField>
          </div>
        </Card>

        <Card title="Line items" actions={<button type="button" className="btn-secondary px-3 py-1.5" onClick={() => setRows((r) => [...r, emptyRow()])}><Plus className="h-4 w-4" aria-hidden />Add item</button>}>
          <div className="space-y-3">
            <div className="hidden grid-cols-12 gap-3 text-xs font-semibold uppercase tracking-wide text-navy-500 md:grid">
              <span className="col-span-6">Description</span><span className="col-span-2">Quantity</span><span className="col-span-2">Unit price (USD)</span><span className="col-span-2 text-right">Line total</span>
            </div>
            {rows.map((r, i) => (
              <div key={i} className="grid grid-cols-12 items-start gap-3 rounded-lg border border-navy-100 p-3 md:border-0 md:p-0">
                <div className="col-span-12 md:col-span-6">
                  <input aria-label={`Item ${i + 1} description`} className="input" maxLength={300} placeholder="Item description" value={r.description} onChange={(e) => update(i, { description: e.target.value })} />
                  {submitted && !r.description.trim() && <p className="mt-1 text-xs font-medium text-red-600">Description is required.</p>}
                </div>
                <div className="col-span-6 md:col-span-2">
                  <input aria-label={`Item ${i + 1} quantity`} type="number" min="0.01" step="0.01" className="input" value={r.quantity} onChange={(e) => update(i, { quantity: e.target.value })} />
                  {submitted && !(Number(r.quantity) > 0) && <p className="mt-1 text-xs font-medium text-red-600">Must be above 0.</p>}
                </div>
                <div className="col-span-6 md:col-span-2">
                  <input aria-label={`Item ${i + 1} unit price`} type="number" min="0" step="0.01" className="input" value={r.unitPrice} onChange={(e) => update(i, { unitPrice: e.target.value })} />
                  {submitted && (r.unitPrice === '' || Number(r.unitPrice) < 0) && <p className="mt-1 text-xs font-medium text-red-600">Enter a price.</p>}
                </div>
                <div className="col-span-10 flex items-center justify-end py-2 text-sm font-semibold md:col-span-1">{money((Number(r.quantity) || 0) * (Number(r.unitPrice) || 0))}</div>
                <div className="col-span-2 flex justify-end md:col-span-1">
                  <button type="button" className="btn-ghost px-2 py-2 text-red-600 hover:bg-red-50" aria-label={`Remove item ${i + 1}`} disabled={rows.length === 1} onClick={() => setRows((rs) => rs.filter((_, idx) => idx !== i))}><Trash2 className="h-4 w-4" /></button>
                </div>
              </div>
            ))}
            {fieldErrors.items && <p className="text-xs font-medium text-red-600">{fieldErrors.items}</p>}
          </div>
          <div className="mt-4 flex justify-end border-t border-navy-100 pt-4 text-lg font-bold text-navy-900">Estimated total: <span className="ml-3">{money(total)}</span></div>
        </Card>

        <div className="flex justify-end gap-3">
          <Link to={editing ? `/requester/requisitions/${id}` : '/requester/requisitions'} className="btn-secondary">Cancel</Link>
          <button type="submit" className="btn-primary" disabled={saving}>{saving ? <><Spinner /> Saving...</> : <><Save className="h-4 w-4" aria-hidden />Save draft</>}</button>
        </div>
      </form>
    </>
  )
}
