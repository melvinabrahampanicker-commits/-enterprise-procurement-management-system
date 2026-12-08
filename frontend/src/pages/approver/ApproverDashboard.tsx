import { Link } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, ClipboardCheck, XCircle } from 'lucide-react'
import { dashboardApi } from '../../api/endpoints'
import { useAsync } from '../../hooks/useAsync'
import { Alert, Card, PageHeader, PageLoader, StatCard } from '../../components/ui'
import { BarCard, RequisitionTable } from '../../components/widgets'

export default function ApproverDashboard() {
  const { data, error, loading } = useAsync(() => dashboardApi.get('approver'), [])
  const c = data?.counts
  return (
    <>
      <PageHeader title="Approval dashboard" subtitle="Requisitions assigned to you for review."
        actions={<Link to="/approver/queue" className="btn-primary"><ClipboardCheck className="h-4 w-4" aria-hidden />Open approval queue</Link>} />
      {error && <Alert tone="error" className="mb-4">{error}</Alert>}
      {loading && !data ? <PageLoader /> : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Pending approvals" value={c?.pending ?? 0} icon={<ClipboardCheck className="h-5 w-5" />} tone="amber" />
            <StatCard label="Approved by me" value={c?.approved ?? 0} icon={<CheckCircle2 className="h-5 w-5" />} tone="green" />
            <StatCard label="Rejected by me" value={c?.rejected ?? 0} icon={<XCircle className="h-5 w-5" />} tone="red" />
            <StatCard label="Needs attention" value={c?.attention ?? 0} hint="Waiting more than 3 days" icon={<AlertTriangle className="h-5 w-5" />} tone="red" />
          </div>
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <Card title="Oldest pending requests" flush actions={<Link to="/approver/queue" className="text-sm font-medium text-brand-700 hover:underline">Full queue</Link>}>
                <RequisitionTable rows={data?.recentRequisitions} basePath="/approver/requisitions" showRequester emptyTitle="Nothing is waiting for your approval" />
              </Card>
            </div>
            <BarCard title="My decisions" data={data?.chartPrimary} />
          </div>
        </div>
      )}
    </>
  )
}
