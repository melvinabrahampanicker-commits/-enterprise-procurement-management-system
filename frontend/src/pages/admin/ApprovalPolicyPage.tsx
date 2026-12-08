import { useEffect, useState } from 'react'
import { Save } from 'lucide-react'
import { orgApi } from '../../api/endpoints'
import { toApiError } from '../../api/client'
import { Alert, Card, FormField, PageHeader, PageLoader, Spinner } from '../../components/ui'

export default function ApprovalPolicyPage() {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const [financeRequired, setFinanceRequired] = useState(true)
  const [threshold, setThreshold] = useState('10000.00')
  const [allowSelf, setAllowSelf] = useState(false)

  const load = () => {
    setLoading(true)
    orgApi
      .policy()
      .then((p) => {
        setFinanceRequired(p.financeReviewRequired)
        setThreshold(String(p.financeThreshold))
        setAllowSelf(p.allowSelfApproval)
        setError(null)
      })
      .catch((err) => setError(toApiError(err).message))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
  }, [])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      await orgApi.updatePolicy({
        financeReviewRequired: financeRequired,
        financeThreshold: Number(threshold),
        allowSelfApproval: allowSelf,
      })
      setNotice('Approval policy updated successfully.')
    } catch (err) {
      setError(toApiError(err).message)
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <PageLoader />

  return (
    <div className="space-y-6">
      <PageHeader
        title="Approval Policy Settings"
        subtitle="Configure system-wide approval workflow rules and monetary thresholds."
      />
      {notice && <Alert tone="success">{notice}</Alert>}
      {error && <Alert tone="error">{error}</Alert>}

      <form onSubmit={handleSave} className="space-y-6">
        <Card title="Workflow Rules">
          <div className="space-y-5">
            <div>
              <label className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={financeRequired}
                  onChange={(e) => setFinanceRequired(e.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-navy-300 text-brand-600 focus:ring-brand-500"
                />
                <div>
                  <span className="text-sm font-semibold text-navy-900">Enforce Finance Review Stage</span>
                  <p className="text-xs text-navy-500">
                    When enabled, requisitions exceeding the monetary threshold require two approvals: first the department manager, then a finance controller.
                  </p>
                </div>
              </label>
            </div>

            {financeRequired && (
              <FormField
                label="Finance Review Monetary Threshold (USD)"
                htmlFor="threshold"
                hint="Requisitions with total amount >= this value require mandatory financial review."
              >
                <input
                  id="threshold"
                  type="number"
                  min="0"
                  step="100"
                  className="input max-w-sm"
                  value={threshold}
                  onChange={(e) => setThreshold(e.target.value)}
                  required
                />
              </FormField>
            )}

            <div className="border-t border-navy-100 pt-4">
              <label className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={allowSelf}
                  onChange={(e) => setAllowSelf(e.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-navy-300 text-brand-600 focus:ring-brand-500"
                />
                <div>
                  <span className="text-sm font-semibold text-navy-900">Allow Self-Approval (Default: Disabled)</span>
                  <p className="text-xs text-navy-500">
                    Strict corporate governance prevents managers from approving requisitions they created. Check only if emergency policy permits self-approval.
                  </p>
                </div>
              </label>
            </div>
          </div>
        </Card>

        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="btn-primary">
            {saving ? <><Spinner /> Saving...</> : <><Save className="h-4 w-4" /> Save Policy</>}
          </button>
        </div>
      </form>
    </div>
  )
}
