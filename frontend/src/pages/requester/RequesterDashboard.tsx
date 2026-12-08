import { Link } from 'react-router-dom'
import { CheckCircle2, Clock, FileText, FilePlus2, FileClock, XCircle } from 'lucide-react'
import { dashboardApi } from '../../api/endpoints'
import { useAsync } from '../../hooks/useAsync'
import { useAuth } from '../../auth/AuthContext'
import { Alert, Card, PageHeader, PageLoader, StatCard } from '../../components/ui'
import { PieCard, RequisitionTable } from '../../components/widgets'

export default function RequesterDashboard() {
  const { user } = useAuth()
  const { data, error, loading } = useAsync(() => dashboardApi.get('requester'), [])
  const c = data?.counts

  return (
    <>
      <PageHeader
        title={`Welcome back, ${user?.fullName.split(' ')[0] ?? ''}`}
        subtitle={`${user?.department?.name ?? 'No department assigned'} - track and manage your purchase requests.`}
        actions={<Link to="/requester/requisitions/new" className="btn-primary"><FilePlus2 className="h-4 w-4" aria-hidden />Create Requisition</Link>}
      />
      {error && <Alert tone="error" className="mb-4">{error}</Alert>}
      {loading && !data ? <PageLoader /> : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <StatCard label="Submitted" value={c?.total ?? 0} hint="Excludes drafts and cancelled" icon={<FileText className="h-5 w-5" />} />
            <StatCard label="Drafts" value={c?.drafts ?? 0} icon={<FileClock className="h-5 w-5" />} tone="slate" />
            <StatCard label="Pending approval" value={c?.pending ?? 0} icon={<Clock className="h-5 w-5" />} tone="amber" />
            <StatCard label="Approved" value={c?.approved ?? 0} icon={<CheckCircle2 className="h-5 w-5" />} tone="green" />
            <StatCard label="Rejected" value={c?.rejected ?? 0} icon={<XCircle className="h-5 w-5" />} tone="red" />
          </div>
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <Card title="Recent requisitions" flush actions={<Link to="/requester/requisitions" className="text-sm font-medium text-brand-700 hover:underline">View all &amp; filter</Link>}>
                <RequisitionTable rows={data?.recentRequisitions} basePath="/requester/requisitions"
                  emptyTitle="You have not created any requisitions yet"
                  emptyAction={<Link to="/requester/requisitions/new" className="btn-primary"><FilePlus2 className="h-4 w-4" aria-hidden />Create your first requisition</Link>} />
              </Card>
            </div>
            <PieCard title="Requests by status" data={data?.chartPrimary} />
          </div>
        </div>
      )}
    </>
  )
}
