import { useState } from 'react'
import { Edit2, Plus, Search, ShieldAlert } from 'lucide-react'
import { orgApi, procurementApi, userApi } from '../../api/endpoints'
import { toApiError } from '../../api/client'
import { useAuth } from '../../auth/AuthContext'
import { useAsync, useDebounced } from '../../hooks/useAsync'
import { Alert, Card, DataTable, EmptyState, FormField, Modal, PageHeader, Pagination, Spinner, StatusBadge, type Column } from '../../components/ui'
import { dateTime } from '../../utils/format'
import { ROLE_LABEL } from '../../utils/roles'
import type { RoleName, User } from '../../types'

const ALL_ROLES: RoleName[] = ['REQUESTER', 'APPROVER', 'PROCUREMENT_OFFICER', 'FINANCE_CONTROLLER', 'ADMIN', 'SUPPLIER']

export default function UserManagementPage() {
  const { user: currentUser } = useAuth()
  const [q, setQ] = useState('')
  const [roleFilter, setRoleFilter] = useState<RoleName | ''>('')
  const [activeFilter, setActiveFilter] = useState<boolean | ''>('')
  const [page, setPage] = useState(0)
  const dq = useDebounced(q)

  const { data: usersData, error, loading, reload } = useAsync(
    () => userApi.list({ q: dq, role: roleFilter || undefined, active: activeFilter === '' ? undefined : activeFilter, page, size: 15 }),
    [dq, roleFilter, activeFilter, page],
  )

  const { data: depts } = useAsync(() => orgApi.departments(), [])
  const { data: suppliersPage } = useAsync(() => procurementApi.suppliers({ size: 100 }), [])
  const suppliers = suppliersPage?.content ?? []

  // Modals
  const [createOpen, setCreateOpen] = useState(false)
  const [editUser, setEditUser] = useState<User | null>(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  // Create Form State
  const [createForm, setCreateForm] = useState({
    fullName: '',
    email: '',
    departmentId: '' as number | '',
    supplierId: '' as number | '',
    roles: ['REQUESTER'] as RoleName[],
    temporaryPassword: '',
  })

  // Edit Form State
  const [editForm, setEditForm] = useState({
    fullName: '',
    departmentId: '' as number | '',
    supplierId: '' as number | '',
    roles: [] as RoleName[],
    active: true,
  })

  const openCreate = () => {
    setCreateForm({
      fullName: '',
      email: '',
      departmentId: depts && depts.length > 0 ? depts[0].id : '',
      supplierId: suppliers.length > 0 ? suppliers[0].id : '',
      roles: ['REQUESTER'],
      temporaryPassword: '',
    })
    setFormError(null)
    setCreateOpen(true)
  }

  const openEdit = (u: User) => {
    setEditUser(u)
    setEditForm({
      fullName: u.fullName,
      departmentId: u.department ? u.department.id : '',
      supplierId: u.supplier ? u.supplier.id : suppliers.length > 0 ? suppliers[0].id : '',
      roles: [...u.roles],
      active: u.active,
    })
    setFormError(null)
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!createForm.fullName.trim() || !createForm.email.trim() || !createForm.temporaryPassword) return
    if (createForm.roles.length === 0) {
      setFormError('Assign at least one role.')
      return
    }
    if (createForm.roles.includes('SUPPLIER') && !createForm.supplierId) {
      setFormError('Select a linked supplier company for the SUPPLIER role.')
      return
    }
    setSaving(true)
    setFormError(null)
    try {
      await userApi.create({
        fullName: createForm.fullName.trim(),
        email: createForm.email.trim(),
        departmentId: createForm.departmentId ? Number(createForm.departmentId) : null,
        supplierId: createForm.roles.includes('SUPPLIER') && createForm.supplierId ? Number(createForm.supplierId) : null,
        roles: createForm.roles,
        temporaryPassword: createForm.temporaryPassword,
      })
      setCreateOpen(false)
      reload()
    } catch (err) {
      setFormError(toApiError(err).message)
    } finally {
      setSaving(false)
    }
  }

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editUser || !editForm.fullName.trim()) return
    if (editForm.roles.length === 0) {
      setFormError('Assign at least one role.')
      return
    }
    if (editForm.roles.includes('SUPPLIER') && !editForm.supplierId) {
      setFormError('Select a linked supplier company for the SUPPLIER role.')
      return
    }
    setSaving(true)
    setFormError(null)
    try {
      await userApi.update(editUser.id, {
        fullName: editForm.fullName.trim(),
        departmentId: editForm.departmentId ? Number(editForm.departmentId) : undefined,
        supplierId: editForm.roles.includes('SUPPLIER') && editForm.supplierId ? Number(editForm.supplierId) : undefined,
        roles: editForm.roles,
        active: editForm.active,
      })
      setEditUser(null)
      reload()
    } catch (err) {
      setFormError(toApiError(err).message)
    } finally {
      setSaving(false)
    }
  }

  const toggleRoleInCreate = (r: RoleName) => {
    setCreateForm((prev) => ({
      ...prev,
      roles: prev.roles.includes(r) ? prev.roles.filter((x) => x !== r) : [...prev.roles, r],
    }))
  }

  const toggleRoleInEdit = (r: RoleName) => {
    setEditForm((prev) => ({
      ...prev,
      roles: prev.roles.includes(r) ? prev.roles.filter((x) => x !== r) : [...prev.roles, r],
    }))
  }

  const isSelf = (u: User) => currentUser?.id === u.id

  const columns: Column<User>[] = [
    {
      header: 'Full Name',
      cell: (u) => (
        <div>
          <span className="font-semibold text-navy-900">{u.fullName}</span>
          {isSelf(u) && (
            <span className="ml-2 rounded bg-brand-100 px-1.5 py-0.5 text-[11px] font-bold text-brand-800">You</span>
          )}
        </div>
      ),
    },
    { header: 'Email Address', cell: (u) => u.email },
    {
      header: 'Department / Company',
      cell: (u) => (
        <div>
          {u.department?.name && <span>{u.department.name}</span>}
          {u.supplier?.name && (
            <span className="inline-flex items-center rounded bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-700">
              Supplier: {u.supplier.name}
            </span>
          )}
          {!u.department?.name && !u.supplier?.name && '-'}
        </div>
      ),
    },
    {
      header: 'Roles',
      cell: (u) => (
        <div className="flex flex-wrap gap-1">
          {u.roles.map((r) => (
            <span key={r} className="rounded bg-navy-100 px-2 py-0.5 text-xs font-medium text-navy-700">
              {ROLE_LABEL[r]}
            </span>
          ))}
        </div>
      ),
    },
    { header: 'Status', cell: (u) => <StatusBadge status={u.active ? 'ACTIVE' : 'INACTIVE'} /> },
    { header: 'Created', cell: (u) => dateTime(u.createdAt) },
    {
      header: 'Actions',
      className: 'text-right',
      cell: (u) => (
        <button onClick={() => openEdit(u)} className="btn-ghost px-2.5 py-1 text-xs">
          <Edit2 className="mr-1 h-3.5 w-3.5" /> Edit
        </button>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        title="User & Access Management"
        subtitle="Manage employee accounts, role assignments and department affiliations."
        actions={
          <button onClick={openCreate} className="btn-primary">
            <Plus className="h-4 w-4" /> Create User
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
              placeholder="Search by name or email..."
              value={q}
              onChange={(e) => {
                setQ(e.target.value)
                setPage(0)
              }}
            />
          </div>
          <select
            className="input w-full sm:w-48"
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value as RoleName | '')
              setPage(0)
            }}
          >
            <option value="">All Roles</option>
            {ALL_ROLES.map((r) => (
              <option key={r} value={r}>{ROLE_LABEL[r]}</option>
            ))}
          </select>
          <select
            className="input w-full sm:w-40"
            value={activeFilter === '' ? '' : activeFilter ? 'true' : 'false'}
            onChange={(e) => {
              setActiveFilter(e.target.value === '' ? '' : e.target.value === 'true')
              setPage(0)
            }}
          >
            <option value="">All Statuses</option>
            <option value="true">Active Only</option>
            <option value="false">Inactive Only</option>
          </select>
        </div>

        <DataTable
          columns={columns}
          rows={usersData?.content}
          loading={loading}
          rowKey={(u) => u.id}
          empty={<EmptyState title="No users found" />}
        />
        <Pagination page={usersData} onChange={setPage} />
      </Card>

      {/* Modal: Create User */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create New User Account"
        wide
        footer={
          <>
            <button type="button" onClick={() => setCreateOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" form="create-user-form" disabled={saving} className="btn-primary">
              {saving ? <><Spinner /> Creating...</> : 'Create User'}
            </button>
          </>
        }
      >
        <form id="create-user-form" onSubmit={handleCreate} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Full Name" htmlFor="cName">
              <input
                id="cName"
                className="input"
                required
                maxLength={150}
                value={createForm.fullName}
                onChange={(e) => setCreateForm({ ...createForm, fullName: e.target.value })}
                placeholder="First and last name"
              />
            </FormField>
            <FormField label="Work Email Address" htmlFor="cEmail">
              <input
                id="cEmail"
                type="email"
                className="input"
                required
                maxLength={254}
                value={createForm.email}
                onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                placeholder="employee@company.com"
              />
            </FormField>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Department" htmlFor="cDept">
              <select
                id="cDept"
                className="input"
                value={createForm.departmentId}
                onChange={(e) => setCreateForm({ ...createForm, departmentId: Number(e.target.value) || '' })}
              >
                <option value="">(None assigned)</option>
                {depts?.map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </FormField>
            <FormField
              label="Temporary Password"
              htmlFor="cPass"
              hint="Must be at least 12 characters."
            >
              <input
                id="cPass"
                type="password"
                className="input"
                required
                minLength={12}
                maxLength={72}
                value={createForm.temporaryPassword}
                onChange={(e) => setCreateForm({ ...createForm, temporaryPassword: e.target.value })}
              />
            </FormField>
          </div>

          <div>
            <label className="label">Assigned Roles</label>
            <p className="mb-2 text-xs text-navy-500">Users can hold multiple roles with strict privilege priority.</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {ALL_ROLES.map((r) => (
                <label key={r} className="flex items-center gap-2 rounded-lg border border-navy-100 p-2.5 text-sm hover:bg-navy-50">
                  <input
                    type="checkbox"
                    checked={createForm.roles.includes(r)}
                    onChange={() => toggleRoleInCreate(r)}
                    className="h-4 w-4 rounded border-navy-300 text-brand-600 focus:ring-brand-500"
                  />
                  <div>
                    <p className="font-semibold text-navy-800">{ROLE_LABEL[r]}</p>
                  </div>
                </label>
              ))}
            </div>
          </div>

          {createForm.roles.includes('SUPPLIER') && (
            <FormField
              label="Linked Supplier Company"
              htmlFor="cSupplier"
              hint="Supplier portal users only view and manage orders for their linked supplier company."
            >
              <select
                id="cSupplier"
                className="input"
                required
                value={createForm.supplierId}
                onChange={(e) => setCreateForm({ ...createForm, supplierId: Number(e.target.value) || '' })}
              >
                <option value="">Select a supplier company...</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} {!s.active ? '(Inactive)' : ''}
                  </option>
                ))}
              </select>
            </FormField>
          )}

          {formError && <Alert tone="error">{formError}</Alert>}
        </form>
      </Modal>

      {/* Modal: Edit User */}
      <Modal
        open={editUser !== null}
        onClose={() => setEditUser(null)}
        title={`Edit User: ${editUser?.fullName ?? ''}`}
        wide
        footer={
          <>
            <button type="button" onClick={() => setEditUser(null)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" form="edit-user-form" disabled={saving} className="btn-primary">
              {saving ? <><Spinner /> Saving...</> : 'Save Changes'}
            </button>
          </>
        }
      >
        <form id="edit-user-form" onSubmit={handleUpdate} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Full Name" htmlFor="eName">
              <input
                id="eName"
                className="input"
                required
                maxLength={150}
                value={editForm.fullName}
                onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
              />
            </FormField>
            <FormField label="Email" htmlFor="eEmail">
              <input
                id="eEmail"
                type="email"
                className="input bg-navy-50"
                disabled
                value={editUser?.email ?? ''}
              />
            </FormField>
          </div>

          <FormField label="Department" htmlFor="eDept">
            <select
              id="eDept"
              className="input"
              value={editForm.departmentId}
              onChange={(e) => setEditForm({ ...editForm, departmentId: Number(e.target.value) || '' })}
            >
              <option value="">(None assigned)</option>
              {depts?.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
          </FormField>

          {editUser && isSelf(editUser) ? (
            <Alert tone="info">
              <ShieldAlert className="inline h-4 w-4 mr-1" />
              You cannot alter your own roles or active status to prevent accidental lockout.
            </Alert>
          ) : (
            <>
              <div>
                <label className="label">Assigned Roles</label>
                <div className="grid gap-2 sm:grid-cols-2">
                  {ALL_ROLES.map((r) => (
                    <label key={r} className="flex items-center gap-2 rounded-lg border border-navy-100 p-2.5 text-sm hover:bg-navy-50">
                      <input
                        type="checkbox"
                        checked={editForm.roles.includes(r)}
                        onChange={() => toggleRoleInEdit(r)}
                        className="h-4 w-4 rounded border-navy-300 text-brand-600 focus:ring-brand-500"
                      />
                      <div>
                        <p className="font-semibold text-navy-800">{ROLE_LABEL[r]}</p>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              {editForm.roles.includes('SUPPLIER') && (
                <FormField
                  label="Linked Supplier Company"
                  htmlFor="eSupplier"
                  hint="Supplier portal users are restricted to purchase orders issued to this supplier company."
                >
                  <select
                    id="eSupplier"
                    className="input"
                    required
                    value={editForm.supplierId}
                    onChange={(e) => setEditForm({ ...editForm, supplierId: Number(e.target.value) || '' })}
                  >
                    <option value="">Select a supplier company...</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} {!s.active ? '(Inactive)' : ''}
                      </option>
                    ))}
                  </select>
                </FormField>
              )}

              <div className="pt-2">
                <label className="flex items-center gap-2 text-sm font-medium text-navy-800">
                  <input
                    type="checkbox"
                    checked={editForm.active}
                    onChange={(e) => setEditForm({ ...editForm, active: e.target.checked })}
                    className="h-4 w-4 rounded border-navy-300 text-brand-600 focus:ring-brand-500"
                  />
                  Account Active (disabled users cannot sign in)
                </label>
              </div>
            </>
          )}

          {formError && <Alert tone="error">{formError}</Alert>}
        </form>
      </Modal>
    </>
  )
}
