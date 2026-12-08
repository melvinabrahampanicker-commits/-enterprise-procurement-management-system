import { useState } from 'react'
import { Edit2, Plus } from 'lucide-react'
import { orgApi } from '../../api/endpoints'
import { toApiError } from '../../api/client'
import { useAsync } from '../../hooks/useAsync'
import { Alert, Card, DataTable, EmptyState, FormField, Modal, PageHeader, Spinner, StatusBadge, type Column } from '../../components/ui'
import type { Department } from '../../types'

export default function DepartmentManagementPage() {
  const { data, error, loading, reload } = useAsync(() => orgApi.departments(), [])

  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [active, setActive] = useState(true)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const openCreate = () => {
    setEditingId(null)
    setName('')
    setDescription('')
    setActive(true)
    setFormError(null)
    setModalOpen(true)
  }

  const openEdit = (d: Department) => {
    setEditingId(d.id)
    setName(d.name)
    setDescription(d.description ?? '')
    setActive(d.active)
    setFormError(null)
    setModalOpen(true)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    setSaving(true)
    setFormError(null)
    try {
      if (editingId) {
        await orgApi.updateDepartment(editingId, { name: name.trim(), description: description.trim() || undefined, active })
      } else {
        await orgApi.createDepartment({ name: name.trim(), description: description.trim() || undefined, active })
      }
      setModalOpen(false)
      reload()
    } catch (err) {
      setFormError(toApiError(err).message)
    } finally {
      setSaving(false)
    }
  }

  const columns: Column<Department>[] = [
    { header: 'Department Name', cell: (d) => <span className="font-semibold text-navy-900">{d.name}</span> },
    { header: 'Description', cell: (d) => <span className="text-sm text-navy-600">{d.description || '-'}</span> },
    { header: 'Status', cell: (d) => <StatusBadge status={d.active ? 'ACTIVE' : 'INACTIVE'} /> },
    {
      header: 'Actions',
      className: 'text-right',
      cell: (d) => (
        <button onClick={() => openEdit(d)} className="btn-ghost px-2.5 py-1 text-xs">
          <Edit2 className="mr-1 h-3.5 w-3.5" /> Edit
        </button>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        title="Department Records"
        subtitle="Manage organisational units used for requisition routing and spend analytics."
        actions={
          <button onClick={openCreate} className="btn-primary">
            <Plus className="h-4 w-4" /> Add Department
          </button>
        }
      />
      {error && <Alert tone="error" className="mb-4">{error}</Alert>}
      <Card flush>
        <DataTable
          columns={columns}
          rows={data}
          loading={loading}
          rowKey={(d) => d.id}
          empty={<EmptyState title="No departments configured" />}
        />
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Department' : 'New Department'}
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" form="dept-form" disabled={saving || !name.trim()} className="btn-primary">
              {saving ? <><Spinner /> Saving...</> : editingId ? 'Update' : 'Create'}
            </button>
          </>
        }
      >
        <form id="dept-form" onSubmit={handleSave} className="space-y-4">
          <FormField label="Department Name" htmlFor="dName">
            <input
              id="dName"
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              maxLength={120}
              placeholder="e.g. Information Technology"
            />
          </FormField>
          <FormField label="Description" htmlFor="dDesc">
            <textarea
              id="dDesc"
              className="input min-h-[80px]"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={500}
              placeholder="Department purpose or cost centre identifier"
            />
          </FormField>
          {editingId && (
            <label className="flex items-center gap-2 text-sm text-navy-800">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
                className="h-4 w-4 rounded border-navy-300 text-brand-600 focus:ring-brand-500"
              />
              Active department (inactive departments cannot be assigned to new requisitions)
            </label>
          )}
          {formError && <Alert tone="error">{formError}</Alert>}
        </form>
      </Modal>
    </>
  )
}
