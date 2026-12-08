import { useState } from 'react'
import { Edit2, Plus, Search } from 'lucide-react'
import { procurementApi, type SupplierInput } from '../../api/endpoints'
import { toApiError } from '../../api/client'
import { useAsync, useDebounced } from '../../hooks/useAsync'
import { Alert, Card, DataTable, EmptyState, FormField, Modal, PageHeader, Pagination, Spinner, StatusBadge, type Column } from '../../components/ui'
import type { Supplier } from '../../types'

const initialForm: SupplierInput = {
  name: '',
  contactName: '',
  contactEmail: '',
  contactPhone: '',
  address: '',
  taxId: '',
  active: true,
}

export default function SuppliersPage() {
  const [q, setQ] = useState('')
  const [activeFilter, setActiveFilter] = useState<boolean | ''>('')
  const [page, setPage] = useState(0)
  const dq = useDebounced(q)

  const { data, error, loading, reload } = useAsync(
    () => procurementApi.suppliers({ q: dq, active: activeFilter, page, size: 15 }),
    [dq, activeFilter, page],
  )

  // Modal create/edit
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [form, setForm] = useState<SupplierInput>(initialForm)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const openCreate = () => {
    setEditingId(null)
    setForm(initialForm)
    setFormError(null)
    setModalOpen(true)
  }

  const openEdit = (s: Supplier) => {
    setEditingId(s.id)
    setForm({
      name: s.name,
      contactName: s.contactName ?? '',
      contactEmail: s.contactEmail ?? '',
      contactPhone: s.contactPhone ?? '',
      address: s.address ?? '',
      taxId: s.taxId ?? '',
      active: s.active,
    })
    setFormError(null)
    setModalOpen(true)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.name.trim()) return
    setSaving(true)
    setFormError(null)
    try {
      if (editingId) {
        await procurementApi.updateSupplier(editingId, form)
      } else {
        await procurementApi.createSupplier(form)
      }
      setModalOpen(false)
      reload()
    } catch (err) {
      setFormError(toApiError(err).message)
    } finally {
      setSaving(false)
    }
  }

  const columns: Column<Supplier>[] = [
    { header: 'Supplier Name', cell: (s) => <span className="font-semibold text-navy-900">{s.name}</span> },
    { header: 'Contact Person', cell: (s) => s.contactName || '-' },
    { header: 'Email', cell: (s) => s.contactEmail || '-' },
    { header: 'Phone', cell: (s) => s.contactPhone || '-' },
    { header: 'Tax / Reg ID', cell: (s) => s.taxId || '-' },
    { header: 'Status', cell: (s) => <StatusBadge status={s.active ? 'ACTIVE' : 'INACTIVE'} /> },
    {
      header: 'Actions',
      className: 'text-right',
      cell: (s) => (
        <button
          onClick={() => openEdit(s)}
          className="btn-ghost px-2.5 py-1 text-xs"
        >
          <Edit2 className="h-3.5 w-3.5 mr-1" /> Edit
        </button>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        title="Supplier Directory"
        subtitle="Maintain vendor records, contact details and tax identification."
        actions={
          <button onClick={openCreate} className="btn-primary">
            <Plus className="h-4 w-4" /> Add Supplier
          </button>
        }
      />
      {error && <Alert tone="error" className="mb-4">{error}</Alert>}
      <Card flush>
        <div className="flex flex-wrap gap-3 border-b border-navy-100 p-4">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-300" />
            <input
              className="input pl-9"
              placeholder="Search by vendor name or contact..."
              value={q}
              onChange={(e) => {
                setQ(e.target.value)
                setPage(0)
              }}
            />
          </div>
          <select
            className="input w-full sm:w-44"
            value={activeFilter === '' ? '' : activeFilter ? 'true' : 'false'}
            onChange={(e) => {
              setActiveFilter(e.target.value === '' ? '' : e.target.value === 'true')
              setPage(0)
            }}
          >
            <option value="">All Suppliers</option>
            <option value="true">Active Only</option>
            <option value="false">Inactive Only</option>
          </select>
        </div>

        <DataTable
          columns={columns}
          rows={data?.content}
          loading={loading}
          rowKey={(s) => s.id}
          empty={<EmptyState title="No suppliers found" />}
        />
        <Pagination page={data} onChange={setPage} />
      </Card>

      {/* Create / Edit Supplier Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Supplier' : 'Add New Supplier'}
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" form="supplier-form" disabled={saving || !form.name.trim()} className="btn-primary">
              {saving ? <><Spinner /> Saving...</> : editingId ? 'Update Supplier' : 'Create Supplier'}
            </button>
          </>
        }
      >
        <form id="supplier-form" onSubmit={handleSave} className="space-y-4">
          <FormField label="Supplier / Company Name" htmlFor="sName">
            <input
              id="sName"
              className="input"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
              maxLength={200}
            />
          </FormField>

          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Contact Person" htmlFor="sContact">
              <input
                id="sContact"
                className="input"
                value={form.contactName}
                onChange={(e) => setForm({ ...form, contactName: e.target.value })}
                maxLength={150}
              />
            </FormField>
            <FormField label="Contact Email" htmlFor="sEmail">
              <input
                id="sEmail"
                type="email"
                className="input"
                value={form.contactEmail}
                onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
                maxLength={254}
              />
            </FormField>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Phone Number" htmlFor="sPhone">
              <input
                id="sPhone"
                className="input"
                value={form.contactPhone}
                onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
                maxLength={40}
              />
            </FormField>
            <FormField label="Tax / Registration ID" htmlFor="sTax">
              <input
                id="sTax"
                className="input"
                value={form.taxId}
                onChange={(e) => setForm({ ...form, taxId: e.target.value })}
                maxLength={60}
              />
            </FormField>
          </div>

          <FormField label="Address" htmlFor="sAddress">
            <textarea
              id="sAddress"
              className="input min-h-[72px]"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              maxLength={500}
            />
          </FormField>

          {editingId && (
            <label className="flex items-center gap-2 text-sm text-navy-800">
              <input
                type="checkbox"
                checked={form.active}
                onChange={(e) => setForm({ ...form, active: e.target.checked })}
                className="h-4 w-4 rounded border-navy-300 text-brand-600 focus:ring-brand-500"
              />
              Active Supplier (eligible for new purchase orders)
            </label>
          )}

          {formError && <Alert tone="error">{formError}</Alert>}
        </form>
      </Modal>
    </>
  )
}
