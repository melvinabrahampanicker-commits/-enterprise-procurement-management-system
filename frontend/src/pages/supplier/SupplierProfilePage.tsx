import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Building2, KeyRound, ShieldCheck } from 'lucide-react'
import { supplierApi } from '../../api/endpoints'
import { toApiError } from '../../api/client'
import {
  Alert,
  Card,
  FormField,
  PageHeader,
  PageLoader,
  Spinner,
  StatusBadge,
} from '../../components/ui'
import { dateTime } from '../../utils/format'
import type { SupplierProfile } from '../../types'

export default function SupplierProfilePage() {
  const [profile, setProfile] = useState<SupplierProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const [form, setForm] = useState({
    contactName: '',
    contactEmail: '',
    contactPhone: '',
    address: '',
    taxId: '',
  })

  useEffect(() => {
    setLoading(true)
    supplierApi
      .profile()
      .then((data) => {
        setProfile(data)
        setForm({
          contactName: data.contactName ?? '',
          contactEmail: data.contactEmail ?? '',
          contactPhone: data.contactPhone ?? '',
          address: data.address ?? '',
          taxId: data.taxId ?? '',
        })
        setError(null)
      })
      .catch((err) => setError(toApiError(err).message))
      .finally(() => setLoading(false))
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      const updated = await supplierApi.updateProfile({
        contactName: form.contactName.trim(),
        contactEmail: form.contactEmail.trim(),
        contactPhone: form.contactPhone.trim(),
        address: form.address.trim(),
        taxId: form.taxId.trim(),
      })
      setProfile(updated)
      setNotice('Supplier company profile updated successfully.')
    } catch (err) {
      setError(toApiError(err).message)
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <PageLoader />
  if (!profile) {
    return <Alert tone="error">{error || 'Unable to load supplier profile.'}</Alert>
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Supplier Company Profile"
        subtitle="View your linked supplier company record and maintain your business contact details."
        actions={
          <Link to="/profile" className="btn-secondary">
            <KeyRound className="h-4 w-4" /> Account & Password Settings
          </Link>
        }
      />

      {notice && <Alert tone="success">{notice}</Alert>}
      {error && <Alert tone="error">{error}</Alert>}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Read-only Company & Account Association */}
        <Card title="Company & Account Association">
          <div className="space-y-4 text-sm">
            <div className="flex items-center gap-3 rounded-lg bg-navy-100/60 p-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#3A0F34]/[0.10] text-[#3A0F34] ring-1 ring-[#3A0F34]/15">
                <Building2 className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-navy-400">Linked Company</p>
                <p className="truncate text-base font-bold text-navy-900">{profile.name}</p>
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-navy-400">Vendor Approval Status</p>
              <div className="mt-1">
                <StatusBadge status={profile.active ? 'ACTIVE' : 'INACTIVE'} />
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-navy-400">Signed-In Portal User</p>
              <p className="mt-0.5 font-medium text-navy-900">{profile.userFullName}</p>
              <p className="text-xs text-navy-500">{profile.userEmail}</p>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-navy-400">Assigned Role</p>
              <p className="mt-1 inline-flex items-center gap-1.5 rounded bg-navy-100 px-2.5 py-1 text-xs font-semibold text-navy-800">
                <ShieldCheck className="h-3.5 w-3.5" /> Supplier
              </p>
            </div>

            <div className="border-t border-navy-100 pt-3 text-xs text-navy-400">
              <p>Onboarded: {dateTime(profile.createdAt)}</p>
              <p>Last Updated: {dateTime(profile.updatedAt)}</p>
              <p className="mt-2">
                Company association, legal entity name, approval status and role assignments are managed by internal system administrators.
              </p>
            </div>
          </div>
        </Card>

        {/* Editable Company Contact Details */}
        <div className="lg:col-span-2">
          <Card title="Update Company Contact & Registration Details">
            <form onSubmit={handleSubmit} className="space-y-4">
              <FormField
                label="Legal Company Name (Managed by Procurement)"
                htmlFor="supName"
              >
                <input
                  id="supName"
                  className="input bg-navy-50"
                  value={profile.name}
                  disabled
                />
              </FormField>

              <div className="grid gap-4 sm:grid-cols-2">
                <FormField label="Primary Contact Person" htmlFor="supContact">
                  <input
                    id="supContact"
                    className="input"
                    maxLength={150}
                    value={form.contactName}
                    onChange={(e) => setForm({ ...form, contactName: e.target.value })}
                    placeholder="Account Manager Name"
                  />
                </FormField>

                <FormField label="Order & Fulfilment Contact Email" htmlFor="supEmail">
                  <input
                    id="supEmail"
                    type="email"
                    className="input"
                    maxLength={254}
                    value={form.contactEmail}
                    onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
                    placeholder="orders@supplier.com"
                  />
                </FormField>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <FormField label="Contact Phone Number" htmlFor="supPhone">
                  <input
                    id="supPhone"
                    className="input"
                    maxLength={40}
                    value={form.contactPhone}
                    onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
                    placeholder="+1-800-555-0199"
                  />
                </FormField>

                <FormField label="Tax / Registration ID" htmlFor="supTax">
                  <input
                    id="supTax"
                    className="input"
                    maxLength={60}
                    value={form.taxId}
                    onChange={(e) => setForm({ ...form, taxId: e.target.value })}
                    placeholder="Tax ID"
                  />
                </FormField>
              </div>

              <FormField label="Registered Business / Dispatch Address" htmlFor="supAddress">
                <textarea
                  id="supAddress"
                  className="input min-h-[88px]"
                  maxLength={500}
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="Street address, city, state and postal code"
                />
              </FormField>

              <div className="flex justify-end pt-2">
                <button type="submit" disabled={saving} className="btn-primary">
                  {saving ? <><Spinner /> Saving Changes...</> : 'Save Company Profile'}
                </button>
              </div>
            </form>
          </Card>
        </div>
      </div>
    </div>
  )
}

