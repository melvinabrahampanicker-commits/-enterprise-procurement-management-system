import { useState } from 'react'

import { userApi } from '../../api/endpoints'
import { toApiError } from '../../api/client'
import { useAuth } from '../../auth/AuthContext'
import { Alert, Card, FormField, PageHeader, Spinner } from '../../components/ui'
import { ROLE_LABEL } from '../../utils/roles'

export default function ProfilePage() {
  const { user } = useAuth()
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setNotice(null)

    if (newPassword !== confirmPassword) {
      setError('New passwords do not match.')
      return
    }
    if (newPassword.length < 12) {
      setError('New password must be at least 12 characters.')
      return
    }

    setSaving(true)
    try {
      await userApi.changePassword(currentPassword, newPassword)
      setNotice('Password updated successfully.')
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
    } catch (err) {
      setError(toApiError(err).message)
    } finally {
      setSaving(false)
    }
  }

  if (!user) return null

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Profile & Security"
        subtitle="View your account information, assigned roles and update your password."
      />

      <div className="grid gap-6 md:grid-cols-2">
        {/* Account Details */}
        <Card title="Account Information">
          <div className="space-y-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-navy-400">Full Name</p>
              <p className="mt-1 text-base font-medium text-navy-900">{user.fullName}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-navy-400">Work Email</p>
              <p className="mt-1 text-base font-medium text-navy-900">{user.email}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-navy-400">Department</p>
              <p className="mt-1 text-base font-medium text-navy-900">{user.department?.name ?? 'Unassigned'}</p>
            </div>
            {user.supplier && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-navy-400">Linked Supplier Company</p>
                <p className="mt-1 text-base font-medium text-navy-900">{user.supplier.name}</p>
              </div>
            )}
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-navy-400">Assigned Roles</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {user.roles.map((r) => (
                  <span key={r} className="rounded-lg bg-navy-100 px-2.5 py-1 text-xs font-semibold text-navy-800">
                    {ROLE_LABEL[r]}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </Card>

        {/* Change Password */}
        <Card title="Change Password">
          {notice && <Alert tone="success" className="mb-4">{notice}</Alert>}
          {error && <Alert tone="error" className="mb-4">{error}</Alert>}

          <form onSubmit={handlePasswordChange} className="space-y-4">
            <FormField label="Current Password" htmlFor="curPass">
              <input
                id="curPass"
                type="password"
                className="input"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            </FormField>

            <FormField
              label="New Password"
              htmlFor="newPass"
              hint="Must be between 12 and 72 characters."
            >
              <input
                id="newPass"
                type="password"
                className="input"
                required
                minLength={12}
                maxLength={72}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </FormField>

            <FormField label="Confirm New Password" htmlFor="confPass">
              <input
                id="confPass"
                type="password"
                className="input"
                required
                minLength={12}
                maxLength={72}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </FormField>

            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? <><Spinner /> Updating...</> : 'Update Password'}
            </button>
          </form>
        </Card>
      </div>
    </div>
  )
}
